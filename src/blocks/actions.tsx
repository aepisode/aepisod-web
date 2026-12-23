"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { unwrap } from "./action-result";
import { editAnswers } from "@/features/answers/actions";
import { payOrder } from "@/features/orders/actions";
import { generateResult, viewResult } from "@/features/results/actions";
import { changeShare } from "@/features/sharing/actions";
import type { Offer } from "@/server/types";
import { suffix } from "@/products/source";
import { useHydrated } from "./use-hydrated";
import { won } from "./common";

export function FirstView({ id }: { id: string }) {
  useEffect(() => {
    // A missed receipt is retried on the next visit.
    void viewResult({ id }).catch(() => {});
  }, [id]);
  return null;
}

export function Waiting({ id, failed }: { id: string; failed: boolean }) {
  const [error, setError] = useState(failed);
  const [slow, setSlow] = useState(false);
  const active = useRef(false);
  const run = useCallback(
    async (retry: boolean) => {
      setError(false);
      setSlow(false);
      const timer = setTimeout(() => setSlow(true), 4000);
      try {
        while (active.current) {
          const data = await unwrap(generateResult({ id, retry }));
          if (data.failed) {
            setError(true);
            return;
          }
          if (data.done) {
            if (active.current) window.location.reload();
            return;
          }
          retry = false;
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      } catch {
        setError(true);
      } finally {
        clearTimeout(timer);
      }
    },
    [id],
  );
  useEffect(() => {
    active.current = true;
    const start = setTimeout(() => {
      if (!failed) void run(false);
    }, 0);
    return () => {
      active.current = false;
      clearTimeout(start);
    };
  }, [failed, run]);
  return (
    <div className="mt-8" aria-live="polite">
      {error ? (
        <>
          <p role="alert">
            글을 만들지 못했어요. 저장한 답으로 다시 만들 수 있어요.
          </p>
          <button className="action mt-6" onClick={() => run(true)}>
            다시 만들기
          </button>
        </>
      ) : (
        <p role="status" className="text-center">
          {slow
            ? "조금 더 걸리고 있어요. 답은 저장했어요."
            : "아이의 이야기를 만들고 있어요."}
        </p>
      )}
    </div>
  );
}

export function Payment({
  id,
  price,
  editable,
}: {
  id: string;
  price: Offer;
  editable: boolean;
}) {
  const ready = useHydrated();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  async function submit(action: "pay" | "edit") {
    if (busy) return;
    setBusy(action);
    setError("");
    try {
      if (action === "edit") {
        const data = await unwrap(editAnswers({ id }));
        window.location.replace(
          "/product/" + data.slug + "/start" + suffix({ from: data.landing }),
        );
      } else {
        await unwrap(payOrder({ id, offerId: price.id, email: email.trim() }));
        window.location.reload();
      }
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }
  return (
    <form
      className="mt-8"
      onSubmit={(e) => {
        e.preventDefault();
        void submit("pay");
      }}
    >
      <label className="text-label" htmlFor="email">
        결과를 다시 받을 이메일
      </label>
      <input
        type="email"
        className="field mt-2"
        id="email"
        aria-describedby="mail-hint"
        aria-invalid={invalid}
        required
        autoComplete="email"
        value={email}
        disabled={!ready || !!busy}
        onInvalid={() => setInvalid(true)}
        onChange={(e) => {
          setEmail(e.target.value);
          setInvalid(false);
          setError("");
        }}
      />
      <p className="mt-2 text-label text-ink-sub" id="mail-hint">
        실제 결제와 메일 발송은 없어요. 예시 주소를 써 주세요.
      </p>
      {(invalid || error) && (
        <p role="alert" className="error">
          {invalid ? "이메일 주소를 끝까지 적어 주세요." : error}
        </p>
      )}
      <button
        disabled={!ready || !!busy || !email.trim()}
        className="action mt-6 tabular-nums"
      >
        {busy === "pay"
          ? "결제를 확인하고 있어요"
          : won(price.price_krw) + " 모의 결제하기"}
      </button>
      {editable && (
        <button
          className="action secondary mt-3"
          type="button"
          disabled={!ready || !!busy}
          onClick={() => submit("edit")}
        >
          답 고치기
        </button>
      )}
    </form>
  );
}

export function Sharing({
  id,
  initial,
  mail,
}: {
  id: string;
  initial: string | null;
  mail?: string;
}) {
  const ready = useHydrated();
  const [share, setShare] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const path = "/share/" + share;
  async function toggle() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const data = await unwrap(changeShare({ id, enable: !share }));
      setShare(data.share_id);
      setMessage(
        data.share_id
          ? "공유를 켰어요."
          : "공유를 껐어요. 이전 링크는 열리지 않아요.",
      );
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    const address = location.origin + path;
    try {
      await navigator.clipboard.writeText(address);
      setMessage("링크를 복사했어요.");
    } catch {
      setMessage("주소를 길게 눌러 복사해 주세요. " + address);
    }
  }
  return (
    <div className="mt-8 text-center">
      <p className="mb-4 text-label text-ink-sub">
        마지막 카드 한 장만 공유해요. 이름과 답은 보이지 않아요.
      </p>
      {share ? (
        <>
          <button className="action" onClick={copy} disabled={!ready || busy}>
            공유 링크 복사
          </button>
          <a className="action secondary mt-3" href={path}>
            공유 카드 보기
          </a>
          <button className="minor mt-2" onClick={toggle} disabled={!ready || busy}>
            공유 끄기
          </button>
        </>
      ) : (
        <button className="action" disabled={!ready || busy} onClick={toggle}>
          {busy ? "준비하고 있어요" : "공유 켜기"}
        </button>
      )}
      <p role="status" className="mt-2 select-all text-label">
        {message}
      </p>
      {mail && (
        <a className="minor mt-6" href={mail}>
          로컬 메일에서 다시 열기
        </a>
      )}
    </div>
  );
}
