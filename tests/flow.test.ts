import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { getDb, initializeDatabase, transaction } from "../src/server/db";
import { offer } from "../src/features/orders/repository";
import {
  checkout as createOrder,
  pay,
  applyPayment,
} from "../src/features/orders/service";
import { answer, draft, edit } from "../src/features/answers/service";
import {
  prepareGeneration,
  result,
  recordView,
} from "../src/features/results/service";
import { shared, toggleShare } from "../src/features/sharing/service";
import type { TextEngine } from "../src/integrations/text";
import type { PaymentEvent } from "../src/integrations/payment";
import { products, validateRegistry } from "../src/products/registry";

let db: PGlite;
before(async () => {
  process.env.AEPISOD_E2E = "1";
  db = await getDb();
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
  answer(hash, { ...input, question, value, id });
const sql = async (s: string, args: unknown[] = []) =>
  (await db.query(s, args)).rows;
// 상품·가격 변경은 앱 역할로 허용하지 않는다.
const manage = (statement: string, args: unknown[]) =>
  db.transaction(async (tx) => {
    await tx.exec("reset role");
    await tx.query(statement, args);
    await tx.exec("set role app_server");
  });
const price = async () => (await offer(db, p.id))!.id;
async function generate(id: string, hash: string, engine?: TextEngine) {
  const { run, state } = await prepareGeneration(id, hash, true);
  return run ? run(engine) : { failed: state === "failed" };
}
const checkout = (id: string, hash: string, offerId: string, email: string) =>
  transaction((tx) => createOrder(tx, id, hash, offerId, email));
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
    await db.exec("reset role; set role app_server");
  }
});
test("답 검증, 생성 실패와 재시도, 판매 중단, 알림 검증, 공유, 환불과 삭제", async () => {
  assert.equal(await draft(hash, p, "main"), undefined);
  await assert.rejects(save("nickname", " "));
  await assert.rejects(save("moment", "아직 잘 모르겠어요"));
  assert.equal((await sql("select 1 from creations")).length, 0);
  const { id } = await save("nickname", "구름콩");
  assert.equal((await draft(hash, p, "main"))!.last_question, "birth");
  assert.equal((await save("nickname", "구름콩")).id, id);
  await assert.rejects(save("birth", "2020-04-01", id));
  await assert.rejects(save("moment", "아직 잘 모르겠어요", id));
  await assert.rejects(generate(id, hash));
  await save("birth", "庚子己卯甲戌庚午", id);
  await assert.rejects(save("moment", "임의 답", id));
  await save("moment", "아직 잘 모르겠어요", id);
  await assert.rejects(checkout(id, hash, await price(), email));
  assert.equal(
    (
      await generate(id, hash, async () => {
        throw Error();
      })
    ).failed,
    true,
  );
  assert.equal((await result(id, hash)).failed, true);
  await Promise.all([generate(id, hash), generate(id, hash)]);
  assert.deepEqual(
    await sql("select attempts,access from steps where creation_id=$1", [id]),
    [{ attempts: 2, access: "free" }],
  );
  assert.deepEqual((await result(id, hash)).full, []);
  await assert.rejects(toggleShare(id, hash, true));
  const other = await save("nickname", "새초안");
  await assert.rejects(edit(id, hash), { code: "DRAFT_EXISTS" });
  assert.equal((await result(id, hash)).free.length, 1);
  await sql("select purge_creation($1)", [other.id]);
  await edit(id, hash);
  await save("nickname", "콩이", id);
  await save("birth", "庚子己卯甲戌庚午", id);
  await save("moment", "마음을 표현할 때", id);
  await generate(id, hash);
  const offerId = await price();
  const version = p.version;
  p.version = "fixture-new";
  assert.equal((await result(id, hash)).price, undefined);
  await assert.rejects(checkout(id, hash, offerId, email));
  p.version = version;
  const change = async (status: string) =>
    manage("update products set status=$2 where id=$1", [p.id, status]);
  await change("paused");
  await assert.rejects(save("nickname", "구름"));
  await assert.rejects(checkout(id, hash, offerId, email));
  assert.equal((await result(id, hash)).price, undefined);
  await change("live");
  const buy = () => checkout(id, hash, offerId, email);
  const [a, b] = await Promise.all([buy(), buy()]);
  assert.equal(a.id, b.id);
  assert.deepEqual(await sql("select source from orders where id=$1", [a.id]), [
    { source: { utm_source: "local" } },
  ]);
  await assert.rejects(edit(id, hash));
  const handle = (event: PaymentEvent) =>
    transaction((tx) => applyPayment(tx, event));
  const event = {
    type: "paid" as const,
    orderId: a.id,
    paymentId: randomUUID(),
    eventId: randomUUID(),
    amount: a.amount_krw,
  };
  await assert.rejects(handle({ ...event, amount: 1 }), {
    code: "AMOUNT_MISMATCH",
  });
  assert.equal((await result(id, hash)).paid, false);
  await change("paused");
  assert.deepEqual(await Promise.all([handle(event), handle(event)]), [
    { duplicate: false },
    { duplicate: true },
  ]);
  assert.equal((await sql("select 1 from payment_events")).length, 1);
  await generate(id, hash, async () => [
    { type: "card", title: "private", body: "only owner", publicCard: true },
  ]);
  assert((await result(id, hash)).full.length > 0);
  await assert.rejects(result(id, "other"));
  await assert.rejects(toggleShare(id, "other", true));
  const key = (await toggleShare(id, hash, true)).share_id!;
  const card = await shared(key);
  assert.equal(card?.body, p.shareCard.body);
  assert.deepEqual(Object.keys(card!).sort(), ["body", "portrait", "title"]);
  await toggleShare(id, hash, false);
  assert.equal(await shared(key), undefined);
  const second = (await toggleShare(id, hash, true)).share_id!;
  assert.notEqual(second, key);
  await handle({ ...event, eventId: randomUUID(), type: "refunded" });
  await assert.rejects(handle({ ...event, eventId: randomUUID() }));
  assert.equal(await shared(second), undefined);
  assert.deepEqual((await result(id, hash)).full, []);
  await assert.rejects(toggleShare(id, hash, true));
  await change("live");
  await manage("update offers set closes_at=now() where id=$1", [offerId]);
  assert.equal(await offer(db, p.id), undefined);
  await sql("update creations set delete_after=now() where id=$1", [id]);
  await assert.rejects(result(id, hash), { code: "EXPIRED" });
  const report = () =>
    sql("select * from product_report where product_id=$1", [p.id]);
  const before = await report();
  await sql("select purge_creation($1)", [id]);
  await assert.rejects(generate(id, hash));
  assert.deepEqual(await report(), before);
  assert.deepEqual(
    await sql("select answers,owner_key_hash from creations where id=$1", [id]),
    [{ answers: {}, owner_key_hash: null }],
  );
});

