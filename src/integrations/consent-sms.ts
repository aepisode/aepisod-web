import "server-only";
import { assertLocal, invalid } from "@/server/errors";
import { validPhone } from "@/products/storybook/product";

// A local notification, never a challenge. Do not log or retain a second
// copy of the recipient, or pass the phone number to an external provider.
export function notifyConsent(phone: string, productName: string) {
  assertLocal();
  if (!validPhone(phone)) throw invalid();
  return {
    body:
      "[애피소드] " +
      productName +
      " 신청에 필요한 아이 정보 및 가족사진 이용과 해외 AI 전송에 동의하신 것을 확인했습니다.",
    result:
      process.env.AEPISOD_MOCK_SMS === "fail"
        ? ("failed" as const)
        : ("sent" as const),
  };
}
