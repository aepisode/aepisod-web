import "server-only";
import type { Creation } from "@/server/types";
import type { Session } from "@/server/db";

export async function lockCreation(db: Session, id: string, hash: string) {
  return (
    await db.query<Creation & { expired: boolean }>(
      `select id,product_id,product_version,landing,source,answers,last_question,
      share_id,first_viewed_at,delete_after<=now() as expired from creations
     where id=$1 and owner_key_hash=$2 and purged_at is null for update`,
      [id, hash],
    )
  ).rows[0];
}

export async function paidLinks(db: Session, email: string, only?: string) {
  const { rows } = await db.query<{ id: string; hash: string }>(
    `select c.id,c.owner_key_hash as hash from orders o join creations c on c.id=o.creation_id
 where o.status='paid' and o.email=$1 and c.purged_at is null and c.delete_after>now() and ($2::uuid is null or c.id=$2)`,
    [email, only ?? null],
  );
  return rows;
}
