import "server-only";

import { legalReady } from "./editorial";
import { paymentReady, guardianReady } from "@/integrations/payment";
import { emailReady } from "@/integrations/email";
import { textReady } from "@/integrations/text";
// 실제 결제·메일 연결과 상품 검수가 끝난 뒤에만 이 한 곳에서 공개한다.
const productionSalesReady = false;
export const productsOpen =
  (process.env.NODE_ENV !== "production" &&
    process.env.AEPISOD_DB !== "remote") ||
  (productionSalesReady &&
    legalReady &&
    guardianReady &&
    paymentReady &&
    emailReady &&
    textReady);

export const publicOrigin = "https://aepisod.com";

// Next가 Origin과 전달 호스트를 대조한다. 누락된 Origin, 프로토콜,
// 신뢰하지 않는 Host로 들어온 요청도 허용하지 않는다.
export function trustedOrigin(host: string | null, origin: string | null) {
  if (process.env.NODE_ENV === "production")
    return host === "aepisod.com" && origin === publicOrigin;
  return (
    !!host &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    origin === "http://" + host
  );
}

export { storyHost, localStory } from "@/integrations/storybook-config";
