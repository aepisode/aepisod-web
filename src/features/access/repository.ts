import "server-only";
import type { Creation } from "@/server/types";
import type { Session } from "@/server/db";

export async function lockCreation(db: Session, id: string, hash: string) {
  return (
    await db.query<Creation & { expired: boolean }>(
      `select id,product_id,product_version,landing,source,answers,last_question,
      share_id,sample,verification,(purged_at is not null or delete_after<=now()) as expired from creations
     where id=$1 and (owner_key_hash=$2 or purged_at is not null) for update`,
      [id, hash],
    )
  ).rows[0];
}

export async function paidLinks(db: Session, email: string, only?: string) {
  const { rows } = await db.query<{ id: string; hash: string }>(
    `select c.id,c.owner_key_hash as hash from orders o join creations c on c.id=o.creation_id
 join offers f on f.id=o.offer_id where f.manual_limit is null and o.status='paid' and o.email=$1 and c.purged_at is null and c.delete_after>now() and ($2::uuid is null or c.id=$2)`,
    [email, only ?? null],
  );
  return rows;
}

export async function issueLink(tx: Session, id: string, digest: string) {
  await tx.query(
    "insert into access_keys(digest,creation_id,kind,expires_at) values($1,$2,'link',now()+interval '15 minutes')",
    [digest, id],
  );
}
export async function redeemLink(tx: Session, token: string, grant: string) {
  const { rows } = await tx.query<{ creation_id: string }>(
    `with used as (
 delete from access_keys where digest=$1 and kind='link' and expires_at>now() returning creation_id)
 insert into access_keys(digest,creation_id,kind,expires_at)
 select $2,creation_id,'grant',now()+interval '30 days' from used returning creation_id`,
    [token, grant],
  );
  return rows[0]?.creation_id;
}
export async function granted(tx: Session, id: string, digest: string) {
  return (
    await tx.query<{ hash: string }>(
      `select c.owner_key_hash as hash from access_keys k join creations c on c.id=k.creation_id
 where c.id=$1 and k.digest=$2 and k.kind='grant' and k.expires_at>now()`,
      [id, digest],
    )
  ).rows[0]?.hash;
}
export async function hasLink(
  tx: Session,
  id: string,
  hash: string,
  digest: string,
) {
  return (
    (
      await tx.query(
        `select 1 from access_keys k join creations c on c.id=k.creation_id
 where c.id=$1 and c.owner_key_hash=$2 and k.digest=$3 and k.kind='link' and k.expires_at>now()`,
        [id, hash, digest],
      )
    ).rows.length > 0
  );
}
