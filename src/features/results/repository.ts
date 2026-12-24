import "server-only";
import type { Session } from "@/server/db";
import type { Story, Chapter } from "@/products/types";
import type { Plan } from "@/integrations/text";
export type Step = {
  key: string;
  status: string;
  failures: number;
  blocks: Chapter[] | Plan | Story[];
};
export async function visibleSteps(tx: Session, id: string, paid: boolean) {
  return (
    await tx.query<Step>(
      "select key,status,failures,blocks from steps where creation_id=$1 and (access='free' or $2) order by key",
      [id, paid],
    )
  ).rows;
}
export async function seal(tx: Session, id: string) {
  await tx.query(
    "insert into steps(creation_id,key,access,status,finished_at) values($1,'full','paid','done',now()) on conflict do nothing",
    [id],
  );
}
type Claim = { id: string; attempts: number };
export async function claim(tx: Session, id: string, key: string) {
  const { rows } = await tx.query<Claim>(
    `insert into steps(creation_id,key,access,status,attempts,locked_until)
     values($1,$2,'paid','running',1,now()+interval '1 minute')
     on conflict(creation_id,key,revision) do update
     set status='running', attempts=steps.attempts+1, error=null, locked_until=excluded.locked_until
     where steps.status='queued' or (steps.status='failed' and steps.failures<3)
       or (steps.status='running' and (steps.locked_until is null or steps.locked_until<=now()))
     returning id,attempts`,
    [id, key],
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
  blocks: Chapter[] | Plan | null,
) {
  return (
    await tx.query<{ failures: number }>(
      `update steps set status=$3,failures=failures+case when $3='failed' then 1 else 0 end,blocks=$4,error=$5,locked_until=null,
       finished_at=case when $3='done' then now() end
     where id=$1 and attempts=$2 and status='running' returning failures`,
      [
        claim.id,
        claim.attempts,
        blocks ? "done" : "failed",
        JSON.stringify(blocks ?? []),
        blocks ? null : "generation",
      ],
    )
  ).rows[0];
}
