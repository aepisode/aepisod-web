import "server-only";
import { transaction } from "@/server/db";
import { invalid, uuid } from "@/server/errors";
import { getProduct } from "@/products/registry";
import { owned } from "@/features/access/service";
import { orderStatus } from "@/features/orders/service";
import { paidReady, setShare, publicCard } from "./repository";

export function toggleShare(id: string, hash: string, enable: boolean) {
  return transaction(async (tx) => {
    await owned(tx, id, hash);
    if (
      enable &&
      ((await orderStatus(tx, id)) !== "paid" || !(await paidReady(tx, id)))
    )
      throw invalid();
    return setShare(tx, id, enable);
  });
}

export async function shared(shareId: string) {
  const row = await transaction((tx) => publicCard(tx, uuid(shareId)));
  const p = row && getProduct(row.product_id);
  if (!p) return;
  return {
    portrait: { name: p.name, tint: p.tint, character: p.character },
    title: row.title,
    body: row.body,
  };
}
