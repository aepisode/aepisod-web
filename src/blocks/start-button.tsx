"use client";

import { useHydrated } from "./use-hydrated";

// Clarity records anchor hrefs on the sales page, including the query.
// Keep the destination out of the recorded DOM and leave the document.
export function StartButton({ begin }: { begin: string }) {
  const ready = useHydrated();
  return (
    <button
      type="button"
      disabled={!ready}
      className="action"
      onClick={() => location.assign(begin)}
    >
      무료로 먼저 보기
    </button>
  );
}
