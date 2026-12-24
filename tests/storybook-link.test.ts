import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import sharp from "sharp";
import { book } from "../src/products/storybook/product";
import { cleanLocal, getDb } from "../src/server/db";
import { receiveGroble } from "../src/features/orders/service";
import * as service from "../src/features/storybook/service";

test("그로블이 주문 번호를 버린 결제는 인증한 번호가 같은 신청 하나에만 연결", async (t) => {
  const secret = randomUUID();
  Object.assign(process.env, {
    AEPISOD_E2E: "1",
    AEPISOD_STORYBOOK_DEMO: "1",
    AEPISOD_STORYBOOK_SEASONS: "christmas,newyear",
    AEPISOD_TEST_NOW: new Date().toISOString(),
    STORYBOOK_ADMIN_TOKEN: randomUUID(),
    GROBLE_WEBHOOK_SECRET: secret,
  });
  delete process.env.AEPISOD_MOCK_SMS;
  const db = await getDb();
  t.after(async () => {
    await db.query("update creations set delete_after=now()");
    await cleanLocal(db);
    await db.close();
  });
  const bytes = await sharp("public/storybook/newyear/dad.webp")
    .resize(64)
    .jpeg()
    .toBuffer();
  const apply = async (phone: string, open = true) => {
    const hash = randomUUID();
    const { id } = await service.upload(
      hash,
      {
        season: "newyear",
        story: 0,
        idea: "",
        name: "봄",
        age: 6,
        family: ["엄마"],
        memory: "함께 가자",
        phone,
        email: "family@example.com",
        version: book.consent,
        requestKey: randomUUID(),
        labels: ["봄"],
        guardian: true,
        collection: true,
        familyPermission: true,
        overseas: false,
        terms: true,
      },
      [new File([new Uint8Array(bytes)], "a.jpg", { type: "image/jpeg" })],
    );
    if (open) await service.startCheckout(hash, id, "newyear");
    return id;
  };
  const jobs: (() => Promise<void>)[] = [];
  const pay = async (phoneNumber?: string, merchantUid = randomUUID()) => {
    const raw = JSON.stringify({
      id: randomUUID(),
      type: "payment.completed",
      data: {
        object: {
          merchantUid,
          ...(phoneNumber ? { buyer: { type: "GUEST", phoneNumber } } : {}),
          content: { id: "pcum39", paymentType: "ONE_TIME" },
          pricing: { currency: "KRW", finalAmount: 4900 },
          payment: { purchasedAt: new Date().toISOString() },
        },
      },
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const before = jobs.length;
    const { status } = await receiveGroble(
      new Request("https://aepisod.com/api/webhooks/groble", {
        method: "POST",
        headers: {
          "X-Groble-Timestamp": timestamp,
          "X-Groble-Idempotency-Key": randomUUID(),
          "X-Groble-Signature": createHmac("sha256", secret)
            .update(timestamp + "." + raw)
            .digest("hex"),
        },
        body: raw,
      }),
      (job) => void jobs.push(job),
      async () => assert.fail(),
    );
    assert.equal(status, 204);
    return jobs.length - before;
  };
  const status = async (id: string) =>
    (
      await db.query<{ status: string }>(
        "select status from orders where creation_id=$1",
        [id],
      )
    ).rows[0].status;
  const one = await apply("01011112222");
  const other = await apply("01033334444");
  const idle = await apply("01055556666", false);
  const twins = [await apply("01077778888"), await apply("01077778888")];
  assert.equal(await pay("01099990000"), 1);
  assert.equal(await pay(), 1);
  assert.equal(await pay("01055556666"), 1);
  assert.equal(await pay("01077778888"), 1);
  for (const id of [one, other, idle, ...twins])
    assert.equal(await status(id), "pending");
  const merchant = randomUUID();
  assert.equal(await pay("+82 10-1111-2222", merchant), 1);
  assert.equal(await status(one), "paid");
  assert.equal(await status(other), "pending");
  // A redelivery with new event ids neither pays again nor raises an alert.
  assert.equal(await pay("01011112222", merchant), 0);
  const events = JSON.stringify(
    (await db.query("select type,payload from payment_events")).rows,
  );
  assert.equal(events.match(/"type":"unlinked","payload"/g)?.length, 4);
  assert.doesNotMatch(events, /010\d{8}|10-1111/);
});
