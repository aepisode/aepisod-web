"use client";
import { useEffect, useRef, useState } from "react";
import {
  deleteBook,
  payBook,
  viewBook,
  openPayment,
  checkBook,
  retryNotice,
} from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";
import { won } from "@/blocks/common";
import { book, seasons, type Draft } from "@/products/storybook/product";

import Link from "next/link";
import { Purchase } from "./pixel";
import type { StoryDisplay } from "@/products/storybook/product";
import Image from "next/image";
import { Thumbnail } from "./photos";
import { Screen, Bar, Footer, chip } from "./frame";
import styles from "./storybook.module.css";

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
          <span className="sr-only">확인 완료</span>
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
function List({ items, done }: { items: readonly string[]; done: number }) {
  return (
    <ul className="mt-4">
      {items.map((item, i) => (
        <li
          className={
            "flex min-h-11 items-center gap-3 " +
            (i < done ? "" : "text-ink-sub")
          }
          key={item}
        >
          <Check done={i < done} />
          {item}
        </li>
      ))}
    </ul>
  );
}
export function Received({
  draft,
  display,
}: {
  draft: Draft;
  display: StoryDisplay;
}) {
  return (
    <section className="arrival">
      <Purchase id={draft.id} pixel={display.pixel} />
      <Image
        unoptimized
        width={480}
        height={300}
        className="h-75 w-full object-cover object-[50%_80%]"
        src={seasons[draft.season].choices[draft.story].image}
        alt=""
      />
      <div className="px-5 pt-4 pb-6">
        <h1 className="title" tabIndex={-1}>
          <span className="sr-only">접수 완료. </span>
          {draft.name} 동화
          <br />
          신청을 받았어요
        </h1>
        <p className="mt-2 text-ink-sub">
          <strong className="font-semibold text-ink">{draft.email}</strong>
          <br />
          결제한 뒤 24시간 안에 이메일로 보내 드려요.
          {display.automatic && (
            <>
              <br />
              평균 10분~1시간 걸려요.
            </>
          )}
        </p>
        <List
          items={[
            "결제를 확인했어요",
            draft.smsSent
              ? "보호자 동의를 확인했어요"
              : "보호자에게 동의 안내 문자를 보내요",
            "가족 그림을 그려요",
            "이메일로 보내 드려요",
          ]}
          done={draft.smsSent ? 2 : 1}
        />
        <p className="mt-3 text-caption text-ink-sub">
          원본 사진은 동화를 보내 드린 뒤 7일 안에 지워요.
        </p>
      </div>
    </section>
  );
}
function Groble({
  draft,
  busy,
  error,
  back,
  pay,
  erase,
}: {
  draft: Draft;
  busy: boolean;
  error: string;
  back: () => void;
  pay: () => void;
  erase: () => void;
}) {
  const [method, setMethod] = useState("카드");
  const sale = seasons[draft.season];
  return (
    <Screen busy={busy}>
      <Bar back={back} />
      <div className="px-5 pt-4 pb-6">
        <div className="flex items-center gap-4 rounded-control bg-surface p-3">
          <Image
            unoptimized
            width={96}
            height={120}
            src={sale.choices[draft.story].image}
            alt=""
            className="h-30 w-24 rounded-control object-cover"
          />
          <p className="text-ink-sub">
            <b className="block text-heading text-ink">{sale.name}</b>
            {won(draft.amount)}
          </p>
        </div>
        <label className="mt-6 block text-label">
          휴대폰 번호
          <input
            className="field mt-2"
            value={draft.phone.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3")}
            readOnly
          />
        </label>
        <label className="mt-6 block text-label">
          이메일
          <input className="field mt-2" value={draft.email} readOnly />
        </label>
        <p className="mt-6 mb-2 text-label">결제 수단</p>
        <div className="flex gap-2">
          {["카드", "간편결제"].map((value) => (
            <button
              key={value}
              className={chip}
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <button className="minor mt-3" onClick={erase}>
          지금 지우기
        </button>
      </div>
      <Footer error={error}>
        <button className="action" onClick={pay}>
          {won(draft.amount)} 결제하기
        </button>
        <p className="mt-2 text-center text-caption text-ink-sub">
          데모라서 실제로 결제되지 않아요.
        </p>
      </Footer>
    </Screen>
  );
}
function Payment({
  automatic,
  matchPhone,
  amount,
  error,
  busy,
  go,
  erase,
  dismiss,
}: {
  amount: number;
  automatic: boolean;
  matchPhone: boolean;
  error: string;
  busy: boolean;
  go: () => void;
  erase: () => void;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss();
      }}
      aria-labelledby="pay-title"
      className={
        styles.sheet +
        " w-full max-w-page rounded-t-card bg-paper px-5 pt-6 pb-4 text-ink"
      }
    >
      <h2 id="pay-title" className="title">
        이제 가족 그림을
        <br />
        그릴 차례예요
      </h2>
      <ul className="my-4 space-y-2">
        {book.trust
          .map((text, i) =>
            i === 0 && !automatic
              ? "결제한 뒤 24시간 안에 이메일로 보내 드려요"
              : text,
          )
          .map((line) => (
            <li className="flex items-start gap-2 text-body" key={line}>
              <span aria-hidden="true">✓</span>
              <span className="text-balance">{line}</span>
            </li>
          ))}
      </ul>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="mb-4 flex items-center justify-between border-t border-line pt-4">
        <span>결제 금액</span>
        <strong className="text-title">{won(amount)}</strong>
      </div>
      <p className="mb-3 text-caption text-ink-sub">
        결제와 판매자 정보는 그로블 결제 화면에서 확인할 수 있어요
      </p>
      {matchPhone && (
        <p className="mb-3 text-label">
          그로블에서도 신청할 때 적은 휴대폰 번호로 인증해 주세요. 번호가 다르면
          신청을 찾는 데 시간이 걸려요.
        </p>
      )}
      <button disabled={busy} className="action" onClick={go}>
        동화 만들기 시작
      </button>
      <button disabled={busy} className="minor w-full" onClick={erase}>
        지금 지우기
      </button>
    </dialog>
  );
}

function Opened({
  id,
  arrived,
  onPaid,
  unpaid,
}: {
  id: string;
  arrived: boolean;
  onPaid: (draft: Draft) => void;
  unpaid: () => void;
}) {
  const paid = useRef(onPaid);
  useEffect(() => {
    paid.current = onPaid;
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false,
      n = 0;
    async function check() {
      const saved = await unwrap(checkBook(id)).catch(() => undefined);
      if (stopped) return;
      if (saved?.paid) return paid.current(saved);
      timer = setTimeout(check, ++n < 12 ? 5000 : 30000);
    }
    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);
  return (
    <section className="page">
      <h1 className="title" tabIndex={-1}>
        결제를 확인하고 있어요
      </h1>
      <p className="mt-3">
        이미 결제했다면 다시 결제하지 마세요. 확인이 끝나면 접수 완료 화면으로
        바뀌어요.
      </p>
      {!arrived && (
        <button className="minor mt-6" onClick={unpaid}>
          아직 결제하지 않았어요
        </button>
      )}
    </section>
  );
}

function Materials({
  draft,
  done,
  file,
}: {
  draft: Draft;
  done: number;
  file?: File;
}) {
  const percent = [0, 15, 32, 50][done];
  return (
    <>
      <div
        aria-hidden="true"
        className="mb-6 flex h-55 items-center justify-center gap-1 overflow-hidden rounded-card bg-tint"
      >
        {done >= 1 && (
          <div className="arrival w-[30%] -rotate-3">
            <Image
              unoptimized
              width={100}
              height={136}
              className="h-34 w-full rounded-control border-5 border-paper object-cover"
              src={seasons[draft.season].choices[draft.story].image}
              alt=""
            />
          </div>
        )}
        <div className="w-[37%]">
          {done >= 2 && (
            <div className="arrival line-clamp-5 h-38 overflow-hidden rounded-control bg-paper p-3 text-label">
              {draft.memory}
            </div>
          )}
        </div>
        <div className="w-[30%] rotate-3">
          {done >= 3 && (
            <div className="arrival grid h-34 place-items-center rounded-control bg-paper p-1 text-label">
              {file ? <Thumbnail file={file} /> : draft.photos + "장"}
            </div>
          )}
        </div>
      </div>
      <p className="font-title text-progress tabular-nums">{percent}%</p>
      <div
        role="progressbar"
        aria-label="동화 준비"
        aria-valuenow={percent}
        className="mt-4 mb-6 h-3 overflow-hidden rounded-full bg-surface"
      >
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-500"
          style={{ width: percent + "%" }}
        />
      </div>
      <h1 tabIndex={-1} className="title" aria-live="polite">
        {draft.name}{" "}
        {done === 3 ? (
          <>
            동화 준비가
            <br />
            50% 끝났어요
          </>
        ) : (
          <>
            동화를
            <br />
            준비하고 있어요
          </>
        )}
      </h1>
      {done === 3 && (
        <p className="mt-2 text-ink-sub">
          이야기 재료를 모두 받았어요. 이제 가족 그림을 그릴 차례예요.
        </p>
      )}
      <List items={book.steps} done={done} />
    </>
  );
}

export function Preparation({
  arrived,
  display,
  draft,
  file,
  closed,
  onChange,
}: {
  arrived: boolean;
  draft: Draft;
  file?: File;
  display: StoryDisplay;
  closed: boolean;
  onChange: (draft?: Draft) => void;
}) {
  const [done, setDone] = useState(0);
  const [stage, setStage] = useState<
    "prep" | "sheet" | "review" | "groble" | "expired" | "preview" | "opened"
  >(draft.opened ? "opened" : "prep");
  const [unpaid, setUnpaid] = useState(false);
  const [left, setLeft] = useState(draft.opened);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { id, season, smsFailed, photos, expires, paid } = draft;
  const application = { id, season };
  // One committed submission supplies the checks. Only the presentation is staggered.
  useEffect(() => {
    if (stage !== "prep" || closed || smsFailed || paid || !photos) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (done === 3) void viewBook({ id, season }).catch(() => {});
    const timer = setTimeout(
      () => (done === 3 ? setStage("sheet") : setDone(reduced ? 3 : done + 1)),
      reduced ? 0 : done === 3 ? 1500 : 900,
    );
    return () => clearTimeout(timer);
  }, [stage, closed, smsFailed, paid, photos, done, id, season]);
  useEffect(() => {
    if (paid) return;
    const timer = setTimeout(
      () => setStage("expired"),
      Math.max(0, expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [paid, expires]);
  useEffect(() => {
    if (stage !== "sheet") window.scrollTo(0, 0);
  }, [stage, paid]);
  async function act(kind: "retry" | "go" | "pay" | "delete") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (kind === "retry") onChange(await unwrap(retryNotice(application)));
      if (kind === "go") {
        const url = await unwrap(openPayment(application, unpaid));
        if (url === "preview") setStage("preview");
        else if (url) {
          // Going back from Groble must not show the payment button again.
          setStage("opened");
          setUnpaid(false);
          setLeft(true);
          if (url !== "waiting") location.assign(url);
        } else if (display.local) setStage("groble");
      }
      if (kind === "pay")
        onChange(await unwrap(payBook(application, draft.amount)));
      if (kind === "delete") {
        await unwrap(deleteBook(application));
        onChange();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const erase = () => void act("delete");
  if (paid) return <Received draft={draft} display={display} />;
  if (stage === "expired")
    return (
      <div className="page">
        <h1 className="title">신청 시간이 끝났어요</h1>
        {left && (
          <p className="mt-3">
            이미 결제했다면 다시 신청하지 마세요. 처음 화면 아래 이메일로 문의해
            주세요.
          </p>
        )}
        <button className="action mt-8" onClick={() => location.reload()}>
          처음으로
        </button>
      </div>
    );
  if (stage === "opened")
    return (
      <Opened
        id={id}
        arrived={arrived}
        onPaid={onChange}
        unpaid={() => {
          setUnpaid(true);
          setStage("sheet");
        }}
      />
    );
  if (closed || smsFailed || !photos)
    return (
      <section className="page">
        <h1 className="title">
          {closed
            ? "이번 동화 접수가 끝났어요"
            : !photos
              ? "사진을 찾을 수 없어요"
              : "동의 안내 문자를 보내지 못했어요"}
        </h1>
        {closed ? (
          <Link prefetch={false} className="minor" href="/product/storybook">
            지금 신청할 수 있는 동화 보기
          </Link>
        ) : !photos ? (
          <p>사진과 답을 지우고 다시 신청해 주세요.</p>
        ) : (
          <>
            <p className="mt-3">
              사진과 답은 저장했어요. 문자 발송에 성공해야 결제할 수 있어요.
            </p>
            <button
              disabled={busy}
              className="action mt-6"
              onClick={() => act("retry")}
            >
              문자 다시 보내기
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button disabled={busy} className="minor mt-4" onClick={erase}>
          지금 지우기
        </button>
      </section>
    );
  if (stage === "preview")
    return (
      <section className="page">
        <h1 className="title">그로블 결제창 이동 준비가 끝났어요</h1>
        <p className="mt-4">미리보기에서는 결제창으로 이동하지 않아요.</p>
        <button disabled={busy} className="minor" onClick={erase}>
          지금 지우기
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  if (stage === "groble")
    return (
      <Groble
        draft={draft}
        busy={busy}
        error={error}
        pay={() => act("pay")}
        back={() => {
          setError("");
          setStage("sheet");
        }}
        erase={erase}
      />
    );
  return (
    <section className="px-5 pt-10 pb-6">
      <Materials draft={draft} done={done} file={file} />
      {stage === "sheet" ? (
        <Payment
          automatic={display.automatic}
          matchPhone={display.matchPhone}
          amount={draft.amount}
          busy={busy}
          error={error}
          go={() => act("go")}
          erase={erase}
          dismiss={() => setStage("review")}
        />
      ) : (
        <>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {stage === "review" && (
            <button className="action mt-4" onClick={() => setStage("sheet")}>
              결제 금액 보기
            </button>
          )}
          <button className="minor mt-4" disabled={busy} onClick={erase}>
            지금 지우기
          </button>
        </>
      )}
    </section>
  );
}
