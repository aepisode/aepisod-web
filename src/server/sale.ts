import { notFound, permanentRedirect } from "next/navigation";
import { bySlug } from "@/products/registry";
import { campaign, suffix, type Search } from "@/products/source";
import { getDb } from "./db";
import { offer } from "./catalog";

export async function sale(
  slug: string,
  landing: string,
  params: Search,
  start = false,
) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = bySlug(slug);
  if (!p || !Object.hasOwn(p.landings, landing)) notFound();
  const db = await getDb();
  if (
    !(
      await db.query("select 1 from products where id=$1 and status<>'draft'", [
        p.id,
      ])
    ).rows.length
  )
    notFound();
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
    price: await offer(db, p.id),
    copy: p.landings[landing],
    base,
    home,
    begin,
    source,
  };
}
