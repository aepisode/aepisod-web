"use client";
import { useEffect, useState } from "react";
import { deleteBook, payBook, viewBook } from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";
import { won } from "@/blocks/common";
import { book, type Draft } from "@/products/storybook/product";

function Check({ done }: { done: boolean }) {
  return (
    <span
      className={
        "grid size-6 shrink-0 place-items-center rounded-full " +
        (done ? "bg-ink text-paper" : "border border-line-strong")
      }
    >
      {done && (
        <>
          <span className="sr-only">저장 완료</span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M3 8l3 3 7-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </>
      )}
    </span>
  );
}
export function Preparation({ draft }: { draft: Draft }) {
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<"paid" | "deleted" | "expired" | null>(
    draft.paid ? "paid" : null,
  );
  const [busy, setBusy] = useState<"pay" | "delete" | null>(null);
  const [error, setError] = useState("");
  const { id, name, photos, amount, expires } = draft;
  const saved = photos > 0 ? book.steps.length : book.steps.length - 1;
  const ready = done === book.steps.length;
  const percent = Math.round((done / book.steps.length) * 50);
  // A single committed submission supplies all three checks. Only their
  // presentation is staggered. No generation or progress polling.
  useEffect(() => {
    if (result || done === saved) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(
      () => setDone(reduce ? saved : done + 1),
      reduce ? 0 : 700,
    );
    return () => clearTimeout(timer);
  }, [result, saved, done]);
  useEffect(() => {
    if (ready && !result) void viewBook(id).catch(() => {});
  }, [id, ready, result]);
  useEffect(() => {
    if (result) return;
    const timer = setTimeout(
      () => setResult("expired"),
      Math.max(0, expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [result, expires]);
  async function act(kind: "pay" | "delete") {
    setBusy(kind);
    setError("");
    try {
      if (kind === "pay") await unwrap(payBook(id, amount));
      else await unwrap(deleteBook(id));
      setResult(kind === "pay" ? "paid" : "deleted");
      window.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  useEffect(() => {
    if (result) document.querySelector<HTMLElement>("main h1")?.focus();
  }, [result]);
  if (result === "paid")
    return (
      <section className="arrival pt-12">
        <Check done />
        <h1 className="title mt-6" tabIndex={-1}>
          새해 동화 신청을 받았어요
        </h1>
        <p className="mt-4">
          보호자 동의를 문자로 확인한 뒤, 김동윤이 직접 가족 그림과 동화 영상을
          만들어요.
        </p>
        <p className="mt-3">{book.delivery}</p>
        <p className="mt-8 border-t border-line pt-5 text-label text-ink-sub">
          모의 결제가 끝났어요. 실제 결제나 문자, 이메일 전송은 없어요.
        </p>
      </section>
    );
  if (result)
    return (
      <section className="pt-12">
        <h1 className="title" tabIndex={-1}>
          {result === "deleted"
            ? "사진과 답을 지웠어요"
            : "신청 시간이 끝났어요"}
        </h1>
        <button className="action mt-8" onClick={() => location.reload()}>
          처음으로
        </button>
      </section>
    );
  return (
    <section className="arrival pt-6">
      <h1 className="title min-h-[2.8em]" aria-live="polite" tabIndex={-1}>
        {name} 동화 준비가
        <br />
        {ready ? (
          "50% 끝났어요"
        ) : (
          <span className="tabular-nums">{percent}% 끝났어요</span>
        )}
      </h1>
      <div
        role="progressbar"
        aria-label="동화 준비"
        aria-valuenow={percent}
        className="mt-5 h-2 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full origin-left rounded-full bg-primary motion-safe:transition-transform motion-safe:duration-250"
          style={{ transform: "scaleX(" + percent / 100 + ")" }}
        />
      </div>
      <ol className="mt-4 divide-y divide-line">
        {book.steps.map((step, i) => (
          <li key={step} className="flex min-h-14 items-center gap-3 py-2">
            <Check done={i < done} />
            <span className={i < done ? "font-semibold" : "text-ink-sub"}>
              {step}
            </span>
            {i < done && (
              <span className="ml-auto text-right text-label text-ink-sub">
                {[book.choices[draft.story].title, name, photos + "장"][i]}
              </span>
            )}
          </li>
        ))}
      </ol>
      {ready && (
        <div className="arrival">
          <p className="mt-5">
            이야기 재료를 모두 받았어요.
            <br />
            이제 가족 그림을 그릴 차례예요.
          </p>
          <section className="mt-6 space-y-2 border-t border-line pt-5">
            <h2 className="flex justify-between text-heading">
              <span>결제 총액</span>
              <span>{won(amount)}</span>
            </h2>
            <p>
              가족 그림이 담긴 여섯 장의 새해 동화와 동화 영상을 {book.delivery}
            </p>
            <p className="text-label text-ink-sub">
              동화를 받은 뒤 7일 안에 취소하거나 동화를 받지 못하면 전액 환불해
              드려요.
            </p>
            <p className="text-label text-ink-sub">
              모의 결제로 실제로 청구되는 금액은 없어요.
            </p>
          </section>
          <button
            className="action mt-4"
            disabled={!!busy}
            onClick={() => act("pay")}
          >
            {busy === "pay" ? "결제 확인 중" : "동화 만들기 시작"}
          </button>
        </div>
      )}
      {!photos && (
        <p className="error" role="alert">
          사진이 저장되지 않았어요. 지금 지우고 다시 신청해 주세요.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="mt-5 text-center">
        <p className="text-label text-ink-sub">{book.erasure}</p>
        <button
          className="minor"
          disabled={!!busy}
          onClick={() => act("delete")}
        >
          {busy === "delete" ? "지우는 중" : "지금 지우기"}
        </button>
      </div>
    </section>
  );
}
