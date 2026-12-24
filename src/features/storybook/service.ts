import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { transaction, type Session } from "@/server/db";
import {
  assertLocal,
  FlowError,
  invalid,
  missing,
  uuid,
} from "@/server/errors";
import {
  book,
  seasons,
  seasonIds,
  ideaError,
  validPhone,
  phoneDigits,
  type Season,
  type Draft,
  type Submission,
} from "@/products/storybook/product";
import { notifyConsent } from "@/integrations/consent-sms";
import { normalizePhoto } from "@/integrations/storybook";
import {
  hasPhoto,
  readPhoto,
  removePhoto,
  savePhoto,
} from "@/integrations/photos";
import { previewDiscord } from "@/integrations/discord";
import {
  previewPaymentAlert,
  countManual,
  manualOrder,
  manualPayment,
  manualSale,
} from "@/features/orders/service";
import * as store from "./repository";

// The production launch stays closed until operator details in the privacy
// notice and zero retention for the chosen image processor are verified.
export function demoEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.AEPISOD_DB !== "remote" &&
    process.env.AEPISOD_STORYBOOK_DEMO === "1"
  );
}
function requireDemo() {
  assertLocal();
  if (!demoEnabled()) throw missing();
}
function clock() {
  const testTime =
    process.env.AEPISOD_E2E === "1" && process.env.AEPISOD_TEST_NOW;
  return testTime ? Date.parse(testTime) : Date.now();
}
function isOpen(id: Season, now: number) {
  const enabled = process.env.AEPISOD_STORYBOOK_SEASONS?.split(",") ?? [];
  const { opens, closes } = seasons[id];
  return (
    enabled.includes(id) &&
    now >= Date.parse(opens) &&
    (!closes || now < Date.parse(closes))
  );
}
export function seasonRoute(requested?: string) {
  if (!demoEnabled()) return;
  const now = clock();
  if (requested === undefined) return seasonIds.find((id) => isOpen(id, now));
  const id = seasonIds.find((id) => id === requested);
  if (!id) return;
  if (isOpen(id, now)) return id;
  const { closes } = seasons[id];
  if (closes && now >= Date.parse(closes))
    return seasonIds.find((id) => isOpen(id, now));
}
function requireOpen(id: Season) {
  requireDemo();
  if (!isOpen(id, clock())) throw closed();
}
export const submission = z
  .strictObject({
    season: z.enum(seasonIds),
    story: z.int().min(0).max(3),
    idea: z
      .string()
      .max(100)
      .trim()
      .refine((value) => !value.includes("\0")),
    name: z
      .string()
      .trim()
      .regex(/^[가-힣]{1,10}$/),
    age: z.int().min(3).max(8),
    family: z
      .array(z.enum(book.family))
      .min(1)
      .max(book.family.length)
      .refine((values) => new Set(values).size === values.length),
    memory: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .refine((value) => !value.includes("\0")),
    email: z.email().max(254).toLowerCase(),
    phone: z.string().max(15).refine(validPhone).transform(phoneDigits),
    requestKey: z.uuid(),
    version: z.literal(book.consent),
    guardian: z.literal(true),
    collection: z.literal(true),
    familyPermission: z.literal(true),
    overseas: z.literal(true),
    labels: z.array(z.string().trim().min(1).max(80)).min(1).max(5),
  })
  .refine((data) => (data.story === 3 ? !ideaError(data.idea) : !data.idea));
export const photoList = z
  .array(
    z
      .file()
      .min(1)
      .max(1_000_000)
      .mime(["image/jpeg", "image/webp", "image/png"]),
  )
  .min(1)
  .max(5);
const closed = () =>
  new FlowError(409, "CLOSED", "지금은 동화 접수를 쉬고 있어요.");
async function available(tx: Session, season: Season) {
  requireOpen(season);
  const price = await manualSale(tx, book.id);
  return (
    price?.price_krw === book.price && price.groble_product_id === book.grobleId
  );
}
const count = (tx: Session, season: Season, stage: string) =>
  countManual(tx, book.id, stage, season);

