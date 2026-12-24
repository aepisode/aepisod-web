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
  type Draft,
  type Submission,
} from "@/products/storybook/product";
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
const answers = z.strictObject({
  story: z
    .int()
    .min(0)
    .max(book.choices.length - 1),
  name: z
    .string()
    .trim()
    .regex(/^[가-힣]{1,8}$/),
  age: z.int().min(1).max(13),
  family: z
    .string()
    .trim()
    .max(40)
    .regex(/^[가-힣][가-힣 ,·]*[가-힣]$|^[가-힣]$/),
  memory: z
    .string()
    .max(200)
    .refine((s) => !!s.trim() && !s.includes("\0")),
  email: z.email().max(254).toLowerCase(),
});
export const submission = answers.extend({
  requestKey: z.uuid(),
  version: z.literal(book.consent),
  guardian: z.literal(true),
  collection: z.literal(true),
  overseas: z.literal(true),
  labels: z.array(z.string().trim().min(1).max(80)).min(1).max(5),
});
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
  new FlowError(409, "CLOSED", "지금은 새해 동화 접수를 쉬고 있어요.");
async function available(tx: Session) {
  const price = await manualSale(tx, book.id);
  return (
    price?.price_krw === book.price && price.groble_product_id === book.grobleId
  );
}
const count = (tx: Session, stage: string) => countManual(tx, book.id, stage);

function state(
  row: NonNullable<Awaited<ReturnType<typeof store.current>>>,
): Draft {
  const { id, answers, delete_after, status, photos, amount_krw } = row;
  if (status === "refunded") throw missing();
  return {
    id,
    name: answers.name,
    story: answers.story,
    photos,
    amount: amount_krw,
    expires: delete_after.getTime(),
    paid: status === "paid",
  };
}

export async function storyHome(hash: string) {
  if (!demoEnabled()) return;
  return transaction(async (tx) => {
    const row = hash ? await store.current(tx, hash) : null;
    if (row && !(await intact(tx, row.id, row.photos))) row.photos = 0;
    return { open: await available(tx), draft: row ? state(row) : undefined };
  });
}
export async function record(stage: "start" | "selected") {
  requireDemo();
  await transaction(async (tx) => {
    if (!(await available(tx))) throw closed();
    await count(tx, stage);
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
  const photos: Buffer[] = [];
  for (const file of files) photos.push(await normalizePhoto(file));
  const paths: string[] = [];
  try {
    return await transaction(async (tx) => {
      if (!(await available(tx))) throw closed();
      const previous = await store.current(tx, hash, undefined, requestKey);
      if (previous) return state(previous);
      const row = await store.create(tx, hash, requestKey, details);
      if (!row) throw invalid();
      for (const [i, photo] of photos.entries()) {
        const path = randomUUID();
        paths.push(path);
        await savePhoto(path, photo);
        await store.attach(tx, row.id, path, labels[i]);
      }
      await manualOrder(tx, book.id, row.id, details.email);
      const saved = await owned(tx, row.id, hash);
      if (saved.photos !== files.length) throw invalid();
      await count(tx, "uploaded");
      return state(saved);
    });
  } catch (error) {
    await Promise.allSettled(paths.map(removePhoto));
    throw error;
  }
}
async function owned(tx: Session, id: string, hash: string) {
  const row = hash && (await store.current(tx, hash, uuid(id)));
  if (!row || row.status === "refunded")
    throw new FlowError(
      410,
      "GONE",
      "신청을 찾지 못했어요. 새로고침해 주세요.",
    );
  return row;
}
export async function sawPreview(hash: string, id: string) {
  requireDemo();
  await transaction(async (tx) => {
    const row = await owned(tx, id, hash);
    if (row.viewed || row.status !== "pending" || !row.photos) return;
    await store.viewed(tx, id);
    await count(tx, "preview");
  });
}
export async function erase(hash: string, id: string) {
  requireDemo();
  await transaction(async (tx) => {
    const row = await owned(tx, id, hash);
    if (row.status === "paid") throw invalid();
    for (const photo of await store.photos(tx, id))
      await removePhoto(photo.path);
    await store.purge(tx, id);
    await count(tx, "deleted");
  });
}
async function intact(tx: Session, id: string, expected: number) {
  const photos = await store.photos(tx, id);
  if (!expected || photos.length !== expected) return false;
  for (const photo of photos) if (!(await hasPhoto(photo.path))) return false;
  return true;
}
export async function checkout(hash: string, id: string, amount: number) {
  requireDemo();
  const { draft, event } = await transaction(async (tx) => {
    const row = await owned(tx, id, hash);
    if (row.status === "paid") return { draft: state(row) };
    if (!row.photos || amount !== book.price) throw invalid();
    if (!(await available(tx))) throw closed();
    if (!(await intact(tx, id, row.photos)))
      throw new FlowError(
        409,
        "MISSING_PHOTO",
        "사진이 없어 결제할 수 없어요. 지금 지우고 다시 신청해 주세요.",
      );
    await count(tx, "checkout");
    const event = await manualPayment(tx, id, amount);
    return { draft: state(await owned(tx, id, hash)), event };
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
      const photos = row.verified_at ? await store.photos(tx, row.id) : [];
      orders.push({ ...row, photos });
    }
    return { authenticated: true as const, orders, alert: previewDiscord() };
  });
}
export async function manage(
  session: string,
  id: string,
  operation: "verify" | "deliver",
) {
  admin(session);
  await transaction(async (tx) => {
    const row = await store.paid(tx, uuid(id));
    if (!row) throw missing();
    if (operation === "verify") return store.verify(tx, id);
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
