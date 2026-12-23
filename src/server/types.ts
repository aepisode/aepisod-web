export type Answers = Record<string, string>;
export type Creation = {
  id: string;
  product_id: string;
  product_version: string;
  landing: string;
  source: Record<string, string>;
  answers: Answers;
  last_question: string | null;
  owner_key_hash: string;
  share_id: string | null;
  first_viewed_at: string | null;
  purged_at: string | null;
  delete_after: string;
};
export type Offer = { id: string; price_krw: number };
export type Order = {
  id: string;
  creation_id: string;
  amount_krw: number;
  status: "pending" | "paid" | "refunded";
  groble_payment_id: string | null;
};
