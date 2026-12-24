import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { quote, launch } from "../src/integrations/pricing";
import { paymentUrl, checkedPrice } from "../src/integrations/payment";
import { getDb } from "../src/server/db";
import { products } from "../src/products/registry";
import { prepare, receiveGroble } from "../src/features/orders/service";
import { offer, latest } from "../src/features/orders/repository";
import { consent } from "../src/server/editorial";
import { result } from "../src/features/results/service";

test("한국 시각 마지막 날, 마지막 초, 자정, 미정 값과 가격 불일치", () => {
  const end = Date.parse("2027-01-01T00:00:00+09:00");
  const row = { id: "offer", price_krw: 14900 };
  const last = quote(row, end - 1000);
  assert.equal(last.price_krw, 14900);
  assert.equal(last.promo?.last, true);
  assert.equal(last.promo?.percent, 50);
  assert.equal(last.promo?.through, "12월 31일");
  assert.equal(last.promo?.from, "1월 1일");
  assert.equal(quote(row, end - 86400001).promo?.last, false);
  assert.deepEqual(quote(row, end), { ...row, price_krw: 29900 });
  assert.deepEqual(quote(row, end, { next: 29900 }), row);
  assert.deepEqual(quote(row, end, { through: launch.through }), row);
  assert.equal(quote({ ...row, price_krw: 15000 }, end - 1).promo?.percent, 49);
  assert.throws(() => checkedPrice(14900, 14900, 29900));
  assert.throws(() => checkedPrice(14900, 29900, 29900));
  const ref = randomUUID();
  assert.equal(
    new URL(
      paymentUrl("https://groble.im/payment/example", ref),
    ).searchParams.get("ref"),
    ref,
  );
  for (const bad of ["한글", "@", "a".repeat(129)])
    assert.throws(() => paymentUrl("https://groble.im/payment/a", bad));
});

