export const book = {
  id: "storybook",
  grobleId: "pcum39",
  price: 4900,
  consent: "storybook-2026-12-24-v1",
  delivery: "결제한 뒤 24시간 안에 이메일로 보내 드려요.",
  erasure: "동화를 끝까지 만들지 않으면 1시간 안에 지워요.",
  steps: ["이야기 고르기", "아이 정보", "가족사진"],
  choices: [
    {
      title: "해님을 깨우러 가요",
      description: "새해 첫 해가 늦잠을 자요. 용감한 아이 이야기",
      image: "/storybook/1.webp",
    },
    {
      title: "떡국 먹으러 온 호랑이",
      description: "호랑이 손님이 찾아와요. 다정한 아이 이야기",
      image: "/storybook/2.webp",
    },
    {
      title: "눈사람의 새해 소원",
      description: "눈사람이 소원을 빌어요. 마음이 따뜻한 아이 이야기",
      image: "/storybook/3.webp",
    },
  ],
  agreements: [
    [
      "아이의 법정대리인이에요",
      "사진 속 가족에게도 동의를 받았어요. 결제 뒤 담당자가 문자로 보호자 동의를 확인해요.",
    ],
    [
      "개인정보 수집·이용에 동의해요",
      "동화 제작과 전달에 이름, 나이, 가족, 추억, 이메일과 사진을 써요. 결제하면 사진은 발송 7일 뒤, 답과 동화는 결제 1년 뒤 지워요.",
    ],
    [
      "해외 AI 전송에 동의해요",
      "가족 그림 제작에 사진과 인물 설명을 쓰는 데 동의해요. 이 모의 주문에서는 해외로 보내지 않아요.",
    ],
  ],
} as const;

export type Details = {
  story: number;
  name: string;
  age: number;
  family: string;
  memory: string;
  email: string;
};
export type Draft = {
  id: string;
  name: string;
  story: number;
  photos: number;
  expires: number;
  amount: number;
  paid: boolean;
};
export function topic(name: string) {
  return (
    name + ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? "은" : "는")
  );
}
export type Submission = Details & {
  requestKey: string;
  version: string;
  guardian: boolean;
  collection: boolean;
  overseas: boolean;
  labels: string[];
};
