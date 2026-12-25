import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { tint } from "@/blocks/common";
import {
  collections,
  groups,
  entries,
  articles,
  articlePath,
  modified,
  collectionDate,
  collectionPublished,
  type Section,
  type Article,
} from "./catalog";
import { publicOrigin } from "@/server/release";
import { MeasureReading } from "@/app/measure-visit";
import { Graph } from "./metadata";
import { PrintTool } from "./print-tool";
import { drawSheets } from "./sheets";
import styles from "./reading.module.css";

function Shell({
  section,
  article,
  children,
}: {
  section: Section;
  article?: Article;
  children: React.ReactNode;
}) {
  return (
    <>
      <Graph section={section} article={article} />
      {/* A parent can type the child's name into a printable, so no replay. */}
      <MeasureReading
        url={publicOrigin + (article ? articlePath(article) : "/" + section)}
        replay={!(article && section === "print")}
      />
      <header className="mx-auto flex max-w-page items-center justify-between gap-3 px-5 py-3">
        <span className="title">애피소드</span>
        <nav aria-label="자료 모음" className="flex gap-5">
          {(["print", "guide"] as const).map((s) => (
            <Link
              key={s}
              href={"/" + s}
              prefetch={false}
              aria-current={
                section === s ? (article ? "location" : "page") : undefined
              }
              className="inline-flex min-h-11 items-center text-ink-sub underline-offset-4 hover:underline aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:underline"
            >
              {collections[s].label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="page">{children}</main>
      <footer className="mx-auto flex max-w-page items-center justify-between gap-3 border-t border-line px-5 py-3 text-label text-ink-sub">
        애피소드
        <Link prefetch={false} className="minor" href="/privacy">
          개인정보 처리방침
        </Link>
      </footer>
    </>
  );
}

function day(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return (
    <time dateTime={value}>
      {y}년 {m}월 {d}일
    </time>
  );
}

function Links({
  list,
  preview = false,
}: {
  list: Article[];
  preview?: boolean;
}) {
  return (
    <ul
      className={
        preview
          ? "grid grid-cols-2 gap-x-4 gap-y-6"
          : "divide-y divide-line border-y border-line"
      }
    >
      {list.map((a) => (
        <li key={a.slug}>
          <Link
            prefetch={false}
            className={
              "group block underline-offset-4 " + (preview ? "" : "py-4")
            }
            href={articlePath(a)}
          >
            {preview && (
              <div className="mb-2 rounded-control bg-tint p-3">
                <Image
                  unoptimized
                  src={"/library/print/" + a.slug + "-1.jpg"}
                  width={1190}
                  height={1684}
                  alt=""
                  className="w-full"
                />
              </div>
            )}
            <strong className="block text-heading group-hover:underline">
              {a.h1}
            </strong>
            <span
              className={
                "block text-ink-sub " +
                (preview ? "text-label tabular-nums" : "mt-1 text-body")
              }
            >
              {preview ? drawSheets(a.slug).length + "장" : a.description}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Collection({ section }: { section: Section }) {
  const { h1, description } = collections[section];
  const print = section === "print";
  const categories = groups.filter((g) => g.section === section);
  return (
    <Shell section={section}>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-title text-display">{h1}</h1>
        <Image
          unoptimized
          alt=""
          src={print ? "/library/byeong.jpg" : "/library/eul.jpg"}
          width={80}
          height={80}
          className="size-20 shrink-0 rounded-control"
        />
      </div>
      <p className="mt-4 text-reading">{description}</p>
      <nav aria-label="주제 바로가기" className="mt-4 flex flex-wrap gap-x-4">
        {categories.map((g) => (
          <a className="minor" key={g.name} href={"#" + g.articles[0].slug}>
            {g.name}
          </a>
        ))}
      </nav>
      {categories.map((g) => (
        <section
          className="mt-12 scroll-mt-6"
          id={g.articles[0].slug}
          key={g.name}
          style={tint(g.color)}
        >
          <h2 className="title mb-4">{g.name}</h2>
          <Links list={g.articles} preview={print} />
        </section>
      ))}
      <p className="mt-8 text-label text-ink-sub">
        애피소드 · {day(collectionPublished)} 작성 ·{" "}
        {day(collectionDate(section))} 업데이트
      </p>
    </Shell>
  );
}

function Contents({ article: a }: { article: Article }) {
  const links = [
    ...Array.from(new Set(a.items?.map((q) => q.level)), (level, i) => [
      "quiz-" + i,
      level + " 문제",
    ]),
    ...(a.stories ?? []).map((s, i) => ["story-" + i, s.title]),
    ...a.sections.map((s, i) => ["part-" + i, s.h2]),
    ["faq", "자주 묻는 질문"],
  ];
  if (a.sources.length) links.push(["sources", "참고한 자료"]);
  return (
    <nav aria-label="글 목차" className="mt-8 border-y border-line py-2">
      {links.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          className="flex min-h-11 items-center py-2 text-body text-ink-sub underline underline-offset-4"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

function Extras({ article }: { article: Article }) {
  const { items, stories, slug } = article;
  if (items)
    return [...new Set(items.map((q) => q.level))].map((level, index) => {
      const questions = items.filter((q) => q.level === level);
      return (
        <section key={level} id={"quiz-" + index}>
          <h2>
            {level} {slug === "riddles" ? "수수께끼" : "넌센스 퀴즈"}{" "}
            {questions.length}개
          </h2>
          <ol>
            {questions.map(({ q, hint, a }) => (
              <li key={q}>
                {q}
                <details>
                  <summary>힌트와 답</summary>
                  <p>힌트: {hint}</p>
                  <p>
                    <strong>답: {a}</strong>
                  </p>
                </details>
              </li>
            ))}
          </ol>
        </section>
      );
    });
  return stories?.map((s, i) => (
    <section key={s.title} id={"story-" + i}>
      <h2>{s.title}</h2>
      <p className="text-label text-ink-sub">
        {s.age}, {s.minutes}분쯤
      </p>
      {s.paragraphs.map((p, k) => (
        <p key={k}>{p}</p>
      ))}
      <p>
        <strong>읽고 나서 물어봐요</strong> {s.ask}
      </p>
    </section>
  ));
}

// 원고의 본문에는 속성이 없는 문서 태그만 허용한다.
function markup(html: string, index: number) {
  if (
    html
      .replace(/<\/?(?:p|ul|ol|li|table|thead|tbody|tr|th|td|strong|h3)>/g, "")
      .includes("<")
  )
    throw new Error("허용되지 않은 본문 태그");
  return html
    .replaceAll(
      "<table>",
      '<div role="region" aria-labelledby="heading-' +
        index +
        '" tabindex="0"><table>',
    )
    .replaceAll("</table>", "</table></div>")
    .replaceAll("<th>", '<th scope="col">');
}
export function findArticle(section: Section, slug: string) {
  return entries(section).find((a) => a.slug === slug) ?? notFound();
}
export function Detail({
  section,
  article: a,
}: {
  section: Section;
  article: Article;
}) {
  const group = groups.find((g) => g.articles.includes(a))!;
  const related = a.related.map((slug) =>
    articles.find((other) => other.slug === slug)!,
  );
  return (
    <Shell section={section} article={a}>
      <article style={tint(group.color)}>
        <header>
          <p className="text-label text-ink-sub">
            <Link
              className="minor mr-3"
              href={"/" + section + "#" + group.articles[0].slug}
            >
              {collections[section].label}
            </Link>
            {group.name}
          </p>
          <h1 className="font-title text-display">{a.h1}</h1>
          <p className="mt-4 text-reading">{a.answer}</p>
          <p className="mt-3 text-caption text-ink-sub">
            애피소드 · {day(a.published)} 작성
          </p>
        </header>
        {section === "print" && <PrintTool slug={a.slug} />}
        <Contents article={a} />
        <div className={styles.reading}>
          <Extras article={a} />
          {a.sections.map(({ h2, html }, i) => (
            <section id={"part-" + i} key={h2}>
              <h2 id={"heading-" + i}>{h2}</h2>
              <div dangerouslySetInnerHTML={{ __html: markup(html, i) }} />
            </section>
          ))}
          <section id="faq">
            <h2>자주 묻는 질문</h2>
            {a.faq.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>
          {a.sources.length > 0 && (
            <section id="sources">
              <h2>참고한 자료</h2>
              <ul className="text-label text-ink-sub">
                {a.sources.map(({ name, url, checked }) => (
                  <li key={url}>
                    <a href={url} rel="noopener">
                      {name}
                    </a>{" "}
                    {day(checked)} 확인
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <p className="mt-8 text-label text-ink-sub">
          마지막 업데이트 {day(modified(a))}
        </p>
      </article>
      <aside className="mt-12">
        <h2 className="title mb-4">같이 보면 좋아요</h2>
        <Links list={related} />
      </aside>
    </Shell>
  );
}
