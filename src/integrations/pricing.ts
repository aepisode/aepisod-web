import "server-only";
import type { Offer } from "@/server/types";
export const launch = {
  price: 14900,
  through: "2026-12-31T23:59:59+09:00",
  next: 29900,
};
const label = (ms: number) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  }).format(ms);
export function quote(
  row: { id: string; price_krw: number },
  now = process.env.NODE_ENV !== "production" &&
  process.env.AEPISOD_E2E === "1" &&
  process.env.AEPISOD_TEST_NOW
    ? Date.parse(process.env.AEPISOD_TEST_NOW)
    : Date.now(),
  config: { through?: string; next?: number } = launch,
): Offer {
  const end = Date.parse(config.through ?? "") + 1000;
  if (!Number.isFinite(end) || !config.next || config.next <= 0) return row;
  if (now >= end) return { ...row, price_krw: config.next };
  const percent = Math.floor(
    ((config.next - row.price_krw) * 100) / config.next,
  );
  if (percent <= 0) return row;
  return {
    ...row,
    promo: {
      percent,
      through: label(end - 1),
      from: label(end),
      next: config.next,
      last: now >= end - 86400000,
      refreshIn: (now >= end - 86400000 ? end : end - 86400000) - now,
    },
  };
}