test("서명·주문 검증 뒤 완료/취소/부분 및 전액 환불만 전송, 중복·실패·타임아웃 격리", async (t) => {
  process.env.AEPISOD_E2E = "1";
  process.env.AEPISOD_TEST_NOW = "2026-12-24T12:00:00+09:00";
  const db = await getDb();
  t.after(() => db.close());
  const secret = randomUUID();
  process.env.GROBLE_WEBHOOK_SECRET = secret;
  const received: string[] = [];
  let mode = "ok";
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    received.push(raw);
    if (mode === "slow") return;
    res.writeHead(mode === "error" ? 500 : 204).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  assert(address && typeof address !== "string");
  process.env.DISCORD_PAYMENT_WEBHOOK_URL =
    "http://127.0.0.1:" + address.port + "/fake";
  const p = products[0],
    price = (await offer(db, p.id))!;
  async function fixture() {
    const { id } = await prepare("hash", {
      offerId: price.id,
      product: p.id,
      amount: price.price_krw,
      source: { utm_source: "naver", utm_content: "구름콩" },
      landing: "main",
      email: "me@example.com",
      version: consent.version,
      agreements: [true, true, true, true],
      answers: { ...p.sample, name: "구름콩" },
      requestKey: randomUUID(),
    });
    const order = (await latest(db, id))!;
    return { id, order, merchant: "test_merchant_" + randomUUID() };
  }
  let f = await fixture();
  const jobs: (() => Promise<void>)[] = [];
  const run = async () => {
    for (const job of jobs.splice(0)) await job();
  };
  const purchasedAt = new Date().toISOString();
  function event(
    type = "payment.completed",
    more: Record<string, unknown> = {},
  ) {
    return {
      id: "evt_" + randomUUID(),
      version: "2026-04-30",
      occurredAt: purchasedAt,
      type,
      data: {
        object: {
          merchantUid: f.merchant,
          ...(type === "payment.completed"
            ? { sellerReference: f.order.id }
            : {}),
          buyer: {
            type: "GUEST",
            phoneNumber: "01012345678",
            displayName: "홍길동",
            email: "me@example.com",
          },
          content: {
            id: p.grobleId,
            paymentType: "ONE_TIME",
            inputMode: "PAYMENT_WINDOW",
            title: "@everyone",
          },
          pricing: { currency: "KRW", finalAmount: 14900 },
          payment: { purchasedAt },
          paymentMethod: { card: "secret-card" },
          ...more,
        },
      },
    };
  }
  async function post(payload: unknown, option = "") {
    const raw = JSON.stringify(payload, null, 2),
      timestamp = String(
        Math.floor(Date.now() / 1000) - (option === "late" ? 301 : 0),
      );
    const signature = createHmac("sha256", secret)
      .update(timestamp + "." + raw)
      .digest("hex");
    const request = new Request("http://localhost/api/webhooks/groble", {
      method: "POST",
      headers: {
        "X-Groble-Timestamp": timestamp,
        "X-Groble-Signature":
          option === "previous" ? "0".repeat(64) : signature,
        "X-Groble-Idempotency-Key": randomUUID(),
        ...(option === "previous"
          ? { "X-Groble-Signature-Previous": signature }
          : {}),
      },
      body: raw + (option === "bad" ? " " : ""),
    });
    return (
      await receiveGroble(
        request,
        (job) => jobs.push(job),
        async () => {},
      )
    ).status;
  }
  // The provider can confirm a previously opened window after the promotion ends.
  const paid = event();
  process.env.AEPISOD_TEST_NOW = "2027-01-01T00:00:00+09:00";
  await assert.rejects(fixture(), { code: "PRICE" });
  assert.equal(await post(paid, "bad"), 401);
  assert.equal(await post(paid, "late"), 401);
  assert.equal(
    await post(
      event(undefined, { content: { id: "other", paymentType: "ONE_TIME" } }),
    ),
    400,
  );
  assert.equal(
    await post(
      event(undefined, { pricing: { currency: "KRW", finalAmount: 1 } }),
    ),
    409,
  );
  assert.equal(
    await post(event(undefined, { sellerReference: randomUUID() })),
    404,
  );
  assert.equal(jobs.length, 0);
  assert.equal(received.length, 0);
  assert.equal(await post(paid, "previous"), 204);
  assert.equal(await post(paid), 204);
  assert.equal(await post(event()), 204);
  assert((await result(f.id, "hash")).paid);
  assert.equal(received.length, 0);
  await run();
  assert.equal(received.length, 1);
  assert.match(received[0], /오늘 1건 · 14,900원/);
  const cancel = event("payment.cancel_requested", {
    cancelRequest: { requestedAt: purchasedAt, detailReason: "개인 사유" },
  });
  for (const e of [cancel, cancel]) assert.equal(await post(e), 204);
  const partial = event("payment.refunded", {
    refund: {
      amount: 1000,
      partialRefund: true,
      refundedAt: purchasedAt,
      currency: "KRW",
      reason: "개인 사유",
    },
  });
  for (const e of [partial, partial, { ...partial, id: randomUUID() }])
    assert.equal(await post(e), 204);
  await run();
  assert.equal(received.length, 3);
  assert.match(received[1], /취소 요청/);
  assert.match(received[2], /1,000원 · 일부 환불/);
  assert.equal((await latest(db, f.id))?.refunded_krw, 1000);
  assert((await result(f.id, "hash")).paid);
  process.env.AEPISOD_TEST_NOW = "2026-12-24T12:00:00+09:00";
  const original = f;
  const logs: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) =>
    logs.push(String(args)),
  );
  for (mode of ["error", "slow", "unset"]) {
    if (mode === "unset") delete process.env.DISCORD_PAYMENT_WEBHOOK_URL;
    f = await fixture();
    assert.equal(await post(event()), 204);
    assert((await result(f.id, "hash")).paid);
    await run();
  }
  assert.equal(received.length, 5);
  assert.equal(logs.length, 2);
  assert.match(received[3], /오늘 2건 · 28,800원/);
  f = original;
  assert.equal(
    await post(
      event("payment.refunded", {
        refund: {
          amount: 13900,
          partialRefund: true,
          refundedAt: new Date(Date.now() + 5000).toISOString(),
          currency: "KRW",
        },
      }),
    ),
    204,
  );
  await run();
  assert((await result(f.id, "hash")).refunded);
  for (const body of received)
    assert.deepEqual(JSON.parse(body).allowed_mentions, { parse: [] });
  assert.doesNotMatch(
    [...received, ...logs].join(" "),
    /구름콩|개인 사유|01012345678|홍길동|me@example|@everyone|secret-card|test_merchant|http|[a-f0-9]{8}-/,
  );
  const payload = await db.query("select payload from payment_events");
  assert.doesNotMatch(
    JSON.stringify(payload.rows),
    /개인 사유|01012345678|홍길동|me@example|@everyone|secret-card/,
  );
});
