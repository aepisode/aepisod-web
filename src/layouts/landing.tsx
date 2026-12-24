import { StartButton } from "@/blocks/start-button";
import { Visit } from "@/app/visit";
import { sale } from "@/app/sale";
import { tint } from "@/blocks/common";
import { Character } from "@/blocks/character";
import { character } from "@/products/story";
import type { Search } from "@/products/source";
import { shared } from "@/products/browser";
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
  const portrait = character(p.sample.character);
  return (
    <main className="page sales" style={tint(portrait.tint)}>
      <Visit path={home} />
      <h1 className="whitespace-pre-line font-title text-display">
        {copy.title}
      </h1>
      <p className="mt-3 text-reading text-pretty">{copy.description}</p>
      <div className="preview mt-6 overflow-hidden rounded-card">
        <Character name={portrait.id} second={p.sample.parentCharacter} />
      </div>
      {price ? (
        <div className="start mt-6">
          <StartButton begin={begin} label={p.sales.startCta} />
        </div>
      ) : (
        <section className="mt-6">
          <h2 className="text-heading">지금은 판매를 쉬고 있어요</h2>이미 사신
          이야기는 계속 볼 수 있어요
        </section>
      )}
      <section className="mt-12">
        <h2 className="title">{p.sales.benefitTitle}</h2>
        <dl className="mt-4 divide-y divide-line">
          {p.sales.benefits.map(({ title, description }) => (
            <div key={title} className="py-4 last:pb-0">
              <dt className="text-heading">{title}</dt>
              <dd className="mt-2 text-pretty text-ink-sub">{description}</dd>
            </div>
          ))}
        </dl>
      </section>
      <h2 className="title mt-12">자주 묻는 질문</h2>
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
          <p>{shared.priceNote}</p>
          <StartButton begin={begin} label={p.sales.startCta} />
        </div>
      )}
      <p className="mt-6 text-caption text-ink-sub">{shared.notice}</p>
      <LegalLinks />
    </main>
  );
}
