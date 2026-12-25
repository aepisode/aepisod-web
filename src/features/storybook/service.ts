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
  grobleIds,
  attribution,
  type StoryDisplay,
  seasons,
  seasonIds,
  ideaError,
  validPhone,
  phoneDigits,
  type Season,
  type Draft,
  type Submission,
} from "@/products/storybook/product";
import { consentText, notifyConsent } from "@/integrations/consent-sms";
import { normalizePhoto } from "@/integrations/storybook";
import {
  hasPhoto,
  sealPhoto,
  openPhoto,
  readPhoto,
  removePhoto,
  savePhoto,
} from "@/integrations/photos";
import { discord, previewDiscord } from "@/integrations/discord";
import {
  previewPaymentAlert,
  countManual,
  manualOrder,
  manualPayment,
  manualSale,
  reserveOrder,
} from "@/features/orders/service";
import * as store from "./repository";

import {
  localStory,
  remoteStory,
  storyEnabled,
  checkoutProduct,
  storyHost,
  rehearsal,
  liveStory,
  sellerDetails,
  recipientNotice,
} from "@/integrations/storybook-config";
import { paymentUrl } from "@/integrations/payment";
import { headers } from "next/headers";
// 사이트 처리방침의 문의처. 동화 처리방침과 같은 값을 쓴다.
export function privacyContact() {
  const seller = sellerDetails();
  return {
    email: seller?.email ?? "hapisode1219@gmail.com",
    officer: seller?.privacyOfficer ?? "애피소드 팀 개인정보 담당",
  };
}
export async function storyContext() {
  const host = (await headers()).get("host");
  if (!storyHost(host)) return;
  const pixel = process.env.STORYBOOK_META_PIXEL_ID;
  const display: StoryDisplay = {
    recipient: recipientNotice(sellerDetails()),
    matchPhone: checkoutProduct() === "pcum39",
    automatic: process.env.STORYBOOK_AUTOMATIC === "1",
    local: localStory(),
    rehearsal: rehearsal(),
    pixel: liveStory() && pixel && /^\d{6,22}$/.test(pixel) ? pixel : undefined,
  };
  return { display, seller: sellerDetails(), enabled: storyEnabled() };
}
function requireBook() {
  if (!storyEnabled()) throw missing();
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
  if (!storyEnabled()) return;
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
  requireBook();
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
    source: z.record(z.string(), z.string()).optional(),
    terms: z.literal(true),
    guardian: z.literal(true),
    collection: z.literal(true),
    familyPermission: z.literal(true),
    overseas: z.boolean(),
    recipient: z.string().max(16000).optional(),
    labels: z.array(z.string().trim().min(1).max(80)).min(1).max(5),
  })
  .refine((data) => (data.story === 3 ? !ideaError(data.idea) : !data.idea));
