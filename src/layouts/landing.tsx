import { StartButton } from "@/blocks/start-button";
import { Visit } from "@/app/visit";
import Link from "next/link";
import { sale } from "@/app/sale";
import { Card, tint, won } from "@/blocks/common";
import type { Search } from "@/products/source";

export async function Landing({
  slug,
  landing,
  query,
}: {
  slug: string;
  landing: string;
  query: Search;
}) {
  const { p, price, copy, begin, home } = await sale(slug, landing, query);
  return (
    <main className="page" style={tint(p.tint)}>
      <Visit path={home} />
      <header className="mb-6 flex items-center justify-between">
        <span className="text-heading">{p.name}</span>
        <Link className="minor" href="/product">
          전체 상품
        </Link>
      </header>
      <h1 className="whitespace-pre-line font-title text-display">
        {copy.title}
      </h1>
      <p className="mt-3 text-ink-sub">{copy.description}</p>
      {price && (
        <p className="mt-3 text-label text-ink-sub tabular-nums">
          질문 {p.questions.length}개 · 첫 글 무료 · 전체 {won(price.price_krw)}
        </p>
      )}
      <div className="preview mt-6">
        <Card
          portrait={{ name: p.name, tint: p.tint, character: p.character }}
          label="결과 미리보기"
          {...p.sample}
        />
      </div>
      {price ? (
        <div className="mt-8 text-center">
          <StartButton begin={begin} />
        </div>
      ) : (
        <p className="mt-8 text-heading">지금은 판매를 쉬고 있어요.</p>
      )}
      <h2 className="mt-12 text-heading">전체 글에서 만나요</h2>
      <ul className="mt-3 divide-y divide-line">
        {p.paidTitles.map((t) => (
          <li className="py-4" key={t}>
            {t}
          </li>
        ))}
      </ul>
    </main>
  );
}
