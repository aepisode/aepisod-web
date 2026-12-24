import type {
  Chapter,
  Story,
  Portrait,
  PromiseLine,
  Block,
} from "@/products/types";
import { Card } from "@/blocks/common";
import { Export } from "@/blocks/export";
import { Character } from "@/blocks/character";

export function Chapters({ items }: { items: PromiseLine[] }) {
  return (
    <ol className="mt-4 divide-y divide-line border-y border-line">
      {items.map((c) => (
        <li key={c.id} className="flex items-start gap-4 py-4">
          <span className="w-6 shrink-0 text-label text-ink-sub tabular-nums">
            {String(c.n).padStart(2, "0")}
          </span>
          <div>
            <h3 className="font-semibold">{c.title}</h3>
            <p className="mt-1 text-label text-ink-sub">{c.line}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function Reading({ story }: { story: Story }) {
  const { portrait, line, sections, signs } = story;
  return (
    <>
      <Card portrait={portrait} title={line} />
      <Export portrait={portrait} lines={[portrait.name, "“" + line + "”"]} />
      {sections.map((s, i) => (
        <section key={i} className="mt-12 space-y-4">
          {s.heading && <h2 className="title">{s.heading}</h2>}
          {s.paragraphs.map((t) => (
            <p className="text-reading" key={t}>
              {t}
            </p>
          ))}
        </section>
      ))}
      <section className="mt-12">
        <h2 className="text-heading">이런 모습</h2>
        <ul className="mt-3 list-disc space-y-3 pl-5 text-reading">
          {signs.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
function Part({
  block: b,
  portrait,
  notice,
}: {
  block: Block;
  portrait: Portrait;
  notice: string;
}) {
  switch (b.type) {
    case "paragraph":
      return <p>{b.text}</p>;
    case "subheading":
      return <h3 className="mt-8 text-heading">{b.text}</h3>;
    case "list":
      return (
        <ul className="list-disc space-y-3 pl-5">
          {b.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      );
    case "steps":
      return (
        <ol className="list-decimal space-y-4 pl-5 marker:font-semibold">
          {b.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      );
    case "action":
      return (
        <aside className="mt-6 rounded-control bg-tint p-5">
          <h3 className="mb-2 text-heading">{b.label}</h3>
          {b.text}
        </aside>
      );
    case "table":
      return (
        <div className="divide-y divide-line border-y border-line">
          {b.rows.map((row, i) => (
            <dl key={i} className="space-y-3 py-5">
              {row.map((cell, j) => (
                <div
                  key={j}
                  className="grid grid-cols-[1fr_2fr] items-baseline gap-4"
                >
                  <dt className="text-label text-ink-sub">{b.head[j]}</dt>
                  <dd className={j === 0 ? "font-semibold" : ""}>{cell}</dd>
                </div>
              ))}
            </dl>
          ))}
        </div>
      );
    case "dialogue":
      return (
        <div className="space-y-4">
          {b.lines.map((t, i) => {
            const index = t.indexOf(":");
            return (
              <p
                key={i}
                className={
                  (i % 2 ? "ml-8 " : "mr-8 ") +
                  "rounded-control bg-surface px-4 py-3"
                }
              >
                {index > 0 && (
                  <span className="block text-label text-ink-sub">
                    {t.slice(0, index)}
                  </span>
                )}
                {t.slice(index + 1).trim()}
              </p>
            );
          })}
        </div>
      );
    default:
      return (
        <>
          <div
            className={
              b.type === "share"
                ? "border-l-2 border-line pl-4"
                : "overflow-hidden rounded-card shadow-raised"
            }
          >
            {b.type === "card" && (
              <Character
                name={portrait.character}
                second={portrait.parentCharacter}
              />
            )}
            <div className={"space-y-4 " + (b.type === "share" ? "" : "p-5")}>
              {b.lines.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </div>
          </div>
          {notice && (
            <Export
              portrait={portrait}
              lines={b.lines}
              text={b.type === "share"}
              notice={notice}
            />
          )}
        </>
      );
  }
}
export function ChapterBody({
  chapter,
  portrait,
  notice = "",
}: {
  chapter: Chapter;
  portrait: Portrait;
  notice?: string;
}) {
  return (
    <section
      id={"chapter-" + chapter.n}
      className="mt-12 scroll-mt-6 border-t border-line pt-8"
    >
      <div className="mb-3 flex items-center justify-between text-label text-ink-sub">
        <span className="tabular-nums">{chapter.n}장</span>
        {notice && (
          <a href="#contents" className="minor">
            차례로
          </a>
        )}
      </div>
      <h2 className="title mb-6">{chapter.title}</h2>
      <div className="space-y-4 text-reading">
        {chapter.blocks.map((block, i) => (
          <Part key={i} block={block} portrait={portrait} notice={notice} />
        ))}
      </div>
    </section>
  );
}
