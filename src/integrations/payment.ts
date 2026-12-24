import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { assertLocal, FlowError, invalid } from "@/server/errors";
import type { Order } from "@/server/types";
import { products } from "@/products/registry";

export type PaymentEvent = {
  eventId: string;
  uid: string;
  paymentId: string;
  amount: number;
  productId: string;
} & (
  | { type: "paid"; orderId: string; at: string }
  | { type: "cancel"; at: string }
  | { type: "refunded"; refund: number; at: string; partial: boolean }
);

// A sales page can drop our reference. The phone only travels in memory, beside
// the event, so it can never be stored with the payment.
export type UnlinkedPayment = {
  eventId: string;
  uid: string;
  paymentId: string;
  amount: number;
  productId: string;
  type: "unlinked";
  at: string;
};
function buyerPhone(value?: string) {
  const digits = (value ?? "").replace(/\D/g, "").replace(/^820?/, "0");
  return /^010\d{8}$/.test(digits) ? digits : undefined;
}

function channel(slug: string) {
  const prefix = "GROBLE_" + slug.toUpperCase();
  return {
    link: process.env[prefix + "_URL"],
    price: Number(process.env[prefix + "_PRICE_KRW"]),
  };
}
const reference = /^[A-Za-z0-9_.:=~-]{1,128}$/;
export function paymentUrl(base: string, ref: string) {
  const url = new URL(base);
  if (
    !["https://groble.im", "https://www.groble.im"].includes(url.origin) ||
    url.username ||
    url.password ||
    url.hash ||
    !reference.test(ref)
  )
    throw invalid();
  url.searchParams.set("ref", ref);
  return url.href;
}
export function checkedPrice(shown: number, server: number, provider: number) {
  if (
    shown !== server ||
    server !== provider ||
    !Number.isSafeInteger(server) ||
    server <= 0
  )
    throw new FlowError(
      409,
      "PRICE",
      "가격이 바뀌었어요. 새로고침 후 다시 확인해 주세요.",
    );
}
// Fail closed until the guardian check has been approved and integrated.
export const guardianReady = false;
export const paymentReady =
  !!process.env.GROBLE_WEBHOOK_SECRET &&
  products.every((p) => {
    const { link, price } = channel(p.slug);
    try {
      return !!link && price > 0 && !!paymentUrl(link, "check");
    } catch {
      return false;
    }
  });
export function verifyGuardian() {
  assertLocal();
  return "local-simulation";
}
export function windowFor(
  slug: string,
  ref: string,
  shown: number,
  amount: number,
) {
  if (process.env.NODE_ENV !== "production") {
    assertLocal();
    checkedPrice(shown, amount, amount);
    return null;
  }
  const { link, price } = channel(slug);
  if (!paymentReady || !guardianReady || !link) throw invalid();
  checkedPrice(shown, amount, price);
  return paymentUrl(link, ref);
}
export function localPayment(order: Order): PaymentEvent {
  assertLocal();
  return {
    type: "paid",
    at: new Date().toISOString(),
    eventId: "paid-" + order.id,
    uid: "local-" + order.id,
    orderId: order.id,
    paymentId: "local-" + order.id,
    amount: order.amount_krw,
    productId: order.groble_product_id,
  };
}

const id = z.string().min(1).max(160);
const money = z.int().positive();
const envelope = z.object({
  id,
  type: z.enum([
    "payment.completed",
    "payment.cancel_requested",
    "payment.refunded",
  ]),
  data: z.object({
    object: z.object({
      merchantUid: id,
      sellerReference: z.string().regex(reference).optional(),
      buyer: z
        .object({ phoneNumber: z.string().max(40).optional() })
        .optional()
        .catch(undefined),
      content: z.object({ id, paymentType: z.literal("ONE_TIME") }),
      pricing: z.object({ currency: z.literal("KRW"), finalAmount: money }),
      payment: z.object({ purchasedAt: z.iso.datetime({ offset: true }) }),
      cancelRequest: z
        .object({ requestedAt: z.iso.datetime({ offset: true }) })
        .optional(),
      refund: z
        .object({
          amount: money,
          currency: z.literal("KRW"),
          partialRefund: z.boolean(),
          refundedAt: z.iso.datetime({ offset: true }),
        })
        .optional(),
    }),
  }),
});
export async function verifyGroble(
  request: Request,
): Promise<{ event: PaymentEvent | UnlinkedPayment; phone?: string }> {
  const key = process.env.GROBLE_WEBHOOK_SECRET;
  if (!key)
    throw new FlowError(503, "NOT_CONFIGURED", "결제 연결을 준비하고 있어요.");
  const get = (s: string) => request.headers.get("X-Groble-" + s) ?? "";
  const timestamp = get("Timestamp"),
    eventId = get("Idempotency-Key");
  const denied = new FlowError(401, "SIGNATURE", "알림을 확인할 수 없어요.");
  if (
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300 ||
    !get("Signature")
  )
    throw denied;
  const raw = Buffer.from(await request.arrayBuffer());
  const digest = createHmac("sha256", key)
    .update(timestamp + ".")
    .update(raw)
    .digest();
  if (
    ![get("Signature"), get("Signature-Previous")].some(
      (sig) =>
        /^[\da-f]{64}$/i.test(sig) &&
        timingSafeEqual(digest, Buffer.from(sig, "hex")),
    )
  )
    throw denied;
  if (!id.safeParse(eventId).success) throw invalid();
  let json: unknown;
  try {
    json = JSON.parse(raw.toString("utf8"));
  } catch {
    throw invalid();
  }
  const parsed = envelope.safeParse(json);
  if (!parsed.success) throw invalid();
  const {
    id: uid,
    type,
    data: { object: o },
  } = parsed.data;
  // Extract a strict allowlist. Never persist customer or payment method fields.
  const event = {
    uid,
    eventId,
    paymentId: o.merchantUid,
    amount: o.pricing.finalAmount,
    productId: o.content.id,
  };
  if (type === "payment.completed") {
    const at = o.payment.purchasedAt;
    if (!o.sellerReference)
      return {
        event: { ...event, type: "unlinked", at },
        phone: buyerPhone(o.buyer?.phoneNumber),
      };
    if (z.uuid().safeParse(o.sellerReference).success)
      return {
        event: { ...event, type: "paid", orderId: o.sellerReference, at },
      };
  }
  if (type === "payment.cancel_requested" && o.cancelRequest)
    return {
      event: { ...event, type: "cancel", at: o.cancelRequest.requestedAt },
    };
  if (type === "payment.refunded" && o.refund)
    return {
      event: {
        ...event,
        type: "refunded",
        refund: o.refund.amount,
        at: o.refund.refundedAt,
        partial: o.refund.partialRefund,
      },
    };
  throw invalid();
}