function state(
  row: NonNullable<Awaited<ReturnType<typeof store.current>>>,
): Draft {
  const { id, answers, delete_after, status, photos, amount_krw } = row;
  if (status === "refunded") throw missing();
  return {
    id,
    season: answers.season,
    memory: answers.memory,
    email: answers.email,
    phone: answers.phone,
    smsSent: row.smsSent,
    name: answers.name,
    story: answers.story,
    photos: photos === answers.photoCount ? photos : 0,
    amount: amount_krw,
    expires: delete_after.getTime(),
    paid: status === "paid",
  };
}

export async function storyHome(hash: string, season: Season) {
  if (seasonRoute(season) !== season) return;
  const end = seasons[season].closes;
  return transaction(async (tx) => {
    const row = hash ? await store.current(tx, hash, season) : null;
    if (row && !(await intact(tx, row.id, row.photos))) row.photos = 0;
    return {
      remaining: end ? Math.max(0, Date.parse(end) - clock()) : null,
      open: await available(tx, season),
      draft: row ? state(row) : undefined,
    };
  });
}
export async function record(season: Season, stage: "start" | "selected") {
  requireDemo();
  await transaction(async (tx) => {
    if (!(await available(tx, season))) throw closed();
    await count(tx, season, stage);
  });
}
export async function upload(hash: string, input: Submission, files: File[]) {
  requireDemo();
  const parsed = submission.safeParse(input);
  if (
    !hash ||
    !parsed.success ||
    !photoList.safeParse(files).success ||
    files.length !== input.labels.length
  )
    throw invalid();
  const { requestKey, labels, ...details } = parsed.data;
  const { season } = details;
  requireOpen(season);
  const photos: Buffer[] = [];
  for (const file of files) photos.push(await normalizePhoto(file));
  const paths: string[] = [];
  try {
    return await transaction(async (tx) => {
      if (!(await available(tx, season))) throw closed();
      const previous = await store.current(
        tx,
        hash,
        season,
        undefined,
        requestKey,
      );
      if (previous) return state(previous);
      const row = await store.create(tx, hash, requestKey, {
        ...details,
        photoCount: photos.length,
      });
      if (!row) throw invalid();
      for (const [i, photo] of photos.entries()) {
        const path = randomUUID();
        paths.push(path);
        await savePhoto(path, photo);
        await store.attach(tx, row.id, path, labels[i]);
      }
      await manualOrder(tx, book.id, row.id, details.email, {
        id: season,
        ...seasons[season],
      });
      const saved = await owned(tx, row.id, hash, season);
      if (saved.photos !== files.length) throw invalid();
      await count(tx, season, "uploaded");
      return sendNotice(tx, saved);
    });
  } catch (error) {
    await Promise.allSettled(paths.map(removePhoto));
    throw error;
  }
}
async function owned(tx: Session, id: string, hash: string, season: Season) {
  const row = hash && (await store.current(tx, hash, season, uuid(id)));
  if (!row || row.status === "refunded")
    throw new FlowError(
      410,
      "GONE",
      "신청을 찾지 못했어요. 새로고침해 주세요.",
    );
  return row;
}
async function sendNotice(tx: Session, row: Awaited<ReturnType<typeof owned>>) {
  if (row.smsSent) return state(row);
  const notice = notifyConsent(
    row.answers.phone,
    seasons[row.answers.season].name,
  );
  await store.logSms(tx, row.id, notice.result);
  return state({ ...row, smsSent: notice.result === "sent" });
}
export async function retrySms(hash: string, id: string, season: Season) {
  requireOpen(season);
  return transaction(async (tx) => {
    const row = await owned(tx, id, hash, season);
    if (row.status !== "pending" || !(await available(tx, season)))
      throw closed();
    return sendNotice(tx, row);
  });
}
export async function sawPreview(hash: string, id: string, season: Season) {
  requireOpen(season);
  await transaction(async (tx) => {
    const row = await owned(tx, id, hash, season);
    if (!row.smsSent || row.viewed || row.status !== "pending" || !row.photos)
      return;
    await store.viewed(tx, id);
    await count(tx, season, "preview");
  });
}
export async function erase(hash: string, id: string, season: Season) {
  requireDemo();
  await transaction(async (tx) => {
    const row = await owned(tx, id, hash, season);
    if (row.status === "paid") throw invalid();
    for (const photo of await store.photos(tx, id))
      await removePhoto(photo.path);
    await store.purge(tx, id);
    await count(tx, season, "deleted");
  });
}
async function intact(tx: Session, id: string, expected: number) {
  const photos = await store.photos(tx, id);
  if (!expected || photos.length !== expected) return false;
  for (const photo of photos) if (!(await hasPhoto(photo.path))) return false;
  return true;
}
async function payable(tx: Session, hash: string, id: string, season: Season) {
  const row = await owned(tx, id, hash, season);
  if (row.status === "paid") return row;
  if (!row.smsSent || row.amount_krw !== book.price) throw invalid();
  if (!(await available(tx, season))) throw closed();
  if (!(await intact(tx, id, row.answers.photoCount)))
    throw new FlowError(
      409,
      "MISSING_PHOTO",
      "사진이 없어 결제할 수 없어요. 지금 지우고 다시 신청해 주세요.",
    );
  return row;
}
export async function startCheckout(hash: string, id: string, season: Season) {
  requireOpen(season);
  await transaction(async (tx) => {
    const row = await payable(tx, hash, id, season);
    if (row.status !== "pending") throw invalid();
    await count(tx, season, "checkout");
  });
}
export async function checkout(
  hash: string,
  id: string,
  amount: number,
  season: Season,
) {
  requireOpen(season);
  if (amount !== book.price) throw invalid();
  const { draft, event } = await transaction(async (tx) => {
    const row = await payable(tx, hash, id, season);
    if (row.status === "paid") return { draft: state(row) };
    const event = await manualPayment(tx, id, amount, clock());
    return { draft: state(await owned(tx, id, hash, season)), event };
  });
  if (event)
    await previewPaymentAlert(event).catch(() =>
      console.error("모의 알림을 준비하지 못했습니다."),
    );
  return draft;
}

