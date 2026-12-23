import type { Query } from "./db";
import type { Offer } from "./types";
import { products } from "@/products/registry";

export async function offer(db: Query, id: string): Promise<Offer | undefined> {
  return (
    await db.query<Offer>(
      "select id,price_krw from open_offers($1) order by created_at desc,id limit 1",
      [id],
    )
  ).rows[0];
}
export async function available(db: Query) {
  const list = [];
  for (const product of products) {
    const price = await offer(db, product.id);
    if (price) list.push({ product, price });
  }
  return list;
}
