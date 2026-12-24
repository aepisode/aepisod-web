import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { cleanLocal, getDb, transaction } from "../src/server/db";
import {
  book,
  withChild,
  seasons,
  ideaError,
} from "../src/products/storybook/product";
import { photoPath, readPhoto } from "../src/integrations/photos";
import { localPayment } from "../src/integrations/payment";
import { latest } from "../src/features/orders/repository";
import { applyPayment } from "../src/features/orders/service";
import * as service from "../src/features/storybook/service";
import { photos } from "../src/features/storybook/repository";

test("동의 전 저장 금지, 정보만 접수, 사진 권한·삭제·금액·정원·하루 합계", async (t) => {
  assert.equal(withChild("봄"), "봄이와");
  assert.equal(withChild("지우"), "지우와");
  process.env.AEPISOD_E2E = "1";
  const season = "newyear";
  process.env.AEPISOD_TEST_NOW = "2026-12-24T12:00:00+09:00";
  delete process.env.AEPISOD_STORYBOOK_DEMO;
  assert.equal(await service.storyHome("", season), undefined);
  process.env.AEPISOD_STORYBOOK_DEMO = "1";
  delete process.env.AEPISOD_STORYBOOK_SEASONS;
  assert.equal(service.seasonRoute(), undefined);
  process.env.AEPISOD_STORYBOOK_SEASONS = "christmas,newyear";
  assert.equal(service.seasonRoute(), "christmas");
  assert.equal(service.seasonRoute("newyear"), "newyear");
  assert.equal(service.seasonRoute("unknown"), undefined);
  process.env.AEPISOD_STORYBOOK_SEASONS = "newyear";
  assert.equal(service.seasonRoute("christmas"), undefined);
  assert.equal(service.seasonRoute(), "newyear");
  process.env.AEPISOD_STORYBOOK_SEASONS = "christmas,newyear";
  process.env.STORYBOOK_ADMIN_TOKEN = randomUUID();
  const admin = service.login(process.env.STORYBOOK_ADMIN_TOKEN);
  const db = await getDb();
  t.after(async () => {
    await db.query("update creations set delete_after=now()");
    await cleanLocal(db);
    await db.close();
  });
  const bytes = await sharp("public/storybook/newyear/cover1.webp")
    .resize(80)
    .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "1/1 2/1 3/1" } })
    .jpeg()
    .toBuffer();
  assert((await sharp(bytes).metadata()).exif);
  const photo = new File([new Uint8Array(bytes)], "private.jpg", {
    type: "image/jpeg",
  });
  const hash = randomUUID();
  const entry = () => ({
    name: "지우",
    season: "newyear" as const,
    family: ["엄마"],
    phone: "010-0000-0000",
    idea: "",
    familyPermission: true,
    story: 1,
    age: 5,
    email: "family@example.com",
    memory: "같이 가자!",
    version: book.consent,
    labels: ["엄마와 지우"],
    terms: true,
    guardian: true,
    collection: true,
    overseas: false,
    requestKey: randomUUID(),
  });
  for (const key of ["terms", "familyPermission", "collection", "guardian"])
    await assert.rejects(
      service.upload(hash, { ...entry(), [key]: false }, [photo]),
    );
  for (const idea of [
    "",
    "피 카.츄랑 놀기",
    "죽여요",
    "성인물",
    "a".repeat(101),
    "뽀로로",
    "spider-man",
    "타요랑 산책",
  ]) {
    assert(ideaError(idea));
    await assert.rejects(
      service.upload(hash, { ...entry(), story: 3, idea }, [photo]),
    );
  }
  assert(!ideaError("산타 썰매를 타요"));
  for (const id of ["christmas", "newyear"] as const)
    for (const idea of seasons[id].ideas) assert(!ideaError(idea));
  await assert.rejects(
    service.upload(hash, { ...entry(), phone: "010" }, [photo]),
  );
  for (const n of [0, 6])
    await assert.rejects(
      service.upload(
        hash,
        { ...entry(), labels: Array(n).fill("지우") },
        Array(n).fill(photo),
      ),
    );
  await assert.rejects(
    service.upload(hash, { ...entry(), labels: [" "] }, [photo]),
  );
  await assert.rejects(
    service.upload(hash, entry(), [
      new File(["abc"], "bad.jpg", { type: "image/jpeg" }),
    ]),
  );
  for (const table of ["creations", "files", "orders"])
    assert.equal((await db.query("select * from " + table)).rows.length, 0);
  await service.record(season, "start");
  await service.record(season, "selected");
  const data = { ...entry(), labels: Array(5).fill("지우") };
  const files = Array(5).fill(photo);
  const draft = await service.upload(hash, data, files);
  assert.equal(draft.photos, 5);
  assert.equal(draft.id, (await service.upload(hash, data, files)).id);
  const paths = await photos(db, draft.id);
  assert.equal(paths.length, 5);
  assert.equal(
    (await sharp(await readPhoto(paths[0].path)).metadata()).exif,
    undefined,
  );
  assert((await service.storyHome("other", season))?.draft === undefined);
  await assert.rejects(service.erase("other", draft.id, season));
  await assert.rejects(service.checkout("other", draft.id, 4900, season));
  await service.erase(hash, draft.id, season);
  for (const { path } of paths) assert(!existsSync(photoPath(path)));
  assert.equal((await latest(db, draft.id))?.email, null);
  const expired = await service.upload(hash, entry(), [photo]);
  const old = (await photos(db, expired.id))[0].path;
  assert(existsSync(photoPath(old)));
  assert(expired.expires - Date.now() <= 3600000);
  await db.query(
    "update creations set delete_after=now()-interval '1 second' where id=$1",
    [expired.id],
  );
  await cleanLocal(db);
  assert(!existsSync(photoPath(old)));
  assert.deepEqual((await db.query("select answers from creations")).rows, [
    { answers: {} },
    { answers: {} },
  ]);
  await assert.rejects(service.checkout(hash, expired.id, 4900, season));
  process.env.AEPISOD_MOCK_SMS = "fail";
  const failed = await service.upload(
    hash,
    { ...entry(), story: 3, idea: seasons.newyear.ideas[0] },
    [photo],
  );
  const { id } = failed;
  assert.equal(failed.smsSent, false);
  await assert.rejects(service.checkout(hash, id, 4900, season));
  await assert.rejects(service.startCheckout(hash, id, season));
  await assert.rejects(
    transaction(async (tx) =>
      applyPayment(tx, localPayment((await latest(tx, id))!)),
    ),
  );
  process.env.AEPISOD_MOCK_SMS = "auto";
  assert((await service.retrySms(hash, id, season)).smsSent);
  assert((await service.retrySms(hash, id, season)).smsSent);
  const attempts = (
    await db.query<{ consent_sms: { result: string; at: string }[] }>(
      "select consent_sms from creations where id=$1",
      [id],
    )
  ).rows[0].consent_sms;
  assert.deepEqual(
    attempts.map((a) => a.result),
    ["failed", "sent"],
  );
  assert(attempts.every((a) => Date.parse(a.at) > 0));
  await service.startCheckout(hash, id, season);
  await service.sawPreview(hash, id, season);
  await service.sawPreview(hash, id, season);
  assert.equal((await db.query("select * from steps")).rows.length, 0);
  const order = (await latest(db, id))!;
  assert.equal(order.groble_product_id, "pcum39");
  await assert.rejects(
    transaction((tx) =>
      applyPayment(tx, { ...localPayment(order), amount: 4901 }),
    ),
    { code: "AMOUNT_MISMATCH" },
  );
  assert.equal((await latest(db, id))?.status, "pending");
  const { path } = (await photos(db, id))[0];
  await assert.rejects(service.photoLink(admin, id, path));
  await service.checkout(hash, id, 4900, season);
  await service.checkout(hash, id, 4900, season);
  await assert.rejects(service.erase(hash, id, season));
  await assert.rejects(service.recordDelivery("", id));
  const queue = await service.adminQueue(admin);
  assert(queue?.authenticated && queue.orders[0].verified_at);
  assert.equal(queue.orders[0].answers?.idea, seasons.newyear.ideas[0]);
  assert(queue.alert?.includes(seasons.newyear.name));
  const ticket = (await service.photoLink(admin, id, path)).split("=")[1];
  assert.equal(ticket.split(".").length, 4);
  await assert.rejects(service.downloadPhoto("", ticket));
  await assert.rejects(
    service.downloadPhoto(
      service.login(process.env.STORYBOOK_ADMIN_TOKEN),
      ticket,
    ),
  );
  await assert.rejects(service.downloadPhoto(admin, ticket + "a"));
  assert.deepEqual(
    await service.downloadPhoto(admin, ticket),
    await readPhoto(path),
  );
  const now = Date.now;
  try {
    Date.now = () => now() + 61_000;
    await assert.rejects(service.downloadPhoto(admin, ticket));
  } finally {
    Date.now = now;
  }
  await service.recordDelivery(admin, id);
  await assert.rejects(service.recordDelivery(admin, id));
  assert.equal(
    (
      await db.query(
        "select 1 from files f join orders o using(creation_id) where f.delete_after between o.delivered_at+interval '7 days'-interval '2 minutes' and o.delivered_at+interval '7 days'",
      )
    ).rows.length,
    1,
  );
  await db.query("update files set delete_after=now()");
  await cleanLocal(db);
  assert(!existsSync(photoPath(path)));
  await assert.rejects(service.downloadPhoto(admin, ticket));
  const metrics = await db.query<{ stage: string; total: number }>(
    "select stage,total::int from funnel where source='{}' and product_id='storybook'",
  );
  assert.deepEqual(
    Object.fromEntries(metrics.rows.map((r) => [r.stage, r.total])),
    {
      start: 1,
      selected: 1,
      uploaded: 3,
      preview: 1,
      checkout: 1,
      paid: 1,
      deleted: 1,
    },
  );
  delete process.env.AEPISOD_MOCK_SMS;
  const xmas = await service.upload(hash, { ...entry(), season: "christmas" }, [
    photo,
  ]);
  assert.equal(
    (await service.storyHome(hash, "christmas"))?.draft?.id,
    xmas.id,
  );
  assert.equal((await service.storyHome(hash, "newyear"))?.draft, undefined);
  await assert.rejects(service.checkout(hash, xmas.id, 4900, "newyear"));
  await assert.rejects(service.erase(hash, xmas.id, "newyear"));
  process.env.AEPISOD_TEST_NOW = "2026-12-25T19:59:59+09:00";
  await service.startCheckout(hash, xmas.id, "christmas");
  process.env.AEPISOD_TEST_NOW = seasons.christmas.closes;
  assert.equal(service.seasonRoute("christmas"), "newyear");
  assert.equal(service.seasonRoute(), "newyear");
  await assert.rejects(service.startCheckout(hash, xmas.id, "christmas"));
  await assert.rejects(service.checkout(hash, xmas.id, 4900, "christmas"));
  await assert.rejects(
    transaction(async (tx) =>
      applyPayment(tx, {
        ...localPayment((await latest(tx, xmas.id))!),
        at: seasons.christmas.closes,
      }),
    ),
  );
  process.env.AEPISOD_TEST_NOW = "2026-12-25T20:00:01+09:00";
  assert.equal(service.seasonRoute("christmas"), "newyear");
  await service.erase(hash, xmas.id, "christmas");
  process.env.AEPISOD_TEST_NOW = "2026-12-24T12:00:00+09:00";
  const extra = await service.upload(hash, entry(), [photo]);
  for (let i = 1; i < 10; i++) {
    const id = i % 2 ? "christmas" : "newyear";
    const item = await service.upload(hash, { ...entry(), season: id }, [
      photo,
    ]);
    await service.checkout(hash, item.id, 4900, id);
  }
  assert.equal((await service.storyHome("", season))?.open, false);
  assert.equal((await service.storyHome("", "christmas"))?.open, false);
  await assert.rejects(service.checkout(hash, extra.id, 4900, season));
  await assert.rejects(
    transaction((tx) =>
      latest(tx, extra.id).then((o) => applyPayment(tx, localPayment(o!))),
    ),
    { code: "FULL" },
  );
});