export const photoList = z
  .array(
    z
      .file()
      .min(1)
      .max(700_000)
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
    price?.price_krw === book.price &&
    grobleIds.includes(price.groble_product_id) &&
    !!checkoutProduct()
  );
}
const count = (
  tx: Session,
  season: Season,
  stage: string,
  source: Record<string, string>,
) =>
  rehearsal()
    ? Promise.resolve()
    : countManual(tx, book.id, stage, season, source);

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
    phone: localStory() ? answers.phone : "",
    smsSent: row.smsSent,
    smsFailed: row.smsFailed,
    name: answers.name,
    story: answers.story,
    photos: photos === answers.photoCount ? photos : 0,
    amount: amount_krw,
    expires: delete_after.getTime(),
    paid: status === "paid",
    opened: row.opened,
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
export async function record(
  season: Season,
  stage: "visit" | "start" | "selected",
  source: Record<string, string> = {},
) {
  requireBook();
  await transaction(async (tx) => {
    if (!(await available(tx, season))) throw closed();
    // The funnel table already allows "free", the stage before any answer.
    await count(
      tx,
      season,
      stage === "visit" ? "free" : stage,
      attribution(source),
    );
  });
}
export async function upload(hash: string, input: Submission, files: File[]) {
  requireBook();
  const parsed = submission.safeParse(input);
  if (
    !hash ||
    !parsed.success ||
    parsed.data.overseas !== !!parsed.data.recipient ||
    parsed.data.recipient !== recipientNotice(sellerDetails()) ||
    !photoList.safeParse(files).success ||
    files.length !== input.labels.length
  )
    throw invalid();
  const { requestKey, labels, source: raw, ...details } = parsed.data;
  const source = attribution(raw ?? {});
  const { season } = details;
  requireOpen(season);
  const photos: Buffer[] = [];
  for (const file of files) photos.push(await normalizePhoto(file));
  const paths: string[] = [];
  try {
    let created = false;
    const result = await transaction(async (tx) => {
      if (!(await available(tx, season))) throw closed();
      const previous = await store.current(
        tx,
        hash,
        season,
        undefined,
        requestKey,
      );
      if (previous) return state(previous);
      const row = await store.create(
        tx,
        hash,
        requestKey,
        source,
        !liveStory(),
        {
          ...details,
          photoCount: photos.length,
        },
      );
      if (!row) throw invalid();
      for (const [i, photo] of photos.entries()) {
        const path = randomUUID();
        await store.attach(tx, row.id, path, labels[i]);
        if (localStory()) {
          paths.push(path);
          await savePhoto(path, photo);
        } else
          await store.saveCiphertext(tx, path, sealPhoto(row.id, path, photo));
      }
      await manualOrder(
        tx,
        book.id,
        row.id,
        details.email,
        {
          id: season,
          ...seasons[season],
        },
        source,
        checkoutProduct()!,
      );
      const saved = await owned(tx, row.id, hash, season);
      if (saved.photos !== files.length) throw invalid();
      created = true;
      await count(tx, season, "uploaded", source);
      return sendNotice(tx, saved);
    });
    if (created && liveStory() && !result.smsSent)
      await discord(
        "보호자 동의 안내 문자를 보내 주세요. " +
          seasons[season].title +
          " · https://aepisod.com/admin/storybook",
      );
    return result;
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
  await store.logSms(
    tx,
    row.id,
    notice.result,
    notice.result === "pending" ? "manual-sms" : "mock-sms",
  );
  return state({
    ...row,
    smsSent: notice.result === "sent",
    smsFailed: notice.result === "failed",
  });
}
export async function retrySms(hash: string, id: string, season: Season) {
  assertLocal();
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
    if (row.smsFailed || row.viewed || row.status !== "pending" || !row.photos)
      return;
    await store.viewed(tx, id);
    await count(tx, season, "preview", row.source);
  });
}
export async function erase(
  hash: string,
  id: string,
  season: Season,
  arrived = false,
) {
  requireBook();
  await transaction(async (tx) => {
    const row = await owned(tx, id, hash, season);
    if (row.status === "paid" || arrived) throw invalid();
    if (localStory())
      for (const photo of await store.photos(tx, id))
        await removePhoto(photo.path);
    await store.purge(tx, id);
    await count(tx, season, "deleted", row.source);
  });
}
async function intact(tx: Session, id: string, expected: number) {
  const photos = await store.photos(tx, id);
  if (!expected || photos.length !== expected) return false;
  if (!localStory()) return (await store.stored(tx, id)) === expected;
  for (const photo of photos) if (!(await hasPhoto(photo.path))) return false;
  return true;
}
async function payable(tx: Session, hash: string, id: string, season: Season) {
  const row = await owned(tx, id, hash, season);
  if (row.status === "paid") return row;
  if (row.smsFailed || row.amount_krw !== book.price) throw invalid();
  if (!(await available(tx, season))) throw closed();
  if (!(await intact(tx, id, row.answers.photoCount)))
    throw new FlowError(
      409,
      "MISSING_PHOTO",
      "사진이 없어 결제할 수 없어요. 지금 지우고 다시 신청해 주세요.",
    );
  return row;
}
// A notice can arrive after the customer. Once a payment page has opened, a new
// one needs an explicit "not paid yet", and never after Groble sent them back.
export async function startCheckout(
  hash: string,
  id: string,
  season: Season,
  { unpaid = true, arrived = false } = {},
) {
  requireOpen(season);
  return transaction(async (tx) => {
    const row = await payable(tx, hash, id, season);
    if (row.status === "paid" || arrived || (row.opened && !unpaid))
      return "waiting";
    if (row.status !== "pending") throw invalid();
    if (!rehearsal()) await reserveOrder(tx, id, book.id);
    requireOpen(season);
    await count(tx, season, "checkout", row.source);
    if (localStory()) return null;
    const url = paymentUrl(process.env.GROBLE_STORYBOOK_URL!, row.order_id);
    return rehearsal() ? "preview" : url;
  });
}
export async function checkout(
  hash: string,
  id: string,
  amount: number,
  season: Season,
) {
  requireOpen(season);
  assertLocal();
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
  requireBook();
  if (!localStory() && (!remoteStory() || process.env.STORYBOOK_PREVIEW_UNTIL))
    throw missing();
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
  if (!storyEnabled() || rehearsal() || !process.env.STORYBOOK_ADMIN_TOKEN)
    return;
  try {
    admin(session);
  } catch {
    return { authenticated: false as const };
  }
  return transaction(async (tx) => {
    const rows = await store.queue(tx, localStory());
    const orders = [];
    for (const row of rows) {
      const photos = row.answers ? await store.photos(tx, row.id) : [];
      orders.push({
        ...row,
        photos,
        message: consentText(seasons[row.season].name),
      });
    }
    return {
      authenticated: true as const,
      orders,
      totals: await store.totals(tx),
      alert: localStory() ? previewDiscord() : undefined,
    };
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
    if (localStory()) return readPhoto(path);
    const data = await store.ciphertext(tx, path);
    if (!data) throw missing();
    return openPhoto(id, path, data);
  });
}

