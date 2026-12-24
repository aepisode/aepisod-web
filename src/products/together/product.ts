import { character, common, define } from "../story";
import q from "../questions.json";
import chapters from "../chapters.json";
import data from "./content.json";
const book = chapters.together;
export const product = define(
  "together",
  "rCSq4q",
  [
    ...common,
    { type: "birth", id: "parentCharacter", ...q.parentBirthday },
    { type: "choice", id: "moment", ...q.together.moment },
  ],
  {
    name: "콩이",
    guardian: "dad",
    character: "gap",
    parentCharacter: "im",
    moment: "morning",
  },
  (a) => {
    const item = data.items.find(
      (i) =>
        i.child === character(a.character).element &&
        i.parent === character(a.parentCharacter!).element,
    )!;
    const key = a.moment as keyof typeof book.byMoment;
    const clash = item.clash[key];
    const moments = (["morning", "meal", "sleep", "endplay"] as const)
      .filter((m) => m !== key)
      .map((m) => book.otherMoments[m]);
    const heading =
      key === "none"
        ? "그래도 다르게 느끼는 순간"
        : "그런데 " + book.otherMoments[key] + "에는 왜 부딪힐까요?";
    return {
      line: clash.line,
      signs: item.signs,
      sections: [
        { heading: "두 사람이 잘 맞는 순간", paragraphs: [item.fit] },
        { heading, paragraphs: [clash.body] },
      ],
      chapters: [...book.common, book.byMoment[key]]
        .sort((a, b) => a.n - b.n)
        .map((c) => ({
          ...c,
          title: c.title.replace(
            /\{다른순간(\d)\}/,
            (_, n) => moments[Number(n) - 1],
          ),
        })),
    };
  },
);
