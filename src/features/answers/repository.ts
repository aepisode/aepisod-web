import "server-only";
import type { Session } from "@/server/db";
import type { Creation, Answers } from "@/server/types";
import type { Product } from "@/products/types";

export async function draft(
  db: Session,
  hash: string,
  p: Product,
  landing: string,
) {
  return (
    await db.query<Pick<Creation, "id" | "answers" | "last_question">>(
      `select id,answers,last_question from creations
 where owner_key_hash=$1 and product_id=$2 and landing=$3 and product_version=$4 and last_question is not null
 and purged_at is null and delete_after>now() order by created_at desc limit 1`,
      [hash, p.id, landing, p.version],
    )
  ).rows[0];
}

export async function createDraft(
  tx: Session,
  p: Product,
  hash: string,
  landing: string,
  source: Record<string, string>,
  visitor: string,
) {
  return (
    await tx.query<{ id: string }>(
      `insert into creations
    (product_id,product_version,stage,owner_key_hash,landing,source,visitor_id,last_question)
    select id,$2,stage,$3,$4,$5,$6,$7 from products where id=$1 returning id`,
      [p.id, p.version, hash, landing, source, visitor, p.questions[0].id],
    )
  ).rows[0].id;
}

export async function save(
  tx: Session,
  id: string,
  answers: Answers,
  next: string | null,
) {
  await tx.query(
    "update creations set answers=$2,last_question=$3 where id=$1",
    [id, answers, next],
  );
}

export async function reopen(tx: Session, id: string, first: string) {
  await tx.query("delete from steps where creation_id=$1 and access='free'", [
    id,
  ]);
  await tx.query("update creations set last_question=$2 where id=$1", [
    id,
    first,
  ]);
}
