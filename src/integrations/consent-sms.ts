import "server-only";
import { assertLocal, invalid } from "@/server/errors";
import { validPhone } from "@/products/storybook/product";

export function consentText(productName: string) {
  return (
    "[애피소드] " +
    productName +
    " 신청을 위해 보호자께서 아이 정보와 가족사진 수집·이용에 동의하셨음을 확인했습니다. 답장은 필요하지 않습니다."
  );
}
// A provider can replace the manual dispatch here. Never infer delivery from payment.
export function notifyConsent(phone: string, productName: string) {
  if (!validPhone(phone)) throw invalid();
  const body = consentText(productName);
  if (process.env.NODE_ENV === "production" || !process.env.AEPISOD_MOCK_SMS)
    return { body, result: "pending" as const };
  assertLocal();
  return {
    body,
    result:
      process.env.AEPISOD_MOCK_SMS === "fail"
        ? ("failed" as const)
        : ("sent" as const),
  };
}
