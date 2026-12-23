import "server-only";
import type { Session } from "@/server/db";
import type { Creation, Offer, Order } from "@/server/types";
import type { PaymentEvent } from "@/integrations/payment";

export async function offer(
  tx: Session,
  id: string,
): Promise<Offer | undefined> {
  return (
    await tx.query<Offer>(
      "select id,price_krw from open_offers($1) order by created_at desc,id limit 1",
      [id],
    )
  ).rows[0];
}

export async function published(tx: Session, id: string) {
  return (
    (
      await tx.query("select 1 from products where id=$1 and status<>'draft'", [
        id,
      ])
    ).rows.length > 0
  );
}

type Checkout = Order & { offer_id: string; email: string };
export async function latest(
  tx: Session,
  id: string,
): Promise<Checkout | undefined> {
  return (
    await tx.query<Checkout>(
      "select * from orders where creation_id=$1 order by created_at desc limit 1",
      [id],
    )
  ).rows[0];
}

export async function freeReady(tx: Session, id: string) {
  return (
    (
      await tx.query(
        "select 1 from steps where creation_id=$1 and access='free' and status='done'",
        [id],
      )
    ).rows.length > 0
  );
}

export async function insertOrder(
  tx: Session,
  c: Creation,
  price: Offer,
  email: string,
) {
  return (
    await tx.query<Checkout>(
      `insert into orders(creation_id,product_id,offer_id,landing,source,amount_krw,email)
     values($1,$2,$3,$4,$5,$6,$7) returning *`,
      [
        c.id,
        c.product_id,
        price.id,
        c.landing,
        c.source,
        price.price_krw,
        email,
      ],
    )
  ).rows[0];
}

export async function lockOrder(tx: Session, id: string) {
  return (
    await tx.query<Order>("select * from orders where id=$1 for update", [id])
  ).rows[0];
}

export async function recordEvent(tx: Session, event: PaymentEvent) {
  return (
    (
      await tx.query(
        `insert into payment_events(idempotency_key,type,payload,handled_at)
     values ($1,$2,$3,now()) on conflict do nothing returning idempotency_key`,
        [event.eventId, event.type, JSON.stringify(event)],
      )
    ).rows.length > 0
  );
}

export async function markPaid(tx: Session, event: PaymentEvent) {
  await tx.query(
    "update orders set status='paid',groble_payment_id=$2,paid_at=coalesce(paid_at,now()) where id=$1",
    [event.orderId, event.paymentId],
  );
}

export async function markRefunded(tx: Session, order: Order) {
  await tx.query(
    "update orders set status='refunded',refunded_at=coalesce(refunded_at,now()) where id=$1",
    [order.id],
  );
  await tx.query("update creations set share_id=null where id=$1", [
    order.creation_id,
  ]);
}
