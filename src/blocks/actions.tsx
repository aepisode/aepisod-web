"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { generateResult, resend } from "@/features/results/actions";
import { payOrder } from "@/features/orders/actions";
import { changeShare } from "@/features/sharing/actions";
import type { Offer } from "@/server/types";
import { useHydrated } from "./use-hydrated";
import { unwrap } from "./action-result";
import { won } from "./common";

export function ClearDraft({
  slug,
  landing,
}: {
  slug: string;
  landing: string;
}) {
  useEffect(() => {
    try {
      sessionStorage.removeItem("story:" + slug + ":" + landing);
    } catch {}
  }, [slug, landing]);
  return null;
}
export function Confirming({ late = false }: { late?: boolean }) {
  return (
    <section role="status" className="mt-12 space-y-4">
      <h1 className="title">
        {late ? "확인이 조금 늦어지고 있어요" : "결제를 확인하고 있어요"}
      </h1>
      <p>
        {late
          ? "다시 결제하지 않으셔도 돼요. 확인되면 이 화면에서 열려요"
          : "보통 금방 끝나요. 이 화면을 닫아도 결제는 그대로예요"}
      </p>
      {late && (
        <button className="action" onClick={() => location.reload()}>
          다시 확인하기
        </button>
      )}
      <Link className="minor" href="/find">
        이메일로 링크 받기
      </Link>
    </section>
  );
}
export function ReturnWait({ id }: { id: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 60000);
    const poll = setInterval(async () => {
      try {
        const state = await unwrap(generateResult({ id }));
        if (state.paid) location.replace("/result/" + id);
      } catch {}
    }, 2500);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [id]);
  return <Confirming late={late} />;
}
export function Payment({
  id,
  price,
  slug,
  landing,
}: {
  id: string;
  price: Offer;
  slug: string;
  landing: string;
}) {
  const ready = useHydrated();
  const [cancel, setCancel] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (cancel)
    return (
      <section className="space-y-4">
        <h1 className="title">결제하지 않고 돌아왔어요</h1>
        <p>지금까지 본 이야기는 그대로 있어요</p>
        <button className="action" onClick={() => setCancel(false)}>
          이어서 열기
        </button>
      </section>
    );
  if (busy) return <Confirming />;
  return (
    <section className="space-y-4">
      <h1 className="title">모의 결제</h1>
      <p>실제로 결제되지 않아요. 유료 글은 견본으로 보여 드려요.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="action"
        disabled={!ready}
        onClick={async () => {
          setBusy(true);
          try {
            await unwrap(
              payOrder({ id, offerId: price.id, amount: price.price_krw }),
            );
            try {
              sessionStorage.removeItem("story:" + slug + ":" + landing);
            } catch {}
            location.replace("/result/" + id);
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {won(price.price_krw)} 모의 결제하기
      </button>
      <button className="minor" onClick={() => setCancel(true)}>
        결제 취소
      </button>
    </section>
  );
}
export function Writing({
  name,
  retrying,
}: {
  name: string;
  retrying: boolean;
}) {
  return (
    <div className="mt-8 space-y-4" role="status">
      <h1 className="title">
        {retrying ? "조금 더 걸리고 있어요" : name + " 이야기를 쓰고 있어요"}
      </h1>
      <p>
        {retrying
          ? "마음에 들지 않게 나온 부분을 다시 쓰고 있어요"
          : "입력한 이름과 골라 주신 답으로 한 장씩 쓰는 중이에요. 화면을 닫았다 와도 이어져요"}
      </p>
    </div>
  );
}
export function Waiting({
  id,
  name,
  initial,
}: {
  id: string;
  name: string;
  initial: boolean;
}) {
  const [retry, setRetry] = useState(initial),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const data = await unwrap(generateResult({ id }));
        if (!active) return;
        if (
          data.failed ||
          !data.paid ||
          (data.done && ["sent", "failed"].includes(data.mail ?? ""))
        ) {
          location.reload();
          return;
        }
        setRetry(data.retrying);
        timer = setTimeout(check, 600);
      } catch {
        setError(true);
      }
    }
    timer = setTimeout(check, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);
  return (
    <>
      <Writing name={name} retrying={retry} />
      {error && (
        <button className="action mt-6" onClick={() => location.reload()}>
          다시 만들기
        </button>
      )}
    </>
  );
}
export function MailError({ id }: { id: string }) {
  const [error, setError] = useState("");
  return (
    <section className="mt-8">
      <h2 className="text-heading">이메일을 보내지 못했어요</h2>
      <p>이 화면의 글은 그대로 볼 수 있어요</p>
      <button
        className="minor"
        onClick={async () => {
          try {
            await unwrap(resend({ id }));
            location.reload();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        다시 보내기
      </button>
      <p role="status">{error}</p>
    </section>
  );
}
export function Sharing({
  id,
  initial,
}: {
  id: string;
  initial: string | null;
}) {
  const ready = useHydrated();
  const [share, setShare] = useState(initial),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try {
      setShare((await unwrap(changeShare({ id, enable: !share }))).share_id);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-12 space-y-3">
      <h2 className="text-heading">가족에게 소개 카드 보내기</h2>
      <p>입력한 이름이 함께 보여요</p>
      <button
        className="action secondary"
        disabled={busy || !ready}
        onClick={toggle}
      >
        {share ? "공유 끄기" : "공유 켜기"}
      </button>
      {share && (
        <>
          <a className="minor" href={"/share/" + share}>
            공유 카드 보기
          </a>
          <button
            className="minor ml-5"
            onClick={async () => {
              const url = location.origin + "/share/" + share;
              try {
                if (navigator.share) await navigator.share({ url });
                else {
                  await navigator.clipboard.writeText(url);
                  setError("링크를 복사했어요.");
                }
              } catch {
                setError(url);
              }
            }}
          >
            링크 보내기
          </button>
        </>
      )}
      <p role="status" className="text-label">
        {error}
      </p>
    </section>
  );
}
