import type { Answers, Question, Story, Product, PromiseLine } from "./types";
import questions from "./questions.json";
import characters from "./characters.json";
import sales from "./sales.json";
export { characters };
export const ruleVersion = "v1";
export const nickname = /^[가-힣]{1,8}$/;
export const talents = ["self", "express", "practical", "lead", "learn"];
export const forbidden =
  /곳|—|–|천재|영재|지능|성적|상극|점수|불행|사고(?!팔)|진단|장애|발달장애|나쁜 궁합|일주론|천간|십신|오행|비겁|식상|재성|관성|인성 점수|\p{Extended_Pictographic}/u;
export function names(raw: string) {
  const final = (raw.charCodeAt(raw.length - 1) - 44032) % 28 !== 0;
  return { name: raw + (final ? "이" : ""), call: raw + (final ? "아" : "야") };
}
export function guardian(id?: string) {
  return questions.guardian.options.find((o) => o.id === id)?.label ?? "보호자";
}
export function fill(a: Partial<Answers>) {
  const { name, call } = names(a.name || "아이");
  return (s: string) =>
    s
      .replaceAll("{아이}", name)
      .replaceAll("{아이야}", call)
      .replaceAll("{보호자}", guardian(a.guardian));
}
export function character(id: string) {
  return characters.find((c) => c.id === id)!;
}
export const common: Question[] = [
  { id: "guardian", type: "choice", ...questions.guardian },
  { id: "name", type: "name", ...questions.nickname },
  { id: "character", type: "birth", ...questions.childBirthday },
];
export function options(q: Question, a: Partial<Answers>) {
  return q.depends
    ? (q.choices?.[String(a[q.depends])] ?? [])
    : (q.options ?? []);
}
export function validAnswers(p: Product, a: Answers) {
  if (
    !a ||
    !nickname.test(a.name) ||
    a.sajuRuleVersion !== ruleVersion ||
    typeof a.timeKnown !== "boolean"
  )
    return false;
  const ranked = p.questions.some((q) => q.type === "time");
  const keys = new Set<string>([
    "sajuRuleVersion",
    "timeKnown",
    ...p.questions.map((q) => q.id),
  ]);
  if (ranked) {
    keys.add("talents");
    if (
      !Array.isArray(a.talents) ||
      a.talents.length !== 5 ||
      !talents.every((t) => a.talents!.includes(t))
    )
      return false;
  } else if (a.timeKnown) return false;
  return (
    Object.keys(a).every((key) => keys.has(key)) &&
    p.questions.every((q) => {
      const value = a[q.id];
      if (q.type === "birth")
        return typeof value === "string" && !!character(value);
      if (q.type !== "choice") return true;
      const selected = q.pick ? value : [value];
      return (
        Array.isArray(selected) &&
        selected.length === (q.pick ?? 1) &&
        new Set(selected).size === selected.length &&
        selected.every((id) => options(q, a).some((o) => o.id === id))
      );
    })
  );
}
type Recipe = {
  line: string;
  signs: string[];
  sections: Story["sections"];
  chapters: PromiseLine[];
};
export function define(
  id: Exclude<keyof typeof sales, "shared">,
  grobleId: string,
  steps: Question[],
  sample: Partial<Answers> & Pick<Answers, "name" | "guardian" | "character">,
  recipe: (a: Answers) => Recipe,
  extra: Product["landings"] = {},
): Product {
  const copy = sales[id];
  return {
    id,
    grobleId,
    slug: id,
    name: copy.name,
    version: "1",
    sales: copy,
    questions: steps,
    sample: { ...sample, timeKnown: false, sajuRuleVersion: ruleVersion },
    landings: {
      main: { title: copy.headline, description: copy.sub },
      ...extra,
    },
    compose(a) {
      const { line, signs, sections, chapters } = recipe(a);
      const child = character(a.character),
        parent = a.parentCharacter && character(a.parentCharacter);
      const text = fill(a);
      const body = parent ? [child.pairChild, parent.pairParent] : child.body;
      return {
        portrait: {
          character: child.id,
          tint: child.tint,
          name: names(a.name).name,
          ...(parent ? { parentCharacter: parent.id } : {}),
        },
        line: text(line),
        signs: signs.map(text),
        sections: [{ paragraphs: body }, ...sections].map((s) => ({
          ...(s.heading ? { heading: text(s.heading) } : {}),
          paragraphs: s.paragraphs.map(text),
        })),
        chapters: chapters.map((c) => ({
          ...c,
          title: text(c.title),
          line: text(c.line),
        })),
        heading: text(
          parent ? "이어지는 두 사람 이야기" : "이어지는 {아이} 이야기",
        ),
        unlock: text(copy.unlockCta),
        basis:
          "태어난 날의 글자 '" +
          child.stem +
          "'" +
          ((child.stem.charCodeAt(0) - 44032) % 28 ? "을 " : "를 ") +
          child.name +
          "에 빗대어 읽었어요. 날짜는 밤 12시에 바뀌는 것으로 봤어요." +
          (steps.some((q) => q.type === "time")
            ? " 태어난 날의 글자와 골라 주신 답을 함께 봤어요." +
              (a.timeKnown ? "" : " 태어난 시간 없이 여섯 글자로 봤어요.")
            : ""),
      };
    },
  };
}
