"use client";
import { useState, useSyncExternalStore } from "react";
import { setVisitsOff, visitsOff } from "@/app/visit-preference";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

export function VisitSwitch() {
  // 서버에서는 이 브라우저의 설정을 모르므로 버튼을 잠가 둔다.
  const off = useSyncExternalStore<boolean | undefined>(
    subscribe,
    visitsOff,
    () => undefined,
  );
  const [failed, setFailed] = useState(false);
  function change(next: boolean) {
    setFailed(!setVisitsOff(next));
    for (const listener of listeners) listener();
  }
  return (
    <div className="mt-4">
      <p role="status" className="min-h-6 text-body">
        {off === undefined
          ? ""
          : off
            ? "이 브라우저에서 방문 분석을 껐어요. 분석 쿠키도 지웠어요."
            : "이 브라우저에서 방문 분석이 켜져 있어요."}
      </p>
      <button
        type="button"
        disabled={off === undefined}
        className={"action mt-4" + (off ? " secondary" : "")}
        onClick={() => change(!off)}
      >
        {off ? "방문 분석 다시 켜기" : "방문 분석 끄기"}
      </button>
      {failed && (
        <p className="error" role="alert">
          이 브라우저에서는 설정을 저장하지 못했어요. 브라우저 설정에서 쿠키와
          사이트 데이터를 차단해 주세요.
        </p>
      )}
    </div>
  );
}
