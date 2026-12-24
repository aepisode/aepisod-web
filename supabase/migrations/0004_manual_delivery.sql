-- A limited, manually fulfilled offer never starts automated generation.
alter table offers add column manual_limit integer check (manual_limit > 0);
alter table files add column description text;
alter table orders add column delivered_at timestamptz;
alter table funnel drop constraint funnel_stage_check,
 add constraint funnel_stage_check check(stage in
 ('start','free','checkout','selected','uploaded','preview','paid','deleted'));
grant select, insert, update(delete_after) on files to app_server;

-- Original photos have a shorter lifetime than a paid order.
create or replace function purge_expired() returns void language sql set search_path=public as $$
  delete from access_keys where expires_at<=now();
  select purge_creation(id) from creations
  where delete_after<=now() and purged_at is null for update skip locked;
  delete from files where delete_after<=now();
$$;
