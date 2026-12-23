import type { Block } from "../types";

// 로컬 검증용 예문
export async function generate(
  answers: Record<string, string>,
  access: "free" | "paid",
): Promise<Block[]> {
  if (access === "free")
    return [
      {
        type: "text",
        title: answers.nickname + "에게 보내는 밤편지",
        body:
          "오늘 하루 중에 “" +
          answers.scene +
          "”이 오래 남았어. 눈을 감고 그때로 잠깐 돌아가 볼까?",
      },
    ];
  return [
    {
      type: "text",
      title: "이불 속에서 읽는 편지",
      body: "네가 쏙 들어오면 이불이 작은 언덕처럼 봉긋해져. 오늘은 그 곁에 나도 누워서 네 이야기를 조금 더 듣고 싶어.",
    },
    {
      type: "text",
      title: "불을 끄기 전에",
      body: "“오늘을 그림 한 장으로 그리면 어떤 색을 제일 먼저 꺼낼까?” 하고 물어보세요. 대답 대신 하품이 나와도 좋아요.",
    },
  ];
}
