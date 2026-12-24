import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import { book, attribution } from "../src/products/storybook/product";
import { cleanLocal, getDb } from "../src/server/db";
import { sealPhoto, openPhoto } from "../src/integrations/photos";
import { paymentUrl } from "../src/integrations/payment";
import { receiveGroble } from "../src/features/orders/service";
import * as service from "../src/features/storybook/service";
import { photos } from "../src/features/storybook/repository";

test("동화 광고 네 필드, 그로블 ref와 서명 알림, 수동 문자 이전 접근 차단, 소재별 집계", async (t) => {
  const ad = new URL(
    "https://aepisod.com/product/storybook/christmas?utm_source=meta&utm_medium=paid&utm_campaign=xmas_storybook_2612&utm_content=a_collage",
  );
  const source = Object.fromEntries(ad.searchParams);
  assert.deepEqual(
    attribution({ ...source, fbclid: "ignored", utm_term: "ignored" }),
    source,
  );
  assert.deepEqual(
    attribution({
      utm_source: ["a", "b"],
      utm_medium: " ",
      utm_campaign: "a@example.com",
      utm_content: "01000000000",
    }),
    {},
  );
  const secret = randomUUID();
  Object.assign(process.env, {
    AEPISOD_E2E: "1",
    AEPISOD_STORYBOOK_DEMO: "1",
    AEPISOD_STORYBOOK_SEASONS: "christmas,newyear",
    AEPISOD_TEST_NOW: "2026-12-24T23:00:00+09:00",
    STORYBOOK_ADMIN_TOKEN: randomUUID(),
    GROBLE_WEBHOOK_SECRET: secret,
    STORYBOOK_PHOTO_KEY: randomBytes(32).toString("hex"),
  });
  delete process.env.AEPISOD_MOCK_SMS;
  const admin = service.login(process.env.STORYBOOK_ADMIN_TOKEN!);
  const db = await getDb();
  t.after(async () => {
    await db.query("update creations set delete_after=now()");
    await cleanLocal(db);
    await db.close();
  });
  const bytes = await sharp("public/storybook/christmas/1.webp")
    .resize(64)
    .jpeg()
    .toBuffer();
  const photo = new File([new Uint8Array(bytes)], "test.jpg", {
    type: "image/jpeg",
  });
  const hash = randomUUID(),
    season = "christmas";
  const input = {
    season,
    story: 0,
    idea: "",
    name: "봄",
    age: 6,
    family: ["엄마"],
    memory: "함께 가자",
    phone: "01000000000",
    email: "family@example.com",
    version: book.consent,
    requestKey: randomUUID(),
    labels: ["봄"],
    guardian: true,
    collection: true,
    familyPermission: true,
    overseas: false,
    terms: true,
    source: { ...source, fbclid: "ignored" },
  } as const;
  await service.record(season, "start", source);
  const draft = await service.upload(
    hash,
    { ...input, family: [...input.family], labels: [...input.labels] },
    [photo],
  );
  const { id } = draft;
  const path = (await photos(db, id))[0].path;
  const sealed = sealPhoto(id, path, bytes);
  assert(!sealed.equals(bytes));
  assert.deepEqual(openPhoto(id, path, sealed), bytes);
  assert.throws(() => openPhoto(id, randomUUID(), sealed));
  await db.query("insert into storybook_photos values ($1,$2)", [path, sealed]);
  const pending = await service.adminQueue(admin);
  assert(
    pending?.authenticated &&
      pending.orders[0].phone === "01000000000" &&
      !pending.orders[0].answers,
  );
  assert.equal((await service.storyHome(hash, season))?.draft?.id, id);
  await service.sawPreview(hash, id, season);
  await service.startCheckout(hash, id, season);
  const read = async () =>
    (
      await db.query<{
        id: string;
        status: string;
        source: Record<string, string>;
      }>("select id,status,source from orders where creation_id=$1", [id])
    ).rows[0];
  const order = await read();
  assert.deepEqual(order.source, source);
  const key = randomUUID();
  process.env.STORYBOOK_WORKER_TOKEN = key;
  const worker = (parts: string[], token = key, delivered?: boolean) =>
    service.workerRequest(
      new Request("http://localhost/api/storybook/orders/" + parts.join("/"), {
        headers: {
          host: "localhost",
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        ...(delivered === undefined
          ? {}
          : { method: "POST", body: JSON.stringify({ delivered }) }),
      }),
      parts,
    );
  const photoParts = [order.id, "photos", path];
  const complete = [order.id, "complete"];
  assert.equal((await worker([], randomUUID())).status, 401);
  assert.equal((await worker(photoParts)).status, 404);
  assert.equal((await worker(complete, key, true)).status, 404);
  const url = new URL(paymentUrl("https://groble.im/payment/pcum39", order.id));
  assert.deepEqual([...url.searchParams.keys()], ["ref"]);
  const raw = JSON.stringify({
    id: randomUUID(),
    type: "payment.completed",
    data: {
      object: {
        merchantUid: randomUUID(),
        sellerReference: url.searchParams.get("ref"),
        content: { id: "pcum39", paymentType: "ONE_TIME" },
        pricing: { currency: "KRW", finalAmount: 4900 },
        payment: { purchasedAt: process.env.AEPISOD_TEST_NOW },
      },
    },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const headers = {
    "X-Groble-Timestamp": timestamp,
    "X-Groble-Idempotency-Key": randomUUID(),
    "X-Groble-Signature": createHmac("sha256", secret)
      .update(timestamp + "." + raw)
      .digest("hex"),
  };
  for (let i = 0; i < 2; i++)
    assert.equal(
      (
        await receiveGroble(
          new Request("https://aepisod.com/api/webhooks/groble", {
            method: "POST",
            headers,
            body: raw,
          }),
          () => {},
          async () => assert.fail(),
        )
      ).status,
      204,
    );
  assert.deepEqual(await read(), { ...order, status: "paid", source });
  assert.equal((await service.returned(hash, id))?.smsSent, false);
  await assert.rejects(service.photoLink(admin, id, path));
  await assert.rejects(service.recordDelivery(admin, id));
  await assert.rejects(service.sentNotice("", id));
  assert.equal((await worker(photoParts)).status, 404);
  assert.equal((await worker(complete, key, true)).status, 404);
  await service.sentNotice(admin, id);
  await assert.rejects(service.sentNotice(admin, id));
  assert((await service.returned(hash, id))?.smsSent);
  assert(await service.photoLink(admin, id, path));
  await service.record(season, "start", { ...source, utm_content: "b_cover" });
  await service.record(season, "start", {});
  const queue = await service.adminQueue(admin);
  assert(queue?.authenticated);
  assert.equal(queue.orders[0].orderId, order.id);
  assert.equal(queue.totals.length, 3);
  const counts = queue.totals.find(
    (row) => row.source.utm_content === "a_collage",
  )!;
  assert.deepEqual(counts.source, source);
  assert.deepEqual(counts.counts, {
    start: 1,
    uploaded: 1,
    preview: 1,
    checkout: 1,
    paid: 1,
  });
  assert.equal(
    queue.totals.find((row) => row.source.utm_content === "b_cover")?.counts
      .start,
    1,
  );
  assert(!queue.alert?.includes("010"));
  assert.equal((await worker(complete, key, false)).status, 400);
  assert.equal((await worker([randomUUID(), "photos", path])).status, 404);
  assert.equal((await worker([order.id, "photos", randomUUID()])).status, 404);
  assert.equal((await worker(photoParts)).status, 200);
  await db.query(
    "update creations set answers=answers-'guardian' where id=$1",
    [id],
  );
  assert.equal((await worker(photoParts)).status, 404);
  assert.equal((await worker(complete, key, true)).status, 404);
  await db.query(
    "update creations set answers=answers||jsonb_build_object('guardian',true) where id=$1",
    [id],
  );
  await db.query("update orders set refunded_krw=100 where id=$1", [order.id]);
  assert.equal((await worker(photoParts)).status, 404);
  assert.equal((await worker(complete, key, true)).status, 404);
});
