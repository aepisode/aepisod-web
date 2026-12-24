import "server-only";
import { transaction, type Session } from "@/server/db";
import { assertLocal, FlowError, invalid } from "@/server/errors";
import { owned, sendLinks } from "@/features/access/service";
import {
  localPayment,
  verifyGuardian,
  windowFor,
  verifyGroble,
  type PaymentEvent,
  type UnlinkedPayment,
} from "@/integrations/payment";
import { products, getProduct } from "@/products/registry";
import { validAnswers } from "@/products/story";
import { book, grobleIds } from "@/products/storybook/product";
import { campaign } from "@/products/source";
import type { Answers, Source } from "@/products/types";
import { consent } from "@/server/editorial";
import { quote } from "@/integrations/pricing";
import {
  discord,
  message,
  previewDiscord,
  rejectedMessage,
  unlinkedMessage,
} from "@/integrations/discord";

import * as orders from "./repository";

export function available() {
  return transaction(async (tx) => {
    const list = [];
    for (const product of products) {
      const price = await orders.offer(tx, product.id);
      if (price) list.push({ product, price: quote(price) });
    }
    return list;
  });
}

export function saleInfo(productId: string) {
  return transaction(async (tx) => {
    if (!(await orders.published(tx, productId))) return;
    const price = await orders.offer(tx, productId);
    return { price: price && quote(price) };
  });
}

export async function requireOffer(tx: Session, productId: string) {
  const price = await orders.offer(tx, productId);
  if (!price) throw new FlowError(409, "CLOSED", "지금은 판매를 쉬고 있어요.");
  return quote(price);
}

export async function orderStatus(tx: Session, id: string) {
  return (await orders.latest(tx, id))?.status;
}

