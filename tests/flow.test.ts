import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { getDb, initializeDatabase, transaction } from "../src/server/db";
import { offer, latest } from "../src/features/orders/repository";
import {
  prepare,
  pay,
  applyPayment,
  track,
  returnToOrder,
} from "../src/features/orders/service";
import {
  prepareGeneration,
  result,
  runPending,
  sendAgain,
} from "../src/features/results/service";
import { shared, toggleShare } from "../src/features/sharing/service";
import { preview } from "../src/features/access/service";
import { localText } from "../src/integrations/text";
import { localPayment, type PaymentEvent } from "../src/integrations/payment";
import { products, validateRegistry } from "../src/products/registry";
import { consent, legalReady } from "../src/server/editorial";
import type { Product } from "../src/products/types";
let db: PGlite;
before(async () => {
  process.env.AEPISOD_E2E = "1";
  process.env.AEPISOD_TEST_NOW = "2026-12-24T12:00:00+09:00";
  db = await getDb();
});
after(async () => {
  await db.close();
});
const p = products[0],
  hash = randomUUID();
const source = {
  utm_source: "local",
  utm_medium: "email",
  utm_content: "kid",
  utm_campaign: "launch",
  utm_term: "fun",
};
async function input(product: Product = p) {
  const price = (await offer(db, product.id))!;
  return {
    product: product.id,
    landing: "main",
    source,
    answers: product.sample,
    requestKey: randomUUID(),
    offerId: price.id,
    amount: price.price_krw,
    agreements: [true, true, true, true],
    version: consent.version,
    email: "owner@example.com",
  };
}
const sql = async (s: string, args: unknown[] = []) =>
  (await db.query(s, args)).rows;
const manage = (s: string, args: unknown[]) =>
  db.transaction(async (tx) => {
    await tx.exec("reset role");
    await tx.query(s, args);
    await tx.exec("set role app_server");
  });
async function paid() {
  const data = await input(products[1]);
  const { id } = await prepare(hash, data);
  await pay(id, hash, data.offerId, data.amount);
  return id;
}
const handle = (event: PaymentEvent) =>
  transaction((tx) => applyPayment(tx, event));
