import "server-only";
import type { Session } from "@/server/db";
import type { Block } from "@/products/types";

type Step = { access: "free" | "paid"; status: string; blocks: Block[] };

export async function visibleSteps(tx: Session, id: string, paid: boolean) {
  return (
    await tx.query<Step>(
      `select distinct on (access) access,status,blocks from steps
     where creation_id=$1 and (access='free' or $2) order by access,revision desc`,
      [id, paid],
    )
  ).rows;
}

export async function markViewed(tx: Session, id: string) {
  await tx.query(
    `update creations set first_viewed_at=now() where id=$1
     and exists(select 1 from steps where creation_id=$1 and access='free' and status='done')`,
    [id],
  );
}

type Claim = { id: string; attempts: number };
export async function claim(
  tx: Session,
  id: string,
  key: string,
  access: Step["access"],
  retry: boolean,
) {
  const { rows } = await tx.query<Claim>(
    `insert into steps(creation_id,key,access,status,attempts,locked_until)
     values($1,$2,$3,'running',1,now()+interval '1 minute')
     on conflict(creation_id,key,revision) do update
     set status='running', attempts=steps.attempts+1, error=null, locked_until=excluded.locked_until
     where steps.status='queued' or (steps.status='failed' and $4)
       or (steps.status='running' and (steps.locked_until is null or steps.locked_until<=now()))
     returning id,attempts`,
    [id, key, access, retry],
  );
  if (rows.length) return { state: "running" as const, claim: rows[0] };
  const current = await tx.query<{ status: string }>(
    "select status from steps where creation_id=$1 and key=$2 and revision=1",
    [id, key],
  );
  return { state: current.rows[0].status };
}

export async function renew(tx: Session, claim: Claim) {
  await tx.query(
    `update steps set locked_until=now()+interval '1 minute'
     where id=$1 and attempts=$2 and status='running'`,
    [claim.id, claim.attempts],
  );
}

// A previous attempt must never overwrite a retry, an edit or a purge.
export async function finish(
  tx: Session,
  claim: Claim,
  blocks: Block[] | null,
) {
  await tx.query(
    `update steps set status=$3,blocks=$4,error=$5,locked_until=null,
       finished_at=case when $3='done' then now() end
     where id=$1 and attempts=$2 and status='running'`,
    [
      claim.id,
      claim.attempts,
      blocks ? "done" : "failed",
      JSON.stringify(blocks ?? []),
      blocks ? null : "generation",
    ],
  );
}