export async function resultOrder(
  tx: Session,
  id: string,
  productId: string,
  outdated: boolean,
) {
  const order = await orders.latest(tx, id);
  const price =
    order?.status === "pending" && !outdated
      ? await orders.offer(tx, productId)
      : undefined;
  return {
    status: order?.status,
    price: price && { id: order!.offer_id, price_krw: order!.amount_krw },
    mail: order?.mail_status,
    failed: !!order?.refund_due,
  };
}
function source(data: Source) {
  const p = getProduct(data.product);
  if (!p || !Object.hasOwn(p.landings, data.landing)) throw invalid();
  const clean = campaign(data.source);
  if (Object.keys(clean).length !== Object.keys(data.source).length)
    throw invalid();
  return p;
}
export async function track(data: Source, stage: string) {
  source(data);
  await transaction((tx) => orders.count(tx, data, stage));
}
export type Prepare = Source & {
  offerId: string;
  amount: number;
  requestKey: string;
  email: string;
  version: string;
  agreements: boolean[];
  answers: Answers;
};
export async function prepare(hash: string, data: Prepare) {
  const p = source(data);
  if (
    !hash ||
    !validAnswers(p, data.answers) ||
    data.version !== consent.version ||
    consent.items.length !== 4 ||
    data.agreements.length !== 4 ||
    !data.agreements.every((v) => v === true)
  )
    throw invalid();
  const free = p.compose(data.answers);
  return transaction(async (tx) => {
    const price = await requireOffer(tx, p.id);
    if (price.id !== data.offerId) throw invalid();
    const c = await orders.insertCreation(tx, p, data, hash, free);
    if (!c || c.product_version !== p.version) throw invalid();
    const order =
      (await orders.latest(tx, c.id)) ??
      (await orders.insertOrder(tx, c, price, data.email, p.grobleId));
    if (
      order.email !== data.email ||
      order.amount_krw !== price.price_krw ||
      order.offer_id !== price.id ||
      order.status !== "pending"
    )
      throw invalid();
    const url = windowFor(p.slug, order.id, data.amount, price.price_krw);
    return { id: c.id, url };
  });
}
export async function returnToOrder(id: string, hash: string, slug: string) {
  return transaction(async (tx) => {
    const { p } = await owned(tx, id, hash);
    if (p.slug !== slug) throw invalid();
    return (await orders.latest(tx, id))?.status;
  });
}
export async function markFailure(tx: Session, id: string) {
  await orders.markFailure(tx, id);
}
export async function notify(id: string, hash: string, retry = false) {
  const claim = await transaction(async (tx) => {
    await owned(tx, id, hash);
    return orders.claimMail(tx, id, retry);
  });
  if (!claim) return;
  const sent = await sendLinks(claim.email, id, true).then(
    () => true,
    () => false,
  );
  await transaction((tx) => orders.recordMail(tx, id, sent));
}
export async function manualSale(tx: Session, product: string) {
  const offer = await orders.manualOffer(tx, product);
  if (
    offer &&
    (await orders.manualCount(tx, product, false)) < offer.manual_limit
  )
    return offer;
}
export async function manualOrder(
  tx: Session,
  product: string,
  id: string,
  email: string,
  season: { id: string; name: string; closes: string | null },
  source: Record<string, string>,
  grobleId: string,
) {
  const price = await manualSale(tx, product);
  if (!price) throw invalid();
  return orders.insertOrder(
    tx,
    { id, product_id: product, landing: season.id, source },
    price,
    email,
    grobleId,
    season,
  );
}
export async function manualPayment(
  tx: Session,
  id: string,
  amount: number,
  now: number,
) {
  assertLocal();
  const order = await orders.latest(tx, id);
  if (!order || order.amount_krw !== amount) throw invalid();
  const event = { ...localPayment(order), at: new Date(now).toISOString() };
  const result = await applyPayment(tx, event);
  if (result.work || result.duplicate) throw invalid();
  return event;
}
export async function previewPaymentAlert(event: PaymentEvent) {
  assertLocal();
  const summary = await transaction((tx) =>
    orders.receipt(tx, event.paymentId),
  );
  previewDiscord(message(event, summary));
}
export function countManual(
  tx: Session,
  product: string,
  stage: string,
  landing: string,
  source: Record<string, string>,
) {
  return orders.count(tx, { product, landing, source }, stage);
}
export async function applyPayment(tx: Session, event: PaymentEvent) {
  // The event reservation rolls back with any failed validation or write.
  if (!(await orders.recordEvent(tx, event))) return { duplicate: true };
  const order = await orders.lockOrder(tx, event);
  if (!order) throw new FlowError(404, "NOT_FOUND", "주문을 찾을 수 없어요.");
  // An application saved before the switch can be paid on either checkout.
  if (
    order.groble_product_id !== event.productId &&
    !(order.product_id === book.id && grobleIds.includes(event.productId))
  )
    throw invalid();
  if (order.amount_krw !== event.amount)
    throw new FlowError(
      409,
      "AMOUNT_MISMATCH",
      "주문 금액과 결제 금액이 달라요.",
    );
  if (event.type === "paid" && order.status === "refunded")
    throw new FlowError(409, "REFUNDED", "이미 환불한 주문이에요.");
  if (event.type === "refunded" && order.status === "pending")
    throw new FlowError(409, "NOT_PAID", "결제한 주문만 환불할 수 있어요.");
  if (order.groble_payment_id && order.groble_payment_id !== event.paymentId)
    throw new FlowError(
      409,
      "PAYMENT_MISMATCH",
      "결제 정보가 일치하지 않아요.",
    );
  if (event.type === "paid") {
    if (
      order.expired ||
      (order.sale_ends_at &&
        Date.parse(event.at) >= order.sale_ends_at.getTime()) ||
      order.status !== "pending" ||
      !(order.manual_limit !== null
        ? await orders.materialsReady(tx, order.creation_id)
        : await orders.freeReady(tx, order.creation_id))
    )
      throw invalid();
    if (order.manual_limit !== null) {
      if (
        (!order.sample && !order.checkout_at) ||
        (process.env.NODE_ENV === "production" && order.sample)
      )
        throw invalid();
      if (
        (await orders.manualCount(tx, order.product_id, true)) >=
        order.manual_limit
      )
        throw new FlowError(409, "FULL", "이번 동화 접수가 끝났어요.");
      await orders.markPaid(tx, order, event.paymentId, null, event.at);
      await orders.retainFiles(tx, order.creation_id);
      await countManual(
        tx,
        order.product_id,
        "paid",
        order.landing,
        order.source,
      );
      return { duplicate: false };
    }
    await orders.markPaid(
      tx,
      order,
      event.paymentId,
      verifyGuardian(),
      event.at,
    );
    return {
      duplicate: false,
      work: { id: order.creation_id, hash: order.owner_key_hash },
    };
  }
  if (event.type === "cancel") return { duplicate: false };
  const total = order.refunded_krw + event.refund;
  if (
    event.refund <= 0 ||
    total > order.amount_krw ||
    (!event.partial && total !== order.amount_krw)
  )
    throw invalid();
  await orders.refund(tx, order, total);
  return { duplicate: false };
}
export async function pay(
  id: string,
  hash: string,
  offerId: string,
  amount: number,
) {
  assertLocal();
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    const existing = await orders.latest(tx, id);
    if (
      !existing ||
      !c.sample ||
      p.version !== c.product_version ||
      existing.offer_id !== offerId ||
      existing.amount_krw !== amount
    )
      throw invalid();
    await requireOffer(tx, p.id);
    return applyPayment(tx, localPayment(existing));
  });
}

