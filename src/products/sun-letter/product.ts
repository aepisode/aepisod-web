import type { Product } from "../types";
import { main } from "./landings/main";
import { generate } from "./generate";
import { checkCopy } from "./checks";
import sample from "./sample.json";

// FIXTURE: 두 번째 임시 상품. 문구·가격 미확정.
export const product: Product = {
  id: "sun-letter",
  slug: "bedtime",
  name: "우리 아이 밤편지",
  fixture: true,
  version: "fixture-1",
  character: "sun",
  tint: "butter",
  layout: "reading",
  landings: { main },
  sample,
  generate,
  checkCopy,
  steps: { free: "opening", paid: "letter" },
  questions: [
    {
      id: "nickname",
      type: "name",
      title: "누구에게 편지를 쓸까요?",
      description: "아이의 별명을 20자 안으로 적어 주세요.",
    },
    {
      id: "scene",
      type: "choice",
      title: "오늘 어떤 순간을 간직할까요?",
      options: [
        "둘이서 마주 보고 웃은 순간",
        "혼자서 신발을 신은 순간",
        "내 손을 꼭 잡은 순간",
        "포근하게 안긴 순간",
      ],
    },
  ],
  paidTitles: ["이불 속에서 읽는 편지", "불을 끄기 전에", "함께 간직할 한 줄"],
  shareCard: {
    type: "card",
    title: "함께 간직할 한 줄",
    body: "네가 잠든 뒤에도 오늘의 웃음은 내 곁에 오래 남아.",
  },
};
