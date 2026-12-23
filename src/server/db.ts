import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { readFile, mkdir } from "node:fs/promises";
import { assertLocal, FlowError } from "./errors";

export interface Session {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export async function transaction<T>(work: (session: Session) => Promise<T>) {
  try {
    return await (await getDb()).transaction(work);
  } catch (error) {
    if (error instanceof FlowError) throw error;
    // Driver errors may include the original query and its bound parameters.
    throw new Error("처리하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}

export async function initializeDatabase(db: PGlite) {
  assertLocal();
  const migration = await readFile("supabase/migrations/0001_init.sql", "utf8");
  const fixtures = await readFile("supabase/seed.local.sql", "utf8");
  await db.transaction(async (tx) => {
    const check = await tx.query<{ ready: boolean }>(
      "select to_regclass('public.products') is not null as ready",
    );
    if (!check.rows[0].ready) {
      await tx.exec(
        "create role anon; create role authenticated; create role service_role bypassrls;",
      );
      await tx.exec(migration);
    }
    await tx.exec(fixtures);
  });
  await db.exec("set role service_role");
  return db;
}

// Keep one embedded Postgres connection through dev hot reloads.
const local = globalThis as typeof globalThis & { aepisodDb?: Promise<PGlite> };
export function getDb() {
  assertLocal();
  return (local.aepisodDb ??= (async () => {
    if (process.env.AEPISOD_E2E === "1")
      return initializeDatabase(new PGlite());
    await mkdir(".local/db", { recursive: true });
    return initializeDatabase(new PGlite(".local/db"));
  })());
}