async function completeLetter() {
  const product = products.find((item) => item.id === "sun-letter")!;
  const first = await answer(hash, {
    ...input,
    product: product.id,
    question: "nickname",
    value: "구름",
  });
  const choice = product.questions[1];
  assert(choice.type === "choice");
  await answer(hash, {
    ...input,
    product: product.id,
    question: choice.id,
    value: choice.options[0],
    id: first.id,
  });
  return { id: first.id, offerId: (await offer(db, product.id))!.id };
}

test("중단된 생성은 잠금 만료 후 이어지고 늦게 끝난 이전 작업은 덮어쓰지 않음", async () => {
  const { id } = await completeLetter();
  const first = await prepareGeneration(id, hash, false);
  assert(first.run);
  assert.equal((await prepareGeneration(id, hash, false)).run, undefined);
  await sql("update steps set locked_until=now() where creation_id=$1", [id]);
  const second = await prepareGeneration(id, hash, false);
  assert(second.run);
  await second.run();
  const before = (await result(id, hash)).free;
  assert(before.length);
  await first.run(async () => [{ type: "text", title: "old", body: "old" }]);
  assert.deepEqual((await result(id, hash)).free, before);
  assert.deepEqual(
    await sql(
      "select status,attempts,locked_until from steps where creation_id=$1",
      [id],
    ),
    [{ status: "done", attempts: 2, locked_until: null }],
  );
});

test("결제 마지막 쓰기가 실패하면 주문과 결제 알림이 함께 취소됨", async () => {
  const { id, offerId } = await completeLetter();
  await generate(id, hash);
  const count = await sql("select count(*) from payment_events");
  await db.exec(`reset role; create function fail_test_payment() returns trigger language plpgsql as $$
    begin raise exception 'test rollback'; end $$;
    create trigger fail_test_payment before update on orders
    for each row execute function fail_test_payment(); set role app_server;`);
  try {
    await assert.rejects(pay(id, hash, offerId, email), {
      message: "처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
    });
    assert.deepEqual(
      await sql("select 1 from orders where creation_id=$1", [id]),
      [],
    );
    assert.deepEqual(await sql("select count(*) from payment_events"), count);
  } finally {
    await db.exec(
      "reset role; drop trigger fail_test_payment on orders; drop function fail_test_payment(); set role app_server",
    );
  }
  await pay(id, hash, offerId, email);
  assert.equal((await result(id, hash)).paid, true);
});

test("오래 걸리는 생성 중에는 잠금을 갱신해 중복 실행을 막음", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { id } = await completeLetter();
  const work = await prepareGeneration(id, hash, false);
  assert(work.run);
  await work.run(async () => {
    await sql("update steps set locked_until=now() where creation_id=$1", [id]);
    t.mock.timers.tick(20000);
    await new Promise((resolve) => setImmediate(resolve));
    const [row] = await sql(
      "select locked_until>now() as active from steps where creation_id=$1",
      [id],
    );
    assert.deepEqual(row, { active: true });
    assert.equal((await prepareGeneration(id, hash, false)).run, undefined);
    return [{ type: "text", title: "제목", body: "글" }];
  });
  assert.equal((await result(id, hash)).free.length, 1);
});

test("무료 결과를 처음 본 기록은 완성 뒤 주인만 한 번 남김", async () => {
  const { id } = await completeLetter();
  const viewed = async () =>
    (await sql("select first_viewed_at from creations where id=$1", [id]))[0];
  await recordView(id, hash);
  await generate(id, hash);
  assert.equal((await result(id, hash)).firstView, true);
  await assert.rejects(recordView(id, "other"), { code: "NOT_FOUND" });
  assert.deepEqual(await viewed(), { first_viewed_at: null });
  await recordView(id, hash);
  const first = await viewed();
  assert.notDeepEqual(first, { first_viewed_at: null });
  assert.equal((await result(id, hash)).firstView, false);
  await recordView(id, hash);
  assert.deepEqual(await viewed(), first);
});
