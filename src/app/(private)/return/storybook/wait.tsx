"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { arriveBook } from "@/features/storybook/actions";
export function Wait({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    void arriveBook(id).catch(() => {});
  }, [id]);
  useEffect(() => {
    // Groble retries a missed notice after 1, 5 and 30 minutes.
    let timer: ReturnType<typeof setTimeout>;
    let n = 0;
    const wait = () => {
      timer = setTimeout(
        () => {
          router.refresh();
          wait();
        },
        ++n <= 12 ? 5000 : 30000,
      );
    };
    wait();
    return () => clearTimeout(timer);
  }, [router]);
  return (
    <button className="action mt-6" onClick={() => router.refresh()}>
      다시 확인하기
    </button>
  );
}
