import Link from "next/link";
import { StartButton } from "@/blocks/start-button";
import { Visit } from "@/app/visit";
import { sale } from "@/app/sale";
import { Card, tint } from "@/blocks/common";
import { Price, PriceClock } from "@/blocks/price";
import { Chapters, ChapterBody } from "./reading";
import type { Search } from "@/products/source";
import { shared } from "@/products/browser";
import { consent } from "@/server/editorial";
import { salesChapter } from "@/features/results/service";
import { LegalLinks } from "@/blocks/legal-links";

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
  const sample = p.compose(p.sample);
  const note = p.sample.name + "는 " + shared.sampleNote;
  const preview = salesChapter(p.id);
  return (
    <main className="page sales" style={tint(sample.portrait.tint)}>
      <Visit path={home} />
      {price && <PriceClock price={price} />}
      <header className="flex items-center justify-between">
        <span className="text-heading">애피소드</span>
        <Link className="minor" href="/product">
          전체 상품
        </Link>
      </header>
      <h1 className="mt-6 whitespace-pre-line font-title text-display">
        {copy.title}
      </h1>
      <p className="mt-3 text-reading">{copy.description}</p>
      <div className="preview mt-6">
        <Card portrait={sample.portrait} title={sample.line} label={note} />
      </div>
      {price ? (
        <div className="start mt-6 space-y-4 text-center">
          <Price price={price} />
          <StartButton begin={begin} label={p.sales.startCta} />
        </div>
      ) : (
        <section className="mt-6">
          <h2 className="text-heading">지금은 판매를 쉬고 있어요</h2>이미 사신
          이야기는 계속 볼 수 있어요
        </section>
      )}
      <p className="mt-4 text-caption text-ink-sub">{consent.intro}</p>
      <section className="mt-12">
        <h2 className="title">무료 이야기 견본</h2>
        <p className="mt-4 text-reading">{sample.sections[0].paragraphs[0]}</p>
        <p className="mt-4 text-reading">{sample.sections[1].paragraphs[0]}</p>
      </section>
      <section className="mt-12">
        <h2 className="title">{p.sales.listTitle}</h2>
        <ul className="mt-4 list-disc pl-5">
          {p.sales.benefits.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <details className="mt-4">
          <summary className="minor">장 목록 보기</summary>
          <Chapters items={sample.chapters} />
        </details>
      </section>
      <section className="mt-12">
        <h2 className="title">유료 이야기 견본</h2>
        <p className="mt-2 text-label text-ink-sub">{note}</p>
        <ChapterBody chapter={preview} portrait={sample.portrait} />
      </section>
      <h2 className="title mt-12">자주 묻는 것</h2>
      <div className="mt-4 divide-y divide-line">
        {shared.faq.map(({ q, a }) => (
          <details key={q}>
            <summary className="py-4 font-semibold">{q}</summary>
            <p className="pb-5">{a}</p>
          </details>
        ))}
      </div>
      {price && (
        <div className="mt-12 space-y-4 text-center">
          <Price price={price} />
          <p>{shared.priceNote}</p>
          <StartButton begin={begin} label={p.sales.startCta} />
        </div>
      )}
      <p className="mt-6 text-caption text-ink-sub">{shared.notice}</p>
      <LegalLinks />
    </main>
  );
}
