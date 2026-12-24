import { common, define } from "../story";
import q from "../questions.json";
import chapters from "../chapters.json";
import sales from "../sales.json";
import stubborn from "./stubborn.json";
import shy from "./shy.json";
import slow from "./slow.json";
import sibling from "./sibling.json";
import newclass from "./newclass.json";

const book = chapters.why;
const { concern, situation } = q.why;
export const product = define(
  "why",
  "HRJCMr",
  [
    { type: "choice", id: "concern", ...concern },
    {
      type: "choice",
      id: "situation",
      title: situation.title,
      choices: situation.options,
      depends: "concern",
    },
    ...common,
  ],
  {
    name: "콩이",
    guardian: "mom",
    character: "gap",
    concern: "stubborn",
    situation: "leaving",
  },
  (a) => {
    const key = a.concern as keyof typeof situation.options;
    const entry = [stubborn, shy, slow, sibling, newclass]
      .find((d) => d.concern === key)!
      .items.find((i) => i.character === a.character)!;
    const label = situation.options[key].find(
      (o) => o.id === a.situation,
    )!.label;
    const scene = (entry.scenes as Record<string, string>)[a.situation!];
    return {
      line: entry.line,
      signs: entry.signs,
      sections: [
        {
          heading: "그런데 왜 " + label + " 그럴까요?",
          paragraphs: [scene, entry.reason],
        },
      ],
      chapters: [
        book.byConcern[key],
        book.bySituation[
          (key + "." + a.situation) as keyof typeof book.bySituation
        ],
        ...book.common,
      ],
    };
  },
  Object.fromEntries(
    Object.entries(sales.why.intros).map(([id, s]) => [
      id,
      {
        title: s.headline,
        description: s.sub,
        canonical: true,
        defaults: { concern: id },
      },
    ]),
  ),
);
