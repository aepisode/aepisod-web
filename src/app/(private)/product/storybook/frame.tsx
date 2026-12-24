import type { ReactNode } from "react";
export function Bar({ back, step }: { back: () => void; step?: number }) {
  return (
    <div className="flex h-14 items-center gap-3 pr-5 pl-2">
      <button
        type="button"
        className="grid size-11 place-items-center"
        onClick={back}
        aria-label="뒤로"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M15 5L8 12l7 7"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {step ? (
        <div
          className="h-1 flex-1 overflow-hidden rounded-full bg-line"
          aria-label={step + "단계, 총 6단계"}
          role="img"
        >
          <div
            className="h-full bg-ink transition-[width]"
            style={{ width: (step / 6) * 100 + "%" }}
          />
        </div>
      ) : (
        <h1 className="text-heading">그로블 결제창 (데모)</h1>
      )}
    </div>
  );
}
export function Footer({
  error,
  children,
}: {
  error: string;
  children: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto bg-paper px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
      {error && (
        <p className="mb-2 text-label text-danger" role="alert">
          {error}
        </p>
      )}
      {children}
    </div>
  );
}
export const chip =
  "min-h-12 rounded-control border-2 border-transparent bg-surface px-4 aria-pressed:border-ink aria-pressed:bg-tint aria-pressed:font-semibold";

export function Screen({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset disabled={busy} className="min-w-0">
      <div className="flex min-h-dvh flex-col">{children}</div>
    </fieldset>
  );
}
