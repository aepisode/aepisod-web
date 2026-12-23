import "server-only";
import { transaction, type Session } from "@/server/db";
import { assertLocal, FlowError, invalid } from "@/server/errors";
import { owned, sendLinks } from "@/features/access/service";
import {
  localPayment,
  verifyGroble,
  type PaymentEvent,
} from "@/integrations/payment";
import { products } from "@/products/registry";
import * as orders from "./repository";

export function available() {
  return transaction(async (tx) => {
    const list = [];
    for (const product of products) {
      const price = await orders.offer(tx, product.id);
      if (price) list.push({ product, price });
    }
    return list;
  });
}

export function saleInfo(productId: string) {
  return transaction(async (tx) => {
    if (!(await orders.published(tx, productId))) return;
    return { price: await orders.offer(tx, productId) };
  });
}

export async function requireOffer(tx: Session, productId: string) {
  const price = await orders.offer(tx, productId);
  if (!price) throw new FlowError(409, "CLOSED", "지금은 판매를 쉬고 있어요.");
  return price;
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
  const status = await orderStatus(tx, id);
  const price =
    process.env.NODE_ENV !== "production" &&
    !outdated &&
    (!status || status === "pending")
      ? await orders.offer(tx, productId)
      : undefined;
  return { status, price };
}

export async function checkout(
  tx: Session,
  id: string,
  hash: string,
  offerId: string,
  email: string,
) {
  const { c, p } = await owned(tx, id, hash);
  const price = await requireOffer(tx, p.id);
  const existing = await orders.latest(tx, id);
  if (
    c.product_version !== p.version ||
    existing?.status === "refunded" ||
    c.last_question ||
    price.id !== offerId ||
    !(await orders.freeReady(tx, id))
  )
    throw invalid();
  if (existing) {
    if (existing.offer_id !== offerId) throw invalid();
    return existing;
  }
  return orders.insertOrder(tx, c, price, email);
}

export async function applyPayment(tx: Session, event: PaymentEvent) {
  // The event reservation rolls back with any failed validation or write.
  if (!(await orders.recordEvent(tx, event))) return { duplicate: true };
  const order = await orders.lockOrder(tx, event.orderId);
  if (!order) throw new FlowError(404, "NOT_FOUND", "주문을 찾을 수 없어요.");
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
  if (event.type === "paid") await orders.markPaid(tx, event);
  else await orders.markRefunded(tx, order);
  return { duplicate: false };
}

export async function pay(
  id: string,
  hash: string,
  offerId: string,
  email: string,
) {
  assertLocal();
  const recipient = await transaction(async (tx) => {
    const order = await checkout(tx, id, hash, offerId, email);
    const { duplicate } = await applyPayment(tx, localPayment(order));
    if (!duplicate) return order.email;
  });
  if (recipient) await sendLinks(recipient, id);
}

export async function receiveGroble(request: Request) {
  const event = await verifyGroble(request);
  return transaction((tx) => applyPayment(tx, event));
}
