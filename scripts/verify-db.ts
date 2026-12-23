import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import {
  createPool,
  postgresTransaction,
  type Session,
} from "../src/server/db";
import { checkPublic, checkServer, verificationCode } from "./db-security";

let step = "접속";
async function verify() {
  const { AEPISOD_DATABASE_URL } = parseEnv(readFileSync(".env.local", "utf8"));
  if (!AEPISOD_DATABASE_URL) throw new Error();
  const pool = createPool(AEPISOD_DATABASE_URL);
  const key = "db-check-" + randomUUID();
  const rollback = new Error();
  const read = async (tx: Session) =>
    (
      await tx.query<{ payload: { probe: string } }>(
        "select payload from public.payment_events where idempotency_key = $1",
        [key],
      )
    ).rows;
  try {
    await postgresTransaction(pool, async (tx) => {
      step = "계정·스키마 권한";
      await checkServer(tx, true);
      step = "RLS·정책·외부 권한";
      await checkPublic(tx);
      step = "시험 데이터 저장·조회";
      await tx.query(
        "insert into public.payment_events(idempotency_key,type,payload) values ($1,'db-check',$2)",
        [key, { probe: key }],
      );
      if ((await read(tx))[0]?.payload.probe !== key) throw new Error();
      step = "트랜잭션 취소";
      throw rollback;
    }).catch((error) => {
      if (error !== rollback) throw error;
    });
    if ((await postgresTransaction(pool, read)).length) throw new Error();
    console.log("계정과 스키마, RLS, 외부 권한, 저장·조회·취소 확인 완료");
  } finally {
    await pool.end();
  }
}
verify().catch((error: unknown) => {
  console.error(`DB 확인 실패 (${step}, ${verificationCode(error)})`);
  process.exitCode = 1;
});
