import "server-only";
import { assertLocal, FlowError } from "@/server/errors";
import type { Order } from "@/server/types";

export type PaymentEvent = {
  eventId: string;
  orderId: string;
  paymentId: string;
  amount: number;
  type: "paid" | "refunded";
};

export function localPayment(order: Order): PaymentEvent {
  assertLocal();
  return {
    eventId: "paid-" + order.id,
    orderId: order.id,
    paymentId: "local-" + order.id,
    amount: order.amount_krw,
    type: "paid",
  };
}

// Only a verified provider notification may become a PaymentEvent.
export async function verifyGroble(request: Request): Promise<PaymentEvent> {
  void request;
  throw new FlowError(503, "NOT_CONFIGURED", "결제 연결을 준비하고 있어요.");
}
