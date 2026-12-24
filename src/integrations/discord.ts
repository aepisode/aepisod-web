import "server-only";
import { assertLocal } from "@/server/errors";
import type { PaymentEvent } from "./payment";

export type Receipt = {
  name: string;
  source?: string;
  today: { count: number; amount: number };
};
const won = (n: number) => n.toLocaleString("ko-KR") + "원";
export function message(event: PaymentEvent, receipt: Receipt) {
  const { name, source, today } = receipt;
  if (event.type === "cancel")
    return "취소 요청 · " + name + " · " + won(event.amount);
  if (event.type === "refunded")
    return (
      "환불 완료 · " +
      name +
      " · " +
      won(event.refund) +
      (event.partial ? " · 일부 환불" : " · 전액 환불")
    );
  const clock = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(event.at));
  // Only registered campaign codes may appear in public channel text.
  const label =
    source &&
    ["google", "naver", "kakao", "instagram", "facebook", "meta"].includes(
      source,
    )
      ? " · " + source
      : "";
  return (
    "결제 완료 · " +
    name +
    " · " +
    won(event.amount) +
    "\n" +
    clock +
    " (한국)" +
    label +
    "\n오늘 " +
    today.count +
    "건 · " +
    won(today.amount)
  );
}
export function unlinkedMessage(amount: number) {
  return (
    "확인 필요 · " +
    won(amount) +
    " 결제를 신청과 연결하지 못했어요.\n사진은 신청 1시간 뒤 지워져요. 그로블 주문과 https://aepisod.com/admin/storybook 의 번호를 바로 비교해 주세요."
  );
}
export function rejectedMessage(amount: number) {
  return (
    "확인 필요 · " +
    won(amount) +
    " 결제를 접수하지 못했어요.\n두 번 결제했거나 신청 시간이 끝났을 수 있어요. 그로블 주문을 확인하고 환불해 주세요."
  );
}
export async function discord(content: string) {
  const target = process.env.DISCORD_PAYMENT_WEBHOOK_URL;
  if (!target) return;
  try {
    const url = new URL(target);
    const local =
      process.env.NODE_ENV === "test" &&
      url.hostname === "127.0.0.1" &&
      url.protocol === "http:";
    if (!local) {
      if (
        process.env.NODE_ENV !== "production" ||
        process.env.AEPISOD_E2E === "1"
      )
        return;
      if (
        url.origin !== "https://discord.com" ||
        !url.pathname.startsWith("/api/webhooks/")
      )
        throw Error();
    }
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(local ? 150 : 2500),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    });
    if (!response.ok) throw Error();
  } catch {
    console.error("디스코드 결제 알림을 보내지 못했습니다.");
  }
}

// Local checkout must never consult the webhook URL. Keep only the latest
// formatted message, without customer details, for the operator to check.
const demo = globalThis as typeof globalThis & { lastDiscordPreview?: string };
export function previewDiscord(content?: string) {
  assertLocal();
  if (content) demo.lastDiscordPreview = content;
  return demo.lastDiscordPreview;
}
