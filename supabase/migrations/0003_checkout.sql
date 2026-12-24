-- Apply after 0002. Checkout is the first identifiable event.
alter table creations alter column delete_after set default now()+interval '24 hours',
  add column consent_version text, add column consented_at timestamptz,
  add column verification text, add column verified_at timestamptz,
  add column request_key uuid unique, add column sample boolean not null default false;
alter table steps add column failures integer not null default 0;
alter table payment_events add column event_uid text unique, add column business_key text unique;
alter table orders add column groble_product_id text, add column refunded_krw integer not null default 0 check(refunded_krw between 0 and amount_krw),
  add column refund_due boolean not null default false,
  add column mail_status text check (mail_status in ('sending','sent','failed')),
  add column mail_started_at timestamptz;
create table funnel (
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  product_id text not null references products(id), landing text not null,
  source jsonb not null, stage text not null check(stage in ('start','free','checkout')),
  total bigint not null default 1, primary key(day,product_id,landing,source,stage)
);
alter table funnel enable row level security;
revoke all on funnel from public, anon, authenticated;
grant select, insert, update on funnel to app_server;

create table access_keys (
 digest text primary key, creation_id uuid not null references creations(id) on delete cascade,
 kind text not null check(kind in ('link','grant')), expires_at timestamptz not null
);
create index on access_keys(expires_at);
alter table access_keys enable row level security;
revoke all on access_keys from public,anon,authenticated;
grant select,insert,delete on access_keys to app_server;

create or replace function purge_creation(c uuid) returns void language sql set search_path=public as $$
  delete from access_keys where creation_id=c;
  delete from files where creation_id=c;
  update steps set blocks='[]',error=null,locked_until=null,
    status=case when status='done' then 'done' else 'failed' end where creation_id=c;
  update orders set email=null where creation_id=c and status='pending';
  update creations set answers='{}',last_question=null,visitor_id=null,owner_key_hash=null,
    share_id=null,request_key=null,purged_at=now() where id=c;
$$;
create function purge_expired() returns void language sql set search_path=public as $$
  delete from access_keys where expires_at<=now();
  select purge_creation(id) from creations
  where delete_after<=now() and purged_at is null for update skip locked;
$$;
revoke all on function purge_expired() from public,anon,authenticated;
grant execute on function purge_expired() to app_server;

create or replace view product_report with (security_invoker=true) as
with f as (
 select product_id,landing,sum(total) filter(where stage='start')::bigint started,
 sum(total) filter(where stage='free')::bigint viewed,
 sum(total) filter(where stage='checkout')::bigint checkout
 from funnel group by 1,2
), c as (
 select product_id,landing,sum(cost_krw) cost_krw from creations left join steps on steps.creation_id=creations.id group by 1,2
), o as (
 select product_id,landing,count(*) filter(where status='paid') paid,
 count(*) filter(where status='refunded') refunded,
 sum(amount_krw-refunded_krw) filter(where status='paid') revenue_krw from orders group by 1,2
)
select product_id,landing,coalesce(started,0) started,coalesce(viewed,0) free_made,
 coalesce(viewed,0) free_viewed,coalesce(paid,0) paid,coalesce(refunded,0) refunded,
 coalesce(revenue_krw,0) revenue_krw,coalesce(cost_krw,0) cost_krw,coalesce(checkout,0) checkout
from f full join c using(product_id,landing) full join o using(product_id,landing);