// Without our reference, link only a single waiting application whose guardian
// phone equals the phone Groble verified. Otherwise keep the payment for review.
async function linkPayment(payment: UnlinkedPayment, phone?: string) {
  const event = await transaction(async (tx) => {
    if (await orders.knownPayment(tx, payment.paymentId)) return "duplicate";
    const orderId = phone && (await orders.checkoutByPhone(tx, phone, payment));
    return orderId ? { ...payment, type: "paid" as const, orderId } : undefined;
  });
  if (event === "duplicate") return { duplicate: true };
  if (event)
    try {
      const { duplicate } = await transaction((tx) => applyPayment(tx, event));
      return { duplicate, event };
    } catch (e) {
      if (!(e instanceof FlowError)) throw e;
    }
  return {
    duplicate: !(await transaction((tx) => orders.recordEvent(tx, payment))),
  };
}

type Schedule = (job: () => Promise<void>) => void;
export async function receiveGroble(
  request: Request,
  schedule: Schedule,
  start: (id: string, hash: string) => Promise<void>,
) {
  let rejected: number | undefined;
  try {
    const { event: received, phone } = await verifyGroble(request);
    if (
      process.env.NODE_ENV === "production" &&
      !grobleIds.includes(received.productId)
    )
      throw invalid();
    if (received.type === "paid" && grobleIds.includes(received.productId))
      rejected = received.amount;
    let event: PaymentEvent, duplicate: boolean;
    let work: { id: string; hash: string } | undefined;
    if (received.type === "unlinked") {
      const linked = await linkPayment(received, phone);
      if (!linked.event) {
        if (!linked.duplicate)
          schedule(() => discord(unlinkedMessage(received.amount)));
        return new Response(null, { status: 204 });
      }
      event = linked.event;
      duplicate = linked.duplicate;
    } else {
      event = received;
      ({ duplicate, work } = await transaction((tx) =>
        applyPayment(tx, received),
      ));
    }
    if (!duplicate) {
      // Both tasks start after commit. Notification failure cannot roll back a purchase.
      schedule(async () => {
        try {
          const receipt = await transaction((tx) =>
            orders.receipt(tx, event.paymentId),
          );
          await discord(message(event, receipt));
        } catch {
          console.error("결제 알림 집계에 실패했습니다.");
        }
      });
      if (work) schedule(() => start(work.id, work.hash).catch(() => {}));
    }
    return new Response(null, { status: 204 });
  } catch (e) {
    // Groble does not retry these, so a second payment or an expired
    // application must reach the operator.
    if (rejected && e instanceof FlowError && e.status < 500) {
      const amount = rejected;
      schedule(() => discord(rejectedMessage(amount)));
    }
    return new Response(null, {
      status: e instanceof FlowError ? e.status : 500,
    });
  }
}

export async function reserveOrder(tx: Session, id: string, product: string) {
  const price = await manualSale(tx, product);
  if (!price || !(await orders.reserve(tx, id, product, price.manual_limit)))
    throw new FlowError(409, "FULL", "이번 동화 접수가 끝났어요.");
}
