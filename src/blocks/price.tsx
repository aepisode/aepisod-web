"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Offer } from "@/server/types";
import { won } from "./common";

export function PriceClock({ price }: { price: Offer }) {
  const router = useRouter();
  useEffect(() => {
    if (!price.promo) return;
    const update = () => router.refresh();
    const visible = () => {
      if (!document.hidden) update();
    };
    const timer = setTimeout(
      update,
      Math.min(price.promo.refreshIn, 2147483647),
    );
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", visible);
    };
  }, [price, router]);
  return null;
}
export function Price({
  price,
  place = "sale",
}: {
  price: Offer;
  place?: "sale" | "free" | "checkout";
}) {
  const { promo } = price;
  const lead = promo?.last
    ? "오늘까지"
    : place === "free"
      ? "지금 열면"
      : "출시 기념";
  return (
    <div className="tabular-nums">
      <p className="text-heading">
        {promo && (
          <span className={place === "sale" ? "block text-label" : ""}>
            {lead} {promo.percent}% 할인{" "}
          </span>
        )}
        {won(price.price_krw)}
      </p>
      {promo && (
        <p className="text-label text-ink-sub">
          {place === "free"
            ? promo.from + "부터는 " + won(promo.next) + "이에요"
            : promo.through +
              "까지 · " +
              promo.from +
              "부터 " +
              won(promo.next)}
        </p>
      )}
    </div>
  );
}