test("상품 주소와 질문 중복 검사", () => {
  assert.throws(() =>
    validateRegistry([p, { ...p, id: "alternative", slug: p.slug }]),
  );
  assert.throws(() => validateRegistry([{ ...p, aliases: [p.slug] }]));
  assert.throws(() =>
    validateRegistry([
      { ...p, landings: { ...p.landings, start: p.landings.main } },
    ]),
  );
  assert.throws(() =>
    validateRegistry([{ ...p, questions: [p.questions[0], p.questions[0]] }]),
  );
  assert.equal(legalReady, false);
});
test("열 테이블, 중복 없는 시드, 브라우저 권한 차단", async () => {
  await initializeDatabase(db);
  assert.equal(
    (await sql("select 1 from pg_tables where schemaname='public'")).length,
    10,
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
      "access_keys",
      "funnel",
      "storybook_photos",
    ])
      await assert.rejects(sql("select * from " + table), /permission denied/);
    await assert.rejects(
      sql("select purge_creation(gen_random_uuid())"),
      /permission denied/,
    );
    await assert.rejects(sql("select purge_expired()"), /permission denied/);
    await assert.rejects(sql("select clean_storybook()"), /permission denied/);
    await assert.rejects(
      sql("insert into storybook_photos default values"),
      /permission denied/,
    );
  } finally {
    await db.exec("reset role; set role app_server");
  }
});
test("답 검증, 동의 전 미저장, 재시도, 판매 중단, 알림 검증, 공유, 환불과 삭제", async () => {
  const data = await input();
  for (const bad of [
    { name: " " },
    { name: "0123" },
    { guardian: "any" },
    { situation: "toy" },
    { character: "missing" },
    { character: "" },
    { timeKnown: true },
    { birth: "2020-04-01" },
    { birth: "庚子己卯甲戌庚午" },
    { story: "임의 답" },
    { sajuRuleVersion: "0" },
  ])
    await assert.rejects(
      prepare(hash, { ...data, answers: { ...data.answers, ...bad } }),
    );
  for (const bad of [
    { version: "old" },
    { agreements: [] },
    { agreements: [true, true, true, false] },
    { offerId: randomUUID() },
    { amount: 1 },
    { landing: "constructor" },
    { source: { private: "secret" } },
  ])
    await assert.rejects(prepare(hash, { ...data, ...bad }));
  const other = await input(products[1]);
  for (const bad of [
    { plays: ["blocks", "blocks"] },
    { talents: ["self"] },
    { talents: Array(5).fill("self") },
  ])
    await assert.rejects(
      prepare(hash, { ...other, answers: { ...other.answers, ...bad } }),
    );
  assert.equal((await sql("select 1 from creations")).length, 0);
  const [{ id }, second] = await Promise.all([
    prepare(hash, data),
    prepare(hash, data),
  ]);
  assert.equal(id, second.id);
  await assert.rejects(prepare("other", data));
  await assert.rejects(
    prepare(hash, { ...data, answers: { ...data.answers, name: "다른아이" } }),
  );
  const order = (await latest(db, id))!;
  assert.deepEqual(
    await sql("select source from orders where creation_id=$1", [id]),
    [{ source }],
  );
  assert.deepEqual(
    await sql(
      "select consent_version,consented_at is not null as ok,visitor_id from creations where id=$1",
      [id],
    ),
    [{ consent_version: consent.version, ok: true, visitor_id: null }],
  );
  await assert.rejects(prepareGeneration(id, hash));
  await assert.rejects(toggleShare(id, hash, true));
  assert.deepEqual((await result(id, hash)).free, p.compose(p.sample));
  assert.deepEqual((await result(id, hash)).full, []);
  assert.equal(await returnToOrder(id, hash, p.slug), "pending");
  await assert.rejects(returnToOrder(id, hash, "another"));
  const version = p.version;
  p.version = "new";
  assert.equal((await result(id, hash)).price, undefined);
  await assert.rejects(pay(id, hash, data.offerId, data.amount));
  p.version = version;
  const change = (status: string) =>
    manage("update products set status=$2 where id=$1", [p.id, status]);
  await change("paused");
  await assert.rejects(prepare(hash, data));
  await assert.rejects(pay(id, hash, data.offerId, data.amount));
  assert.equal((await result(id, hash)).price, undefined);
  const event = localPayment(order);
  await assert.rejects(handle({ ...event, amount: 1 }), {
    code: "AMOUNT_MISMATCH",
  });
  assert.equal((await result(id, hash)).paid, false);
  const outcomes = await Promise.all([handle(event), handle(event)]);
  assert.deepEqual(
    outcomes.map((r) => r.duplicate),
    [false, true],
  );
  assert.equal((await sql("select 1 from payment_events")).length, 1);
  await assert.rejects(toggleShare(id, hash, true));
  const start = await prepareGeneration(id, hash);
  await start.run!();
  const invalid = await prepareGeneration(id, hash);
  assert.equal(
    await invalid.run!(async () => [
      { type: "card", title: "private", body: "only owner", publicCard: true },
    ]),
    "retrying",
  );
  assert.deepEqual((await result(id, hash)).full, []);
  await Promise.all([runPending(id, hash), runPending(id, hash)]);
  assert.equal((await result(id, hash)).full.length, 12);
  assert.deepEqual(
    await sql(
      "select attempts from steps where key='batch-1' and creation_id=$1",
      [id],
    ),
    [{ attempts: 2 }],
  );
  await assert.rejects(result(id, "other"));
  await assert.rejects(toggleShare(id, "other", true));
  const key = (await toggleShare(id, hash, true)).share_id!;
  const card = await shared(key);
  assert.deepEqual(card, {
    portrait: p.compose(p.sample).portrait,
    line: p.compose(p.sample).line,
    slug: p.slug,
  });
  await toggleShare(id, hash, false);
  assert.equal(await shared(key), undefined);
  const fresh = (await toggleShare(id, hash, true)).share_id!;
  assert.notEqual(fresh, key);
  await handle({
    ...event,
    uid: randomUUID(),
    eventId: randomUUID(),
    type: "refunded",
    partial: false,
    refund: data.amount,
    at: new Date().toISOString(),
  });
  await assert.rejects(
    handle({
      ...event,
      eventId: randomUUID(),
      uid: randomUUID(),
      paymentId: randomUUID(),
    }),
  );
  assert.equal(await shared(fresh), undefined);
  assert.deepEqual((await result(id, hash)).full, []);
  await assert.rejects(toggleShare(id, hash, true));
  await change("live");
  await manage("update offers set closes_at=now() where id=$1", [data.offerId]);
  assert.equal(await offer(db, p.id), undefined);
  await sql("update creations set delete_after=now() where id=$1", [id]);
  await assert.rejects(result(id, hash), { code: "EXPIRED" });
  const report = () =>
    sql("select * from product_report where product_id=$1", [p.id]);
  const before = await report();
  await sql("select purge_expired()");
  await assert.rejects(prepareGeneration(id, hash));
  await assert.rejects(result(id, hash), { code: "EXPIRED" });
  assert.deepEqual(await report(), before);
  assert.deepEqual(
    await sql("select answers,owner_key_hash from creations where id=$1", [id]),
    [{ answers: {}, owner_key_hash: null }],
  );
});
test("중단된 생성은 잠금 만료 후 이어지고 늦게 끝난 이전 작업은 덮어쓰지 않음", async () => {
  const id = await paid();
  const first = await prepareGeneration(id, hash);
  assert(first.run);
  assert.equal((await prepareGeneration(id, hash)).run, undefined);
  await sql("update steps set locked_until=now() where creation_id=$1", [id]);
  const second = await prepareGeneration(id, hash);
  assert(second.run);
  await second.run();
  await runPending(id, hash);
  const before = (await result(id, hash)).full;
  assert.equal(before.length, 13);
  await first.run(async () => [{ type: "text", title: "old", body: "old" }]);
  assert.deepEqual((await result(id, hash)).full, before);
  assert.deepEqual(
    await sql(
      "select status,attempts,locked_until from steps where creation_id=$1 and key='plan'",
      [id],
    ),
    [{ status: "done", attempts: 2, locked_until: null }],
  );
});
test("결제 마지막 쓰기가 실패하면 결제 확정과 알림이 함께 취소됨", async () => {
  const data = await input(products[1]),
    { id } = await prepare(hash, data);
  const count = await sql("select count(*) from payment_events");
  await db.exec(`reset role; create function fail_test_payment() returns trigger language plpgsql as $$
 begin raise exception 'test rollback'; end $$;
 create trigger fail_test_payment before update on creations
 for each row execute function fail_test_payment(); set role app_server;`);
  try {
    await assert.rejects(pay(id, hash, data.offerId, data.amount), {
      message: "처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
    });
    assert.deepEqual(
      await sql("select status,paid_at from orders where creation_id=$1", [id]),
      [{ status: "pending", paid_at: null }],
    );
    assert.deepEqual(await sql("select count(*) from payment_events"), count);
  } finally {
    await db.exec(
      "reset role; drop trigger fail_test_payment on creations; drop function fail_test_payment(); set role app_server",
    );
  }
  await pay(id, hash, data.offerId, data.amount);
  assert.equal((await result(id, hash)).paid, true);
});
test("오래 걸리는 생성 중에는 잠금을 갱신해 중복 실행을 막음", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const id = await paid();
  const work = await prepareGeneration(id, hash);
  assert(work.run);
  await work.run(async (input, signal) => {
    await sql("update steps set locked_until=now() where creation_id=$1", [id]);
    t.mock.timers.tick(20000);
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(
      await sql(
        "select locked_until>now() as active from steps where creation_id=$1 and key='plan'",
        [id],
      ),
      [{ active: true }],
    );
    assert.equal((await prepareGeneration(id, hash)).run, undefined);
    return localText("slow")(input, signal);
  });
  assert.deepEqual(
    await sql("select status from steps where creation_id=$1 and key='plan'", [
      id,
    ]),
    [{ status: "done" }],
  );
});
test("무료 열람은 주인 없이 집계만, 결제 미완료는 24시간 뒤 삭제", async () => {
  const data = await input(products[2]);
  for (const stage of ["start", "free", "checkout"]) await track(data, stage);
  assert.equal(
    (await sql("select 1 from creations where product_id=$1", [data.product]))
      .length,
    0,
  );
  assert.deepEqual(
    await sql("select total from funnel where product_id=$1", [data.product]),
    Array(3).fill({ total: 1 }),
  );
  const { id } = await prepare(hash, data);
  assert.deepEqual(
    await sql(
      "select delete_after-created_at=interval '24 hours' as ok from creations where id=$1",
      [id],
    ),
    [{ ok: true }],
  );
  await sql("update creations set delete_after=now() where id=$1", [id]);
  await sql("select purge_expired()");
  assert.equal((await latest(db, id))!.email, null);
  assert.deepEqual(
    await sql("select blocks from steps where creation_id=$1", [id]),
    [{ blocks: [] }],
  );
});
for (const mode of ["partial", "malformed", "fail", "slow"])
  test("묶음 저장, 복구·실패·재생성 금지 " + mode, async () => {
    const id = await paid();
    const run = async () => {
      const work = await prepareGeneration(id, hash);
      return work.run ? work.run(localText(mode)) : work.state;
    };
    await run();
    await run();
    assert.deepEqual((await result(id, hash)).full, []);
    if (mode !== "slow") {
      assert.equal(await run(), "retrying");
      assert((await result(id, hash)).retrying);
    }
    if (mode === "fail") {
      await run();
      assert.equal(await run(), "failed");
      assert.equal(await run(), "failed");
      assert.equal((await latest(db, id))?.refund_due, true);
      assert.equal((await result(id, hash)).failed, true);
    } else {
      await runPending(id, hash);
      assert.equal(await run(), "done");
      assert.equal((await result(id, hash)).full.length, 13);
      assert(await preview(id, hash));
      assert.equal(await preview(id, "other"), undefined);
    }
    assert.deepEqual(
      await sql(
        "select attempts from steps where key='batch-1' and creation_id=$1",
        [id],
      ),
      [{ attempts: 1 }],
    );
  });
test("메일 실패는 글에 영향을 주지 않고 다시 보내기 가능", async () => {
  const id = await paid();
  process.env.AEPISOD_MAIL = "fail";
  try {
    await runPending(id, hash);
    assert.equal((await result(id, hash)).mail, "failed");
    assert.equal((await result(id, hash)).full.length, 13);
  } finally {
    delete process.env.AEPISOD_MAIL;
  }
  await sendAgain(id, hash);
  assert(await preview(id, hash));
  await assert.rejects(sendAgain(id, hash));
});