export async function sentNotice(session: string, id: string) {
  admin(session);
  await transaction(async (tx) => {
    if (!(await store.pendingNotice(tx, uuid(id), localStory())))
      throw invalid();
    await store.logSms(tx, id, "sent", "manual-sms");
  });
}
export async function returned(hash: string, id: string) {
  if (!hash || !id || !storyEnabled()) return;
  return transaction(async (tx) => {
    const season = await store.orderSeason(tx, uuid(id), hash);
    if (!season) return;
    const row = await store.current(tx, hash, season, id);
    if (!row || row.status === "refunded") return;
    return state(row);
  });
}

export async function workerRequest(request: Request, parts: string[]) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  };
  const response = (status: number) => new Response(null, { status, headers });
  const token = process.env.STORYBOOK_WORKER_TOKEN;
  if (
    !storyHost(request.headers.get("host")) ||
    rehearsal() ||
    !token ||
    token.length < 32 ||
    token === process.env.STORYBOOK_ADMIN_TOKEN ||
    !matches(request.headers.get("authorization") ?? "", "Bearer " + token)
  )
    return response(401);
  try {
    const list = request.method === "GET" && !parts.length;
    const photo =
      request.method === "GET" && parts.length === 3 && parts[1] === "photos";
    const complete =
      request.method === "POST" &&
      parts.length === 2 &&
      parts[1] === "complete";
    if (!list && !photo && !complete) throw missing();
    if (
      complete &&
      (!request.headers.get("content-type")?.startsWith("application/json") ||
        !z
          .strictObject({ delivered: z.literal(true) })
          .safeParse(await request.json().catch(() => null)).success)
    )
      return response(400);
    const id = list ? undefined : uuid(parts[0]);
    const path = photo ? uuid(parts[2]) : undefined;
    return await transaction(async (tx) => {
      const rows = await store.productionQueue(tx, localStory(), id);
      const orders = [];
      for (const row of rows) {
        if (row.deliveredAt) {
          if (complete) return response(204);
          throw missing();
        }
        const files = await store.photos(tx, row.creationId);
        const { season, story, idea, name, age, family, memory, photoCount } =
          row.answers;
        if (
          !files.length ||
          files.length !== photoCount ||
          !(await intact(tx, row.creationId, photoCount))
        ) {
          if (list) continue;
          throw missing();
        }
        if (path) {
          if (!files.some((f) => f.path === path)) throw missing();
          const data = localStory()
            ? await readPhoto(path)
            : await store.ciphertext(tx, path);
          if (!data) throw missing();
          const bytes = localStory()
            ? data
            : openPhoto(row.creationId, path, data);
          return new Response(new Uint8Array(bytes), {
            headers: {
              ...headers,
              "Content-Type": "image/jpeg",
              "Content-Disposition": 'attachment; filename="family.jpg"',
            },
          });
        }
        if (complete) {
          await store.deliver(tx, row.creationId);
          return response(204);
        }
        orders.push({
          id: row.id,
          paidAt: row.paidAt,
          email: row.email,
          season,
          story,
          idea,
          name,
          age,
          family,
          memory,
          externalAiAllowed: false,
          photos: files.map(({ path, description }) => ({
            description,
            url: "/api/storybook/orders/" + row.id + "/photos/" + path,
          })),
        });
      }
      if (!list) throw missing();
      return Response.json({ orders }, { headers });
    });
  } catch (e) {
    return response(e instanceof FlowError ? e.status : 500);
  }
}
