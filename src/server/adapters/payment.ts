import type { PGlite } from "@electric-sql/pglite";
import { assertLocal, FlowError } from "../errors";
import type { Order } from "../types";
export type PaymentEvent = {
  eventId: string;
  orderId: string;
  paymentId: string;
  amount: number;
  type: "paid" | "refunded";
};
export interface PaymentAdapter {
  handle(event: PaymentEvent): Promise<{ duplicate: boolean }>;
}

export class LocalPaymentAdapter implements PaymentAdapter {
  constructor(private db: PGlite) {}
  async handle(event: PaymentEvent) {
    assertLocal();
    return this.db.transaction(async (tx) => {
      const existing = await tx.query(
        "select 1 from payment_events where idempotency_key=$1",
        [event.eventId],
      );
      if (existing.rows.length) return { duplicate: true };
      const order = (
        await tx.query<Order>("select * from orders where id=$1 for update", [
          event.orderId,
        ])
      ).rows[0];
      if (!order)
        throw new FlowError(404, "NOT_FOUND", "주문을 찾을 수 없어요.");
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
      if (
        order.groble_payment_id &&
        order.groble_payment_id !== event.paymentId
      )
        throw new FlowError(
          409,
          "PAYMENT_MISMATCH",
          "결제 정보가 일치하지 않아요.",
        );
      await tx.query(
        "insert into payment_events(idempotency_key,type,payload,handled_at) values ($1,$2,$3,now())",
        [event.eventId, event.type, JSON.stringify(event)],
      );
      if (event.type === "paid")
        await tx.query(
          "update orders set status='paid',groble_payment_id=$2,paid_at=coalesce(paid_at,now()) where id=$1",
          [event.orderId, event.paymentId],
        );
      else {
        await tx.query(
          "update orders set status='refunded',refunded_at=coalesce(refunded_at,now()) where id=$1",
          [event.orderId],
        );
        await tx.query("update creations set share_id=null where id=$1", [
          order.creation_id,
        ]);
      }
      return { duplicate: false };
    });
  }
}
// Replace this closed adapter only after provider signature verification is implemented.
export class UnconfiguredPaymentAdapter implements PaymentAdapter {
  async handle(): Promise<{ duplicate: boolean }> {
    throw new FlowError(503, "NOT_CONFIGURED", "결제 연결을 준비하고 있어요.");
  }
}
