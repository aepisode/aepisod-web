import { PriceClock } from "@/blocks/price";
import { Visit } from "@/app/visit";
import { productsOpen } from "@/server/release";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { available } from "@/features/orders/service";
import { campaign, suffix } from "@/products/source";
import { Notice, won, tint } from "@/blocks/common";
import { Character } from "@/blocks/character";

export default async function Products({
  searchParams,
}: PageProps<"/product">) {
  if (!productsOpen) notFound();
  const query = suffix(campaign(await searchParams));
  const list = await available();
  if (!list.length) return <Notice title="지금은 판매를 쉬고 있어요" />;
  if (list.length === 1) redirect("/product/" + list[0].product.slug + query);
  return (
    <main className="page">
      <Visit path="/product" />
      <PriceClock price={list[0].price} />
      <h1 className="font-title text-display">우리 아이 이야기</h1>
      <ul className="mt-8 divide-y divide-line">
        {list.map(({ product: p, price }) => (
          <li key={p.id}>
            <Link
              className="flex items-center gap-4 py-6"
              style={tint(p.compose(p.sample).portrait.tint)}
              href={"/product/" + p.slug + query}
            >
              <div className="shrink-0">
                <Character name={p.sample.character} compact />
              </div>
              <div>
                <h2 className="text-heading">{p.name}</h2>
                <p className="mt-2 text-label text-ink-sub">
                  무료로 시작 · 전체 {won(price.price_krw)}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
