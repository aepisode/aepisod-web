-- Only for the production baseline 0001+0002. Add the subset of 0003–0005
-- used by storybook, without replacing any functions, views or constraints.
alter table public.creations
  add column consent_version text, add column consented_at timestamptz,
  add column verification text, add column verified_at timestamptz,
  add column request_key uuid unique, add column sample boolean not null default false,
  add column consent_sms jsonb not null default '[]' check(jsonb_typeof(consent_sms)='array');
alter table public.payment_events add column event_uid text unique, add column business_key text unique;
alter table public.orders
  add column groble_product_id text, add column refunded_krw integer not null default 0 check(refunded_krw between 0 and amount_krw),
  add column refund_due boolean not null default false,
  add column mail_status text check (mail_status in ('sending','sent','failed')),
  add column delivered_at timestamptz, add column sale_name text, add column sale_ends_at timestamptz;
alter table public.offers add column manual_limit integer check(manual_limit>0);
alter table public.files add column description text;
grant select, insert, update(delete_after) on public.files to app_server;
create table public.funnel (
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  product_id text not null references public.products(id), landing text not null,
  source jsonb not null, stage text not null check(stage in ('start','free','checkout','selected','uploaded','preview','paid','deleted')),
  total bigint not null default 1, primary key(day,product_id,landing,source,stage)
);
alter table public.funnel enable row level security;
revoke all on public.funnel from public, anon, authenticated;
grant select, insert, update on public.funnel to app_server;
