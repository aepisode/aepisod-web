-- PostgreSQL 17+에서 CREATEROLE, BYPASSRLS가 있는 postgres로 한 번 실행한다.
-- 비밀번호와 LOGIN은 따로 설정한다. 이미 같은 이름의 역할이 있으면 중단한다.
create role app_server nologin noinherit bypassrls;

grant usage on schema public to app_server;
grant select on public.products, public.offers, public.product_report to app_server;
grant select, insert, update on public.creations, public.orders to app_server;
grant select, insert, update, delete on public.steps to app_server;
grant select, insert on public.payment_events to app_server;
-- purge_creation은 호출자의 권한으로 실행된다.
grant select (creation_id), delete on public.files to app_server;
grant execute on function public.open_offers(text), public.purge_creation(uuid) to app_server;

-- Supabase의 자동 RLS 이벤트 트리거는 유지하고 외부 호출 권한만 거둔다.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
