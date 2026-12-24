-- Ciphertext lives in the same transaction and expires with its file metadata.
create table public.storybook_photos (
  path text primary key references public.files(path) on delete cascade,
  ciphertext bytea not null check(octet_length(ciphertext) between 29 and 3000000)
);
alter table public.storybook_photos enable row level security;
revoke all on public.storybook_photos from public,anon,authenticated,service_role;
grant select,insert on public.storybook_photos to app_server;
alter table public.orders add column checkout_at timestamptz;

-- The deployed v1 purge function predates request_key and email erasure.
-- Keep that function unchanged and scope the new cleanup to this product.
create function public.erase_storybook(target uuid) returns void
language plpgsql set search_path = pg_catalog,public as $$
begin
  perform 1 from public.creations where id=target and product_id='storybook'
    and product_version='v3' and purged_at is null for update;
  if not found then return; end if;
  update public.orders set email=null where creation_id=target and status='pending';
  update public.creations set request_key=null where id=target;
  perform public.purge_creation(target);
end;
$$;
revoke all on function public.erase_storybook(uuid) from public,anon,authenticated;
grant execute on function public.erase_storybook(uuid) to app_server;

create function public.clean_storybook() returns void
language plpgsql set search_path = pg_catalog,public as $$
declare target uuid;
begin
  for target in select id from public.creations where product_id='storybook' and product_version='v3'
    and purged_at is null and delete_after<=now() for update skip locked
  loop
    perform public.erase_storybook(target);
  end loop;
  delete from public.files f using public.creations c
    where f.creation_id=c.id and c.product_id='storybook' and c.product_version='v3'
    and f.delete_after<=now();
end;
$$;
revoke all on function public.clean_storybook() from public,anon,authenticated;
