import type { Block } from "../types";
// FIXTURE ENGINE: 로컬 가짜 생성기. 실제 성격 분석이나 운세가 아니다.
export async function generate(
  answers: Record<string, string>,
  access: "free" | "paid",
): Promise<Block[]> {
  if (access === "free")
    return [
      {
        type: "text",
        title: `${answers.nickname}의 작은 걸음을 바라봐요`,
        body: `“${answers.moment}”라고 하셨죠. 오늘은 아이가 무엇을 먼저 살펴보는지 잠깐 기다려 주세요. 아이의 속도를 알아가는 일은 작은 관찰에서 시작돼요.`,
      },
    ];
  return [
    {
      type: "text",
      title: "아이에게 건네는 말",
      body: "“지금 어떤 마음이야? 천천히 말해도 괜찮아.” 답을 서두르지 않고 옆에 머무는 시간을 만들어 보세요.",
    },
    {
      type: "text",
      title: "함께 해 보는 작은 놀이",
      body: "서로 오늘 눈에 들어온 것 하나를 골라 소개해 보세요. 같은 장소에서도 서로 다른 장면을 발견할 수 있어요.",
    },
  ];
}
