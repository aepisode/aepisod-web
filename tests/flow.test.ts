import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { initializeDatabase } from "../src/server/db";
import { offer } from "../src/server/catalog";
import { LocalPaymentAdapter } from "../src/server/adapters/payment";
import {
  answer,
  checkout,
  draft,
  edit,
  generate,
  result,
  shared,
  toggleShare,
} from "../src/server/flow";
import { products, validateRegistry } from "../src/products/registry";

const db = new PGlite();
before(async () => {
  await initializeDatabase(db);
});
after(async () => {
  await db.close();
});
const p = products[0],
  hash = randomUUID(),
  visitor = randomUUID();
const input = {
  product: p.id,
  source: { utm_source: "local", other: "skip" },
  visitor,
  landing: "main",
};
const save = (question: string, value: string, id?: string) =>
  answer(db, hash, { ...input, question, value, id });
const sql = async (s: string, args: unknown[] = []) =>
  (await db.query(s, args)).rows;
const price = async () => (await offer(db, p.id))!.id;
const email = "owner@example.com";

test("상품 주소와 질문 중복 검사", () => {
  assert.throws(() =>
    validateRegistry([p, { ...p, id: "alternative", slug: "mountain" }]),
  );
  assert.throws(() =>
    validateRegistry([
      { ...p, landings: { ...p.landings, start: p.landings.main } },
    ]),
  );
  assert.throws(() =>
    validateRegistry([{ ...p, questions: [p.questions[0], p.questions[0]] }]),
  );
});
test("일곱 테이블, 중복 없는 시드, 브라우저 권한 차단", async () => {
  await initializeDatabase(db);
  assert.equal(
    (await sql("select 1 from pg_tables where schemaname='public'")).length,
    7,
  );
  assert.equal((await sql("select 1 from offers")).length, products.length);
  await db.exec("reset role; set role anon");
  try {
    for (const table of [
      "products",
      "creations",
      "orders",
      "steps",
      "product_report",
    ])
      await assert.rejects(sql("select * from " + table), /permission denied/);
    await assert.rejects(
      sql("select purge_creation(gen_random_uuid())"),
      /permission denied/,
    );
  } finally {
    await db.exec("reset role; set role service_role");
  }
});
test("답 검증, 생성 실패와 재시도, 판매 중단, 알림 검증, 공유, 환불과 삭제", async () => {
  assert.equal(await draft(db, hash, p, "main"), undefined);
  await assert.rejects(save("nickname", " "));
  await assert.rejects(save("moment", "아직 잘 모르겠어요"));
  assert.equal((await sql("select 1 from creations")).length, 0);
  const { id } = await save("nickname", "구름콩");
  assert.equal((await draft(db, hash, p, "main")).last_question, "birth");
  assert.equal((await save("nickname", "구름콩")).id, id);
  await assert.rejects(save("birth", "2020-04-01", id));
  await assert.rejects(save("moment", "아직 잘 모르겠어요", id));
  await assert.rejects(generate(db, id, hash));
  await save("birth", "庚子己卯甲戌庚午", id);
  await assert.rejects(save("moment", "임의 답", id));
  await save("moment", "아직 잘 모르겠어요", id);
  await assert.rejects(checkout(db, id, hash, await price(), email));
  assert.equal(
    (
      await generate(db, id, hash, async () => {
        throw Error();
      })
    ).failed,
    true,
  );
  assert.equal((await result(db, id, hash)).failed, true);
  await Promise.all([generate(db, id, hash), generate(db, id, hash)]);
  assert.deepEqual(
    await sql("select attempts,access from steps where creation_id=$1", [id]),
    [{ attempts: 2, access: "free" }],
  );
  assert.deepEqual((await result(db, id, hash)).full, []);
  await assert.rejects(toggleShare(db, id, hash, true));
  const other = await save("nickname", "새초안");
  await assert.rejects(edit(db, id, hash), { code: "DRAFT_EXISTS" });
  assert.equal((await result(db, id, hash)).free.length, 1);
  await sql("select purge_creation($1)", [other.id]);
  await edit(db, id, hash);
  await save("nickname", "콩이", id);
  await save("birth", "庚子己卯甲戌庚午", id);
  await save("moment", "마음을 표현할 때", id);
  await generate(db, id, hash);
  const offerId = await price();
  const version = p.version;
  p.version = "fixture-new";
  assert.equal((await result(db, id, hash)).price, undefined);
  await assert.rejects(checkout(db, id, hash, offerId, email));
  p.version = version;
  const change = async (status: string) =>
    sql("update products set status=$2 where id=$1", [p.id, status]);
  await change("paused");
  await assert.rejects(save("nickname", "구름"));
  await assert.rejects(checkout(db, id, hash, offerId, email));
  assert.equal((await result(db, id, hash)).price, undefined);
  await change("live");
  const buy = () => checkout(db, id, hash, offerId, email);
  const [a, b] = await Promise.all([buy(), buy()]);
  assert.equal(a.id, b.id);
  assert.deepEqual(await sql("select source from orders where id=$1", [a.id]), [
    { source: { utm_source: "local" } },
  ]);
  await assert.rejects(edit(db, id, hash));
  const gateway = new LocalPaymentAdapter(db);
  const event = {
    type: "paid" as const,
    orderId: a.id,
    paymentId: randomUUID(),
    eventId: randomUUID(),
    amount: a.amount_krw,
  };
  await assert.rejects(gateway.handle({ ...event, amount: 1 }), {
    code: "AMOUNT_MISMATCH",
  });
  assert.equal((await result(db, id, hash)).paid, false);
  await change("paused");
  assert.deepEqual(
    await Promise.all([gateway.handle(event), gateway.handle(event)]),
    [{ duplicate: false }, { duplicate: true }],
  );
  assert.equal((await sql("select 1 from payment_events")).length, 1);
  await generate(db, id, hash, async () => [
    { type: "card", title: "private", body: "only owner", publicCard: true },
  ]);
  assert((await result(db, id, hash)).full.length > 0);
  await assert.rejects(result(db, id, "other"));
  await assert.rejects(toggleShare(db, id, "other", true));
  const key = (await toggleShare(db, id, hash, true)).share_id!;
  const card = await shared(db, key);
  assert.equal(card?.body, p.shareCard.body);
  assert.deepEqual(Object.keys(card!).sort(), ["body", "portrait", "title"]);
  await toggleShare(db, id, hash, false);
  assert.equal(await shared(db, key), undefined);
  const second = (await toggleShare(db, id, hash, true)).share_id!;
  assert.notEqual(second, key);
  await gateway.handle({ ...event, eventId: randomUUID(), type: "refunded" });
  await assert.rejects(gateway.handle({ ...event, eventId: randomUUID() }));
  assert.equal(await shared(db, second), undefined);
  assert.deepEqual((await result(db, id, hash)).full, []);
  await assert.rejects(toggleShare(db, id, hash, true));
  await change("live");
  await sql("update offers set closes_at=now() where id=$1", [offerId]);
  assert.equal(await offer(db, p.id), undefined);
  await sql("update creations set delete_after=now() where id=$1", [id]);
  await assert.rejects(result(db, id, hash), { code: "EXPIRED" });
  const report = () =>
    sql("select * from product_report where product_id=$1", [p.id]);
  const before = await report();
  await sql("select purge_creation($1)", [id]);
  await assert.rejects(generate(db, id, hash));
  assert.deepEqual(await report(), before);
  assert.deepEqual(
    await sql("select answers,owner_key_hash from creations where id=$1", [id]),
    [{ answers: {}, owner_key_hash: null }],
  );
});
