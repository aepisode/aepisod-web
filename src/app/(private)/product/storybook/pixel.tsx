"use client";
import { useEffect } from "react";
// Never load a third-party script into the form or send the document URL.
function signal(id: string, event: "PageView" | "Purchase") {
  const data = new URLSearchParams({ id, ev: event, noscript: "1" });
  if (event === "Purchase") {
    data.set("cd[value]", "4900");
    data.set("cd[currency]", "KRW");
  }
  void fetch("https://www.facebook.com/tr/?" + data, {
    mode: "no-cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    keepalive: true,
  }).catch(() => {});
}
export function Measurement({ pixel }: { pixel: string }) {
  return (
    <label className="mx-5 flex min-h-11 items-center gap-2 text-caption text-ink-sub">
      <input
        type="checkbox"
        onChange={(e) => {
          try {
            if (e.target.checked) {
              sessionStorage.setItem("ae-book-measure", pixel);
              signal(pixel, "PageView");
            } else sessionStorage.removeItem("ae-book-measure");
          } catch {}
        }}
      />
      선택 · Meta에 방문과 구매 여부 알리기
    </label>
  );
}
export function Purchase({ pixel, id }: { pixel?: string; id: string }) {
  useEffect(() => {
    try {
      if (
        !pixel ||
        sessionStorage.getItem("ae-book-measure") !== pixel ||
        sessionStorage.getItem("ae-book-done") === id
      )
        return;
      sessionStorage.setItem("ae-book-done", id);
      sessionStorage.removeItem("ae-book-measure");
      signal(pixel, "Purchase");
    } catch {}
  }, [pixel, id]);
  return null;
}
