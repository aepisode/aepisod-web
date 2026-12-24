import { productsOpen } from "@/server/release";
import { consent } from "@/server/editorial";
import { notFound } from "next/navigation";
import { owner, preview } from "@/features/access/service";
import { result } from "@/features/results/service";
import { FlowError } from "@/server/errors";
import { tint } from "@/blocks/common";
import { Character } from "@/blocks/character";
import {
  Payment,
  Waiting,
  Sharing,
  ClearDraft,
  MailError,
} from "@/blocks/actions";
import { Closed, Failed, Refunded, Unavailable } from "@/blocks/status";
import { Reading, ChapterBody, Chapters } from "@/layouts/reading";
import { getProduct } from "@/products/registry";
import { LegalLinks } from "@/blocks/legal-links";

export default async function Result({ params }: PageProps<"/result/[id]">) {
  if (!productsOpen) notFound();
  const { id } = await params;
  const hash = await owner(id);
  if (!hash) return <Unavailable />;
  const data = await result(id, hash).catch((e) => {
    if (e instanceof FlowError) return e;
    throw e;
  });
  if (data instanceof FlowError)
    return <Unavailable expired={data.status === 410} />;
  const {
    free,
    full,
    paid,
    failed,
    refunded,
    price,
    slug,
    landing,
    outdated,
    sample,
    mail,
  } = data;
  const sampleProduct = getProduct(slug)!;
  const paidPortrait = sample
    ? sampleProduct.compose(sampleProduct.sample).portrait
    : free.portrait;
  const mailLink = await preview(id, hash);
  const generating =
    paid &&
    !failed &&
    !outdated &&
    (!full.length || !mail || mail === "sending");
  return (
    <main className="page" style={tint(free.portrait.tint)}>
      {(paid || refunded) && <ClearDraft slug={slug} landing={landing} />}
      {generating ? (
        <>
          <Character name={free.portrait.character} compact />
          <Waiting id={id} name={free.portrait.name} initial={data.retrying} />
        </>
      ) : (
        <>
          {refunded ? (
            <Refunded />
          ) : failed ? (
            <Failed />
          ) : full.length ? (
            <header id="contents">
              <h1 className="title">{free.portrait.name} 이야기</h1>
              {sample && (
                <p className="mt-3 text-label">
                  유료 부분은 {paidPortrait.name}의 견본이에요. 고른 답은 무료
                  이야기에만 반영돼요.
                </p>
              )}
              <details className="my-5 border-y border-line">
                <summary className="py-4 text-heading">
                  차례 · 전체 {full.length}장
                </summary>
                <nav aria-label="차례">
                  <a href="#free" className="minor">
                    무료 이야기
                  </a>
                  {full.map((c) => (
                    <a
                      className="flex min-h-11 items-center gap-4 py-2"
                      href={"#chapter-" + c.n}
                      key={c.id}
                    >
                      <span className="text-label text-ink-sub tabular-nums">
                        {String(c.n).padStart(2, "0")}
                      </span>
                      {c.title}
                    </a>
                  ))}
                </nav>
              </details>
            </header>
          ) : outdated ? (
            <a href={"/product/" + slug}>
              상품 내용이 바뀌었어요. 새로 시작하기
            </a>
          ) : price ? (
            <Payment id={id} price={price} slug={slug} landing={landing} />
          ) : (
            <Closed />
          )}
          <section id="free" className="mt-6">
            <Reading story={free} />
            <p className="mt-6 text-caption text-ink-sub">{free.basis}</p>
          </section>
          {!paid && !refunded && <Chapters items={free.chapters} />}
          {!!full.length && (
            <>
              <article style={tint(paidPortrait.tint)}>
                {sample && (
                  <h2 className="title mt-12">
                    유료 이야기 견본 · {paidPortrait.name}
                  </h2>
                )}
                {full.map((c) => (
                  <ChapterBody
                    key={c.id}
                    chapter={c}
                    portrait={paidPortrait}
                    notice={(sample ? "견본 · " : "") + consent.image}
                  />
                ))}
                <p className="mt-6 text-caption text-ink-sub">
                  {consent.notice}
                </p>
              </article>
              <Sharing id={id} initial={data.shareId} />
              {mail === "failed" && <MailError id={id} />}
              {mailLink && (
                <a className="minor mt-4" href={mailLink}>
                  로컬 메일에서 다시 열기
                </a>
              )}
              <LegalLinks />
            </>
          )}
        </>
      )}
    </main>
  );
}
