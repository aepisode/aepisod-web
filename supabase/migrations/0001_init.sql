-- 애피소드 웹 DB v1.0 (2026-12-23 확정). 아직 Supabase에 적용하지 않음
-- 원칙: 상품이 늘어도 테이블과 칸은 늘지 않는다. 상품마다 다른 것은 answers와 blocks(jsonb)에만 들어간다.

create table products (
  id text primary key check (id ~ '^[a-z][a-z0-9-]*$'),   -- 내부 이름. 바꾸지 않음. 주소 이름은 코드의 slug
  name text not null,
  stage text not null default 'pilot' check (stage in ('pilot','official')),
  status text not null default 'draft' check (status in ('draft','live','paused')),
  created_at timestamptz not null default now()
);

-- 파는 조건. 가격을 바꾸면 고치지 않고 새 줄을 만든다(가격별 판매를 비교하려고)
create table offers (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products(id),
  label text not null,
  price_krw integer not null check (price_krw > 0),
  groble_product_id text unique,
  is_active boolean not null default false,
  closes_at timestamptz,                                   -- 설 영화처럼 주문 마감이 있을 때
  created_at timestamptz not null default now()
);

create unique index on offers (product_id, label) where is_active;

-- 지금 살 수 있는 가격. 판매 페이지, 질문 시작, 주문 만들기가 모두 이 함수 하나로 판단한다
create function open_offers(p text) returns setof offers language sql stable set search_path = public as $$
  select o.* from offers o join products d on d.id = o.product_id
  where d.id = p and d.status = 'live' and o.is_active and (o.closes_at is null or o.closes_at > now())
$$;

-- 고객이 만들기 시작한 것 하나. 질문 답부터 결과까지 이 줄에 매달린다
create table creations (
  id uuid primary key default gen_random_uuid(),           -- /result/{id}. 번호만으로는 열리지 않음
  owner_key_hash text,                                     -- 주인 확인. 원래 값은 고객 브라우저 쿠키에만 있음
  share_id uuid unique,                                    -- /share/{share_id}. 주인이 공유를 켤 때 만들고, 끄면 비움
  product_id text not null references products(id),
  product_version text not null,
  stage text not null check (stage in ('pilot','official')), -- 시작할 때 파일럿이었는지
  landing text not null default 'main',                    -- 어느 소개 페이지로 들어왔나
  source jsonb not null default '{}',                      -- 광고 utm
  visitor_id uuid,                                         -- 같은 브라우저가 만든 것 묶기
  answers jsonb not null default '{}',
  last_question text,                                      -- 어디서 멈췄나
  first_viewed_at timestamptz,                             -- 무료 결과를 실제로 처음 본 때
  delete_after timestamptz not null default now() + interval '30 days',
  purged_at timestamptz,                                   -- 내용을 지운 때. 줄은 남겨 성적표 숫자를 지킴
  created_at timestamptz not null default now()
);
create index on creations (product_id, landing, created_at);
create index on creations (visitor_id);
create index on creations (delete_after) where purged_at is null;

-- 만드는 단계. 글·그림·노래·영상이 모두 같은 줄 모양
create table steps (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references creations(id) on delete cascade,
  key text not null,                                       -- free, full, poster, script ...
  revision integer not null default 1,                     -- 고쳐서 다시 만들면 +1
  access text not null check (access in ('free','paid')),
  status text not null default 'queued'
    check (status in ('queued','running','waiting','done','failed')), -- waiting: 고객이나 담당자 확인 대기
  attempts integer not null default 0,
  locked_until timestamptz,                                -- 도중에 멈춘 작업을 다시 집어 가려고
  blocks jsonb not null default '[]',                      -- 화면에 그릴 결과
  cost_krw numeric(10,2) not null default 0,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (creation_id, key, revision)
);
create index on steps (status, locked_until);

create table files (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references creations(id) on delete cascade,
  step_id uuid references steps(id) on delete cascade,     -- 비어 있으면 고객이 올린 파일
  access text not null check (access in ('owner','free','paid')),
  path text not null unique,
  mime text not null,
  consent_version text,                                    -- 보호자가 동의한 문구
  delete_after timestamptz,
  created_at timestamptz not null default now(),
  check (step_id is not null or (consent_version is not null and delete_after is not null))
);
create index on files (delete_after);

-- 보관 기간이 끝났거나 고객이 지워 달라고 할 때. 저장소의 파일을 먼저 지운 뒤 부른다
create function purge_creation(c uuid) returns void language sql set search_path = public as $$
  delete from files where creation_id = c;
  update steps set blocks = '[]', error = null, locked_until = null,
    status = case when status = 'done' then 'done' else 'failed' end where creation_id = c; -- 대기 중이던 작업이 다시 돌지 않게
  update creations set answers = '{}', last_question = null, visitor_id = null, owner_key_hash = null,
    share_id = null, purged_at = now() where id = c;
$$;

-- 답과 결과를 지워도 결제 기록은 남는다
create table orders (
  id uuid primary key default gen_random_uuid(),           -- 그로블에 ref로 넘기는 번호
  creation_id uuid references creations(id) on delete set null,
  product_id text not null references products(id),
  offer_id uuid not null references offers(id),
  landing text not null,
  source jsonb not null default '{}',                      -- 광고 utm. creations에서 옮겨 적음
  amount_krw integer not null check (amount_krw > 0),
  status text not null default 'pending' check (status in ('pending','paid','refunded')),
  groble_payment_id text unique,
  email text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz,
  check (status = 'pending' or (paid_at is not null and groble_payment_id is not null))
);
create index on orders (creation_id);
create index on orders (product_id, landing, created_at);

-- 같은 결제 알림이 두 번 와도 한 번만 처리
create table payment_events (
  idempotency_key text primary key,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  handled_at timestamptz,
  error text
);

-- 상품·소개 페이지별 성적표. 방문 수는 GA4에서 본다
create view product_report with (security_invoker = true) as
with c as (
  select c.product_id, c.landing, count(*) started,
    count(*) filter (where exists (select 1 from steps s where s.creation_id = c.id and s.access = 'free' and s.status = 'done')) free_made,
    count(*) filter (where first_viewed_at is not null) free_viewed,
    coalesce(sum((select sum(s.cost_krw) from steps s where s.creation_id = c.id)), 0) cost_krw
  from creations c group by 1, 2
), o as (
  select product_id, landing, count(*) filter (where status = 'paid') paid,
    count(*) filter (where status = 'refunded') refunded,
    coalesce(sum(amount_krw) filter (where status = 'paid'), 0) revenue_krw
  from orders group by 1, 2
)
select product_id, landing, coalesce(started,0) started, coalesce(free_made,0) free_made, coalesce(free_viewed,0) free_viewed,
  coalesce(paid,0) paid, coalesce(refunded,0) refunded, coalesce(revenue_krw,0) revenue_krw, coalesce(cost_krw,0) cost_krw
from c full join o using (product_id, landing);

-- 브라우저는 DB에 직접 닿지 못하고 우리 서버만 읽고 쓴다
do $$ declare t text; begin
  foreach t in array array['products','offers','creations','steps','files','orders','payment_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to service_role', t);
  end loop;
end $$;
revoke all on product_report from anon, authenticated;
grant select on product_report to service_role;
revoke all on function open_offers(text), purge_creation(uuid) from public, anon, authenticated;
grant execute on function open_offers(text), purge_creation(uuid) to service_role;
