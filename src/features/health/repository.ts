import "server-only";
import type { Session } from "@/server/db";

export async function ping(tx: Session) {
  const { rows } = await tx.query<{ ok: boolean }>("select true as ok");
  return rows[0]?.ok === true;
}
