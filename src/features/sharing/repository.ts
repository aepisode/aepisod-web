import "server-only";
import type { Session } from "@/server/db";

export async function paidReady(tx: Session, id: string) {
  return (
    (
      await tx.query(
        "select 1 from steps where creation_id=$1 and key='full' and access='paid' and status='done'",
        [id],
      )
    ).rows.length > 0
  );
}

export async function setShare(tx: Session, id: string, enable: boolean) {
  return (
    await tx.query<{ share_id: string | null }>(
      "update creations set share_id=case when $2 then coalesce(share_id,gen_random_uuid()) end where id=$1 returning share_id",
      [id, enable],
    )
  ).rows[0];
}

export async function publicCard(db: Session, shareId: string) {
  return (
    await db.query<{
      product_id: string;
      portrait: import("@/products/types").Portrait;
      line: string;
    }>(
      `
 select c.product_id,s.blocks->0->'portrait' as portrait,s.blocks->0->>'line' as line
 from creations c join steps s on s.creation_id=c.id
 where c.share_id=$1 and c.purged_at is null and c.delete_after>now()
 and s.access='free' and s.status='done' and s.key='free'
 and exists(select 1 from orders o where o.creation_id=c.id and o.status='paid')
 and exists(select 1 from steps f where f.creation_id=c.id and f.key='full' and f.status='done')`,
      [shareId],
    )
  ).rows[0];
}
