import { useId, useState, useRef } from "react";
import type { Answers, ConsentCopy, Source } from "@/products/types";
import type { Offer } from "@/server/types";
import { begin } from "@/features/access/actions";
import { openOrder } from "@/features/orders/actions";
import { unwrap } from "@/blocks/action-result";
import { Price } from "@/blocks/price";
import { LegalLinks } from "@/blocks/legal-links";

function ConsentItem({
  item: { title, body },
  checked,
  onChange,
}: {
  item: ConsentCopy["items"][number];
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <div className="border-t border-line py-3">
      <div className="flex items-center gap-2">
        <label className="flex min-h-11 grow cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            required
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
          />
          {title}
        </label>
        <button
          type="button"
          className="minor shrink-0"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((open) => !open)}
        >
          <span className="sr-only">{title} 상세 내용 </span>
          {expanded ? "접기" : "보기"}
        </button>
      </div>
      <p id={id} hidden={!expanded} className="mt-3 text-ink-sub">
        {body}
      </p>
    </div>
  );
}

export function Checkout({
  source,
  answers,
  name,
  price,
  copy,
  back,
}: {
  source: Source;
  answers: Answers;
  name: string;
  price: Offer;
  copy: ConsentCopy;
  back: () => void;
}) {
  const [guardian, setGuardian] = useState(true);
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState<boolean[]>(copy.items.map(() => false));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const request = useRef("");
  const [sent, setSent] = useState("");
  const allAgreed = agreed.length === 4 && agreed.every(Boolean);
  const canSubmit = !busy && !!email.trim() && allAgreed;
  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      request.current ||= crypto.randomUUID();
      await unwrap(begin({}));
      const { id, url } = await unwrap(
        openOrder({
          ...source,
          answers,
          amount: price.price_krw,
          offerId: price.id,
          version: copy.version,
          agreements: agreed,
          requestKey: request.current,
          email: email.trim(),
        }),
      );
      location.replace(url ?? "/result/" + id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  if (!guardian)
    return (
      <section className="mt-12 space-y-5">
        <h1 className="title">이 이야기는 부모님이 열 수 있어요</h1>
        <p>
          무료 이야기는 이대로 볼 수 있어요. 전체는 아이의 부모님이나 후견인이
          열어 주세요
        </p>
        <button
          className="action"
          onClick={async () => {
            const url = location.origin + "/product/" + source.product;
            try {
              if (navigator.share) await navigator.share({ url });
              else {
                await navigator.clipboard.writeText(url);
                setSent("상품 링크를 복사했어요.");
              }
            } catch {
              setSent(url);
            }
          }}
        >
          링크 보내기
        </button>
        <p role="status">{sent}</p>
        <button className="minor" onClick={back}>
          무료 이야기로
        </button>
      </section>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <button type="button" className="minor" disabled={busy} onClick={back}>
        무료 이야기로
      </button>
      <h1 className="title mt-5">{name}</h1>
      <div className="my-4">
        <Price price={price} place="checkout" />
      </div>
      <p>{copy.instructions}</p>
      <button
        type="button"
        className="minor mt-2"
        onClick={() => setGuardian(false)}
      >
        법정대리인이 아니에요
      </button>
      <label className="mt-6 block">
        결과를 다시 받을 이메일
        <input
          className="field mt-2"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            request.current = "";
          }}
        />
      </label>
      <fieldset className="mt-6" disabled={busy}>
        <legend className="text-heading">결제 전 동의</legend>
        <label className="flex min-h-14 cursor-pointer items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={allAgreed}
            ref={(input) => {
              if (input)
                input.indeterminate = !allAgreed && agreed.some(Boolean);
            }}
            onChange={(e) => {
              const checked = e.target.checked;
              setAgreed(agreed.map(() => checked));
            }}
          />
          모두 동의
        </label>
        {copy.items.map((item, i) => (
          <ConsentItem
            key={item.title}
            item={item}
            checked={agreed[i]}
            onChange={(checked) =>
              setAgreed((a) => a.map((v, j) => (j === i ? checked : v)))
            }
          />
        ))}
      </fieldset>
      <LegalLinks />
      {process.env.NODE_ENV !== "production" && (
        <p className="my-5 text-label">
          모의 결제이며 실제 청구되지 않아요. 유료 부분에는 견본이 열려요.
        </p>
      )}
      {error && (
        <div role="alert" className="my-4">
          <h2 className="text-heading">결제 화면을 열지 못했어요</h2>
          <p>
            인터넷 연결을 확인하고 다시 눌러 주세요. 고른 답은 그대로 있어요
          </p>
          <p className="error">{error}</p>
        </div>
      )}
      <button className="action" disabled={!canSubmit}>
        {busy ? "여는 중…" : error ? "다시 하기" : "결제하러 가기"}
      </button>
    </form>
  );
}
