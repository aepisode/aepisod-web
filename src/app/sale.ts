import { productsOpen } from "@/server/release";
import { notFound, permanentRedirect } from "next/navigation";
import { bySlug } from "@/products/registry";
import { campaign, suffix, type Search } from "@/products/source";
import { saleInfo } from "@/features/orders/service";

export async function sale(
  slug: string,
  landing: string,
  params: Search,
  start = false,
) {
  if (!productsOpen) notFound();
  const p = bySlug(slug);
  if (!p || !Object.hasOwn(p.landings, landing)) notFound();
  const info = await saleInfo(p.id);
  if (!info) notFound();
  const base = "/product/" + p.slug;
  const home = base + (landing === "main" ? "" : "/" + landing);
  const source = campaign(params);
  const begin =
    base +
    "/start" +
    suffix({ ...source, ...(landing === "main" ? {} : { from: landing }) });
  if (p.slug !== slug) permanentRedirect(start ? begin : home + suffix(source));
  return {
    p,
    price: info.price,
    copy: p.landings[landing],
    base,
    home,
    begin,
    source,
  };
}
