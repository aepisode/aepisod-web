"use client";

import { useRef, useState } from "react";
import { drawSheets } from "./sheets";
import "./print.css";

async function prepare(paper: HTMLElement) {
  const images = Array.from(paper.querySelectorAll("image"), (element) => {
    const image = new Image();
    image.src = element.getAttribute("href")!;
    return image.decode();
  });
  await Promise.all([document.fonts.ready, ...images]);
}

export function PrintTool({ slug }: { slug: string }) {
  const [name, setName] = useState("");
  const [seeds, setSeeds] = useState<Record<number, number>>({});
  const [error, setError] = useState<number>();
  const [pending, setPending] = useState(false);
  const printing = useRef(false);
  const sheets = drawSheets(slug, name, seeds);
  async function print(paper: HTMLElement, index: number) {
    // React can still show the previous render immediately after print returns.
    if (printing.current) return;
    printing.current = true;
    setPending(true);
    setError(undefined);
    try {
      await prepare(paper);
      paper.setAttribute("data-print", "");
      window.print();
    } catch {
      setError(index);
    } finally {
      paper.removeAttribute("data-print");
      printing.current = false;
      setPending(false);
    }
  }
  return (
    <section
      aria-label="도안 고르기"
      className="worksheets mt-8"
      data-clarity-mask="true"
    >
      {slug !== "emotion-cards" && (
        <div className="controls">
          <label className="block font-semibold" htmlFor="child">
            아이 이름
          </label>
          <input
            id="child"
            className="field mt-2"
            data-clarity-mask="true"
            aria-describedby="name-help"
            placeholder="예: 도윤"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={8}
            autoComplete="off"
            spellCheck={false}
            autoCorrect="off"
          />
          <p id="name-help" className="mt-2 text-label text-ink-sub">
            적으면 도안에 이름이 들어가요. 이름은 저장하지 않아요.
          </p>
        </div>
      )}
      <nav className="mt-4 flex flex-wrap gap-x-4" aria-label="도안 바로가기">
        {sheets.map(({ title }, i) => (
          <a key={title} className="minor" href={"#sheet-" + i}>
            {title}
          </a>
        ))}
      </nav>
      {sheets.map(({ title, description, svg }, i) => (
        <section className="mt-8 scroll-mt-4" id={"sheet-" + i} key={title}>
          <h2 className="text-heading">{title}</h2>
          <p className="mb-3 text-body text-ink-sub">{description}</p>
          <div
            className="sheet bg-tint rounded-control p-4"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <div className="controls mt-3 flex gap-2">
            <button
              type="button"
              className="action"
              aria-label={title + " 인쇄하기"}
              aria-disabled={pending}
              onClick={(e) => print(e.currentTarget.closest("section")!, i)}
            >
              인쇄하기
            </button>
            {slug === "maze" && (
              <button
                type="button"
                className="action secondary"
                aria-label={title + " 새 미로"}
                onClick={() => {
                  const seed = Math.floor(Math.random() * 1e9) + 1;
                  setSeeds((prev) => ({ ...prev, [i]: seed }));
                }}
              >
                새 미로
              </button>
            )}
          </div>
          {error === i && (
            <p className="error" role="alert">
              도안을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
            </p>
          )}
        </section>
      ))}
    </section>
  );
}