function secret() {
  requireDemo();
  const key = process.env.STORYBOOK_ADMIN_TOKEN;
  if (!key || key.length < 32) throw missing();
  return key;
}
function matches(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
const sign = (value: string) =>
  createHmac("sha256", secret()).update(value).digest("hex");
export function login(value: string) {
  if (!matches(value, secret())) throw invalid();
  const payload = randomUUID() + "." + (Date.now() + 1800000);
  return payload + "." + sign("session:" + payload);
}
function admin(session: string) {
  const [nonce, expiry, sig, ...more] = session.split(".");
  if (
    more.length ||
    !sig ||
    !(Number(expiry) > Date.now()) ||
    !matches(sig, sign("session:" + nonce + "." + expiry))
  )
    throw missing();
}
export async function adminQueue(session: string) {
  if (!demoEnabled() || !process.env.STORYBOOK_ADMIN_TOKEN) return;
  try {
    admin(session);
  } catch {
    return { authenticated: false as const };
  }
  return transaction(async (tx) => {
    const rows = await store.queue(tx);
    const orders = [];
    for (const row of rows) {
      const photos = await store.photos(tx, row.id);
      orders.push({ ...row, photos });
    }
    return { authenticated: true as const, orders, alert: previewDiscord() };
  });
}
export async function recordDelivery(session: string, id: string) {
  admin(session);
  await transaction(async (tx) => {
    const row = await store.paid(tx, uuid(id));
    if (!row) throw missing();

    if (!row.verified_at || row.delivered_at) throw invalid();
    await store.deliver(tx, id);
  });
}
async function permitted(tx: Session, id: string, path: string) {
  const row = await store.paid(tx, uuid(id));
  if (
    !row?.verified_at ||
    !(await store.photos(tx, id)).some((photo) => photo.path === path)
  )
    throw missing();
}
export async function photoLink(session: string, id: string, path: string) {
  admin(session);
  await transaction((tx) => permitted(tx, id, path));
  const payload = [id, path, Date.now() + 60000].join(".");
  return (
    "/admin/storybook/photo?ticket=" +
    payload +
    "." +
    sign(session + ":" + payload)
  );
}
export async function downloadPhoto(session: string, ticket: string) {
  admin(session);
  const [id, path, expiry, sig, ...more] = ticket.split(".");
  if (
    more.length ||
    !sig ||
    !(Number(expiry) > Date.now()) ||
    !matches(sig, sign(session + ":" + [id, path, expiry].join(".")))
  )
    throw missing();
  return transaction(async (tx) => {
    await permitted(tx, id, path);
    return readPhoto(path);
  });
}
