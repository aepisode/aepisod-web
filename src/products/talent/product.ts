import { common, define } from "../story";
import q from "../questions.json";
import chapters from "../chapters.json";
import data from "./content.json";
export const product = define(
  "talent",
  "WsVCvT",
  [
    ...common,
    { type: "time", id: "timeKnown", ...q.childTime },
    { type: "choice", id: "plays", ...q.talent.plays },
    { type: "choice", id: "flow", ...q.talent.flow },
  ],
  {
    name: "도토리",
    guardian: "mom",
    character: "jeong",
    plays: ["blocks", "drawing"],
    flow: "alone",
    talents: ["express", "learn", "self", "practical", "lead"],
  },
  (a) => {
    const item = data.items.find((i) => i.talent === a.talents![1])!;
    return {
      line: item.line,
      signs: item.signs,
      sections: [
        {
          heading: "두 번째 재능, " + item.name,
          paragraphs: [
            item.intro,
            ...a.plays!.map((k) => item.plays[k as keyof typeof item.plays]),
            item.flows[a.flow as keyof typeof item.flows],
          ],
        },
      ],
      chapters: chapters.talent.common,
    };
  },
);
