import type { Answers } from "@/products/types";
export type Creation = {
  id: string;
  product_id: string;
  product_version: string;
  landing: string;
  source: Record<string, string>;
  answers: Answers;
  last_question: string | null;
  share_id: string | null;
  sample: boolean;
  verification: string;
};
export type Offer = {
  id: string;
  price_krw: number;
  promo?: {
    percent: number;
    through: string;
    from: string;
    next: number;
    last: boolean;
    refreshIn: number;
  };
};
export type Order = {
  id: string;
  creation_id: string;
  amount_krw: number;
  status: "pending" | "paid" | "refunded";
  groble_product_id: string;
  refunded_krw: number;
  groble_payment_id: string | null;
};
