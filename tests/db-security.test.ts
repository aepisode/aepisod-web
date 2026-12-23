import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { checkPublic, checkServer } from "../scripts/db-security";
import {
  initializeDatabase,
  poolOptions,
  poolUser,
  postgresTransaction,
} from "../src/server/db";

test("전체 마이그레이션의 RLS·정책·외부 권한", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon; create role authenticated; create role service_role bypassrls;",
  );
  const dir = "supabase/migrations";
  for (const name of readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync(dir + "/" + name, "utf8"));
  await checkPublic(db);
  await db.exec("set role app_server");
  await checkServer(db, false);
});

test("0001 DB 업그레이드와 새 테이블·뷰·함수의 보안 위반 탐지", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon; create role authenticated; create role service_role bypassrls;",
  );
  await db.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  await db.exec(
    "insert into products (id,name) values ('existing','기존 상품')",
  );
  // 원격에만 있는 이벤트 함수의 권한을 재현한다.
  await db.exec(`
    create function public.rls_auto_enable() returns event_trigger language plpgsql as $$
    begin
      if to_regclass('public.auto_probe') is not null then
        alter table public.auto_probe enable row level security;
      end if;
    end $$;
    grant execute on function public.rls_auto_enable() to anon, authenticated;
    create event trigger auto_rls on ddl_command_end when tag in ('CREATE TABLE')
      execute function public.rls_auto_enable();
  `);
  await assert.rejects(checkPublic(db), /rls_auto_enable \(execute\)/);
  await initializeDatabase(db);
  await initializeDatabase(db);
  assert.equal(
    (await db.query("select 1 from products where id='existing'")).rows.length,
    1,
  );
  await checkServer(db, false);
  await checkPublic(db);
  await assert.rejects(
    db.exec("update public.products set status='live'"),
    /permission denied/,
  );

  await db.exec("reset role; create table auto_probe (id integer);");
  await checkPublic(db);
  await db.exec("create table probe (id integer);");
  await assert.rejects(checkPublic(db), /probe \(RLS\)/);
  await db.exec(
    "alter table probe enable row level security; create policy probe_policy on probe using (true)",
  );
  await assert.rejects(checkPublic(db), /probe \(policy\)/);
  await db.exec(
    "drop policy probe_policy on probe; grant select on probe to anon",
  );
  await assert.rejects(checkPublic(db), /probe \(grant\)/);
  await db.exec(
    "revoke select on probe from anon; grant update(id) on probe to authenticated",
  );
  await assert.rejects(checkPublic(db), /probe \(grant\)/);
  await db.exec(
    "revoke update(id) on probe from authenticated; create view probe_view as select * from probe; grant select on probe_view to public",
  );
  await assert.rejects(checkPublic(db), /probe_view \(grant\)/);
  await db.exec(
    "drop view probe_view; create function probe_fn() returns int language sql as 'select 1'",
  );
  await assert.rejects(checkPublic(db), /probe_fn \(execute\)/);
  await db.exec(
    "drop function probe_fn(); drop table probe; set role app_server",
  );
  await checkPublic(db);
});

test("서울 프로젝트 전용 풀러와 TLS 인증서 검증을 강제", () => {
  const url = `postgresql://${poolUser}:example@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres`;
  assert.equal(poolOptions(url).ssl.rejectUnauthorized, true);
  assert.throws(() => poolOptions("malformed address"), {
    message: "애피소드 트랜잭션 풀러 주소를 확인해 주세요.",
  });
  for (const invalid of [
    url + "?sslmode=disable",
    url.replace(poolUser, "postgres"),
    url.replace("6543", "5432"),
    url.replace("supabase.com", "example.com"),
  ])
    assert.throws(() => poolOptions(invalid));
});

test("롤백 자체가 실패하면 의도한 취소와 구분하고 연결을 폐기", async () => {
  const calls: string[] = [];
  const client = {
    async query(sql: string) {
      calls.push(sql);
      if (sql === "ROLLBACK") throw new Error("connection lost");
      return { rows: [] };
    },
    release(discard: boolean) {
      calls.push(discard ? "discard" : "release");
    },
  };
  const pool = { connect: async () => client } as unknown as Pool;
  await assert.rejects(
    postgresTransaction(pool, async (tx) => {
      await tx.query("select 1");
      throw new Error("intentional rollback");
    }),
    /취소하지 못했습니다/,
  );
  assert.deepEqual(calls, ["BEGIN", "select 1", "ROLLBACK", "discard"]);
});
