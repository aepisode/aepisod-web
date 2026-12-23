"use client";
import { useEffect, useRef, useState } from "react";
import { Character } from "@/blocks/character";
import { unwrap } from "@/blocks/action-result";
import { begin } from "@/features/access/actions";
import { saveAnswer } from "@/features/answers/actions";
import type { Portrait, Question } from "@/products/types";
import { Birth } from "./birth";

type Props = {
  questions: Question[];
  product: string;
  character: Portrait["character"];
  landing: string;
  home: string;
  source: Record<string, string>;
  saved?: {
    id: string;
    answers: Record<string, string>;
    last_question: string | null;
  };
};
export function Questions({
  questions,
  product,
  character,
  landing,
  home,
  source,
  saved,
}: Props) {
  const [index, setIndex] = useState(
    Math.max(
      0,
      questions.findIndex((q) => q.id === saved?.last_question),
    ),
  );
  const [answers, setAnswers] = useState(saved?.answers ?? {});
  const [id, setId] = useState(saved?.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const q = questions[index];
  const value = answers[q.id] ?? "";
  const invalidName =
    q.type === "name" &&
    !!value &&
    !/^[\p{L}\p{M}\p{N} .'-]{1,20}$/u.test(value.trim());
  const last = index === questions.length - 1;

  useEffect(() => {
    const back = (event: PopStateEvent) => {
      const n = event.state?.question;
      if (Number.isInteger(n) && n >= 0 && n < questions.length) {
        setIndex(n);
        setError("");
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [questions.length]);
  useEffect(() => {
    history.replaceState({ ...history.state, question: index }, "");
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [index]);

  function change(value: string) {
    setAnswers({ ...answers, [q.id]: value });
    setError("");
  }
  async function next() {
    if (busy || invalidName || !value.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (!id) await unwrap(begin({}));
      const response = await unwrap(
        saveAnswer({
          id,
          product,
          landing,
          source,
          question: q.id,
          value,
        }),
      );
      if (response.done) {
        window.location.replace("/result/" + response.id);
        return;
      }
      setId(response.id);
      history.pushState({ question: index + 1 }, "");
      setIndex(index + 1);
    } catch (e) {
      setError("저장하지 못했어요. " + (e as Error).message);
    }
    setBusy(false);
  }
  return (
    <>
      <div className="flex items-center gap-4">
        <button
          className="minor"
          disabled={busy}
          onClick={() => {
            if (!index) window.location.assign(home);
            else {
              setIndex(index - 1);
              setError("");
            }
          }}
        >
          이전
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: ((index + 1) / questions.length) * 100 + "%" }}
          />
        </div>
        <span className="text-label text-ink-sub tabular-nums">
          {index + 1} / {questions.length}
        </span>
      </div>
      <form
        method="post"
        key={q.id}
        className="arrival mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <Character name={character} compact />
        <h1
          id="question"
          className="title mt-6 text-center focus:outline-none"
          tabIndex={-1}
          ref={heading}
        >
          {q.title}
        </h1>
        {q.description && (
          <p id="hint" className="mt-3 text-center text-ink-sub">
            {q.description}
          </p>
        )}
        <fieldset
          disabled={busy}
          aria-labelledby="question"
          className="mt-8 min-w-0"
        >
          {q.type === "name" && (
            <input
              className="field"
              aria-labelledby="question"
              aria-describedby="hint"
              aria-invalid={invalidName}
              placeholder="예) 콩이"
              autoComplete="off"
              maxLength={20}
              value={value}
              onChange={(e) => change(e.target.value)}
            />
          )}
          {q.type === "birth" && <Birth saved={value} onChange={change} />}
          {q.type === "choice" && (
            <div className="flex flex-col gap-3">
              {q.options.map((option) => (
                <label
                  key={option}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-control bg-surface px-5 py-3 transition-colors duration-150 has-checked:bg-tint has-checked:inset-ring-2 has-checked:inset-ring-primary"
                >
                  {option}
                  <input
                    type="radio"
                    className="size-5 shrink-0 accent-primary"
                    name="choice"
                    checked={value === option}
                    onChange={() => change(option)}
                  />
                </label>
              ))}
            </div>
          )}
        </fieldset>
        {(invalidName || error) && (
          <p role="alert" className="error">
            {invalidName ? "이름에 특수문자나 공백만 넣을 수 없어요." : error}
          </p>
        )}
        <button
          className="action mt-8"
          disabled={busy || !value.trim() || invalidName}
        >
          {busy
            ? "저장하고 있어요"
            : error
              ? "다시 저장하기"
              : last
                ? "무료 결과 보기"
                : "다음"}
        </button>
      </form>
    </>
  );
}
