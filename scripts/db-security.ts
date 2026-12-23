import type { Session } from "../src/server/db";

// Both roles also receive every PUBLIC grant. Check effective privileges,
// including inherited grants, column ACLs and default EXECUTE on new functions.
export async function checkPublic(db: Session) {
  const { rows } = await db.query<{ object: string; problem: string }>(`
    with external_roles as (
      select unnest(array['anon','authenticated']::name[]) as role
    ), relations as (
      select oid, relname, relkind, relrowsecurity from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r','p','v','m','f')
    )
    select relname as object, 'RLS' as problem from relations
      where relkind in ('r','p') and not relrowsecurity
    union all
    select relname, 'policy' from relations join pg_policy on polrelid = relations.oid
    union all
    select relname, 'grant' from relations cross join external_roles
      where has_table_privilege(role, oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
         or has_any_column_privilege(role, oid, 'SELECT,INSERT,UPDATE,REFERENCES')
    union all
    select proname, 'execute' from pg_proc cross join external_roles
      where pronamespace = 'public'::regnamespace and has_function_privilege(role, oid, 'EXECUTE')
  `);
  if (rows.length)
    throw new Error(
      rows.map(({ object, problem }) => `${object} (${problem})`).join(", "),
    );
}

export async function checkServer(db: Session, login: boolean) {
  const { rows } = await db.query(
    `
    select 1 from pg_roles r
    where rolname = current_user and current_user = 'app_server'
      and rolcanlogin = $1 and rolbypassrls
      and not (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolinherit)
      and not exists (select 1 from pg_auth_members where member = r.oid)
      and not has_database_privilege(current_database(), 'CREATE')
      and not has_schema_privilege('public', 'CREATE')
      and not exists (
        select 1 from pg_namespace
        where nspname not in ('public', 'information_schema') and nspname !~ '^pg_'
          and has_schema_privilege(oid, 'USAGE,CREATE')
      )
      and has_table_privilege('public.product_report', 'SELECT')
      and has_function_privilege('public.open_offers(text)', 'EXECUTE')
      and has_function_privilege('public.purge_creation(uuid)', 'EXECUTE')
      and not has_table_privilege('public.products', 'INSERT,UPDATE,DELETE')
      and not has_table_privilege('public.offers', 'INSERT,UPDATE,DELETE')
  `,
    [login],
  );
  if (rows.length !== 1) throw new Error("app_server 권한");
}
