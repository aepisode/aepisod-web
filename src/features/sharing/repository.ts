import "server-only";
import type { Session } from "@/server/db";

export async function paidReady(tx: Session, id: string) {
  return (
    (
      await tx.query(
        "select 1 from steps where creation_id=$1 and access='paid' and status='done'",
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
  // Only project the explicitly public card from the stored paid result.
  return (
    await db.query<{ product_id: string; title: string; body: string }>(
      `
 select c.product_id, b->>'title' as title,b->>'body' as body
 from creations c join steps s on s.creation_id=c.id cross join lateral jsonb_array_elements(s.blocks) b
 where c.share_id=$1 and c.purged_at is null and c.delete_after>now()
 and s.access='paid' and s.status='done' and b->>'type'='card' and b->>'publicCard'='true'
 and exists(select 1 from orders o where o.creation_id=c.id and o.status='paid')
 order by s.revision desc limit 1`,
      [shareId],
    )
  ).rows[0];
}
