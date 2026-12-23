import { generate } from "./generate";
import { checkCopy } from "./checks";
import type { Product } from "../types";
import { main } from "./landings/main";
import sample from "./sample.json";
// FIXTURE: 판매 문구, 질문, 결과와 가격은 확정된 상품이 아니다.
export const product: Product = {
  id: "little-mountain",
  slug: "little-mountain",
  version: "fixture-1",
  fixture: true,
  name: "우리 아이 마음 산책",
  tint: "sky",
  character: "mountain",
  layout: "reading",
  steps: { free: "free", paid: "full" },
  generate,
  checkCopy,
  aliases: ["mountain"],
  shareCard: {
    type: "card",
    title: "간직하고 싶은 한 문장",
    body: "작은 걸음도, 함께 걸으면 우리의 이야기가 돼요.",
  },
  questions: [
    {
      id: "nickname",
      type: "name",
      title: "아이를 뭐라고 부를까요?",
      description:
        "실명 대신 평소 부르는 별명도 좋아요. 20자까지 적을 수 있어요.",
    },
    {
      id: "birth",
      type: "birth",
      title: "아이가 태어난 날은요?",
      description:
        "양력 생일과 태어난 시간을 이 기기에서 여덟 글자로 바꿔요. 시간을 모르면 낮 12시로 계산해요.",
    },
    {
      id: "moment",
      type: "choice",
      title: "요즘 어떤 순간이 궁금한가요?",
      options: [
        "새로운 놀이를 만날 때",
        "친구와 함께 있을 때",
        "마음을 표현할 때",
        "아직 잘 모르겠어요",
      ],
    },
  ],
  landings: {
    main,
    together: {
      title: "아이의 마음을\n함께 읽는 시간",
      description: "오늘 함께 보낸 한 장면에서 이야기를 시작해 보세요.",
      canonical: true,
    },
  },
  paidTitles: [
    "아이에게 건네는 말",
    "함께 해 보는 작은 놀이",
    "간직하고 싶은 한 문장",
  ],
  sample,
};
