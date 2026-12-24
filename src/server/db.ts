import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { removeOrphans } from "../integrations/photos";
import { launch } from "../integrations/pricing";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { readFile, mkdir } from "node:fs/promises";
import { assertLocal, FlowError } from "./errors";

export interface Session {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export const poolUser = "app_server.cppnefvbqlfubvjraimt";

// Parse only the fields we use. URI options must never replace the TLS config.
export function poolAddress(connection: string) {
  const invalid = new Error("애피소드 트랜잭션 풀러 주소를 확인해 주세요.");
  if (!URL.canParse(connection)) throw invalid;
  const url = new URL(connection);
  if (
    url.protocol !== "postgresql:" ||
    url.username !== poolUser ||
    !url.password ||
    !/^aws-\d+-ap-northeast-2\.pooler\.supabase\.com$/.test(url.hostname) ||
    url.port !== "6543" ||
    url.pathname !== "/postgres" ||
    url.search ||
    url.hash
  )
    throw invalid;
  return url;
}

export function poolOptions(connection: string) {
  const url = poolAddress(connection);
  return {
    host: url.hostname,
    port: 6543,
    database: "postgres",
    user: poolUser,
    password: decodeURIComponent(url.password),
    ssl: {
      ca: readFileSync("src/server/supabase-prod-ca-2021.crt", "utf8"),
      rejectUnauthorized: true,
      servername: url.hostname,
    },
    max: 2,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  };
}

export function createPool(connection: string) {
  const pool = new Pool(poolOptions(connection));
  // Idle disconnects are removed by pg. Never log the driver error or client.
  pool.on("error", () => console.error("대기 중인 DB 연결이 끊겼습니다."));
  return pool;
}

export async function postgresTransaction<T>(
  pool: Pool,
  work: (session: Session) => Promise<T>,
) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    // Supavisor transaction mode: unnamed queries, no session state.
    const result = await work({
      async query<T>(sql: string, params?: unknown[]) {
        const { rows } = await client.query(sql, params);
        return { rows: rows as T[] };
      },
    });
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
      throw new Error("DB 트랜잭션을 취소하지 못했습니다.");
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

const connections = globalThis as typeof globalThis & {
  aepisodDb?: Promise<PGlite>;
  aepisodPool?: Pool;
};

export async function transaction<T>(work: (session: Session) => Promise<T>) {
  try {
    const url = process.env.AEPISOD_DATABASE_URL;
    const remoteDev = process.env.AEPISOD_DB === "remote";
    if (
      process.env.AEPISOD_E2E !== "1" &&
      (remoteDev || (process.env.NODE_ENV === "production" && url))
    ) {
      if (!url) throw new Error("DB 접속 정보가 없습니다.");
      return await postgresTransaction(
        (connections.aepisodPool ??= createPool(url)),
        work,
      );
    }
    return await (await getDb()).transaction(work);
  } catch (error) {
    if (error instanceof FlowError) throw error;
    // Driver errors may include the original query and its bound parameters.
    throw new Error("처리하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}

export async function initializeDatabase(db: PGlite) {
  assertLocal();
  await db.transaction(async (tx) => {
    await tx.exec("reset role");
    const {
      rows: [state],
    } = await tx.query<{ schema: boolean; role: boolean }>(
      `select to_regclass('public.products') is not null as schema,
              to_regrole('app_server') is not null as role`,
    );
    if (!state.schema) {
      await tx.exec(
        "create role anon; create role authenticated; create role service_role bypassrls;",
      );
      await tx.exec(
        await readFile("supabase/migrations/0001_init.sql", "utf8"),
      );
    }
    if (!state.role)
      await tx.exec(
        await readFile("supabase/migrations/0002_app_server.sql", "utf8"),
      );
    if (
      !(
        await tx.query(
          "select 1 where to_regclass('public.funnel') is not null",
        )
      ).rows.length
    )
      await tx.exec(
        await readFile("supabase/migrations/0003_checkout.sql", "utf8"),
      );
    if (
      !(
        await tx.query(
          "select 1 from information_schema.columns where table_schema='public' and table_name='offers' and column_name='manual_limit'",
        )
      ).rows.length
    )
      await tx.exec(
        await readFile("supabase/migrations/0004_manual_delivery.sql", "utf8"),
      );
    if (
      !(
        await tx.query(
          "select 1 from information_schema.columns where table_schema='public' and table_name='creations' and column_name='consent_sms'",
        )
      ).rows.length
    )
      await tx.exec(
        await readFile(
          "supabase/migrations/0005_storybook_seasons.sql",
          "utf8",
        ),
      );
    if (
      !(
        await tx.query(
          "select 1 where to_regclass('public.storybook_photos') is not null",
        )
      ).rows.length
    )
      await tx.exec(
        await readFile(
          "supabase/migrations/0006_storybook_storage.sql",
          "utf8",
        ),
      );
    if (process.env.AEPISOD_STORYBOOK_DEMO === "1")
      await tx.exec(
        await readFile("supabase/seed.storybook.local.sql", "utf8"),
      );
    await tx.exec(
      (await readFile("supabase/seed.local.sql", "utf8")).replace(
        "__PRICE__",
        String(launch.price),
      ),
    );
    await tx.exec("set role app_server; select purge_expired()");
  });
  return db;
}

export async function cleanLocal(db: PGlite) {
  assertLocal();
  await db.transaction(async (tx) => {
    await tx.query("select purge_expired()");
    const { rows } = await tx.query<{ path: string }>("select path from files");
    await removeOrphans(new Set(rows.map((row) => row.path)));
  });
}

// Keep one embedded Postgres connection through dev hot reloads.
export function getDb() {
  assertLocal();
  return (connections.aepisodDb ??= (async () => {
    const key = process.env.AEPISOD_E2E_STORE;
    const directory =
      process.env.AEPISOD_E2E === "1"
        ? key && /^[0-9]+$/.test(key)
          ? ".local/e2e-" + key
          : undefined
        : ".local/db";
    if (directory) await mkdir(directory, { recursive: true });
    const db = await initializeDatabase(new PGlite(directory));
    await cleanLocal(db);
    const timer = setInterval(() => {
      if (db.closed) clearInterval(timer);
      else
        void cleanLocal(db).catch(() =>
          console.error("로컬 보관 기한 정리 실패"),
        );
    }, 30000);
    timer.unref();
    return db;
  })());
}
