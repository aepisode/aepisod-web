"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export function Wait() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const timer = setInterval(() => {
      router.refresh();
      if (++n === 12) clearInterval(timer);
    }, 5000);
    return () => clearInterval(timer);
  }, [router]);
  return (
    <button className="action mt-6" onClick={() => router.refresh()}>
      다시 확인하기
    </button>
  );
}
