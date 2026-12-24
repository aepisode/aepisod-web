import "server-only";
import type { Portrait } from "@/products/types";
import stickerChart from "./content/sticker-chart.json";
import dailyPlanner from "./content/daily-planner.json";
import vacationPlanner from "./content/vacation-planner.json";
import emotionCards from "./content/emotion-cards.json";
import coloring from "./content/coloring.json";
import hiddenPictures from "./content/hidden-pictures.json";
import maze from "./content/maze.json";
import lineTracing from "./content/line-tracing.json";
import hangulTracing from "./content/hangul-tracing.json";
import numberTracing from "./content/number-tracing.json";
import alphabetTracing from "./content/alphabet-tracing.json";
import dictation from "./content/dictation.json";
import multiplicationTable from "./content/multiplication-table.json";
import readingLog from "./content/reading-log.json";
import nameTags from "./content/name-tags.json";
import schoolEntryAge from "./content/school-entry-age.json";
import schoolSupplies from "./content/school-supplies.json";
import schoolGifts from "./content/school-gifts.json";
import congratulationMessages from "./content/congratulation-messages.json";
import kindergartenSupplies from "./content/kindergarten-supplies.json";
import birthdayFavors from "./content/birthday-favors.json";
import graduationGifts from "./content/graduation-gifts.json";
import englishKindergartenCost from "./content/english-kindergarten-cost.json";
import toothbrushing from "./content/toothbrushing.json";
import pickyEating from "./content/picky-eating.json";
import daycareRefusal from "./content/daycare-refusal.json";
import nailBiting from "./content/nail-biting.json";
import bedtime from "./content/bedtime.json";
import temperament from "./content/temperament.json";
import learnHangul from "./content/learn-hangul.json";
import workbooks from "./content/workbooks.json";
import pictureBooks from "./content/picture-books.json";
import averageHeight from "./content/average-height.json";
import giftsByAge from "./content/gifts-by-age.json";
import boardGames from "./content/board-games.json";
import riddles from "./content/riddles.json";
import nonsenseQuiz from "./content/nonsense-quiz.json";
import bedtimeStories from "./content/bedtime-stories.json";
import aiStorybook from "./content/ai-storybook.json";
export const collectionPublished = "2026-12-24";
export const collections = {
  print: {
    label: "무료 도안",
    title: "무료 도안 | 색칠공부, 미로찾기, 칭찬스티커판 프린트",
    h1: "아이 이름을 넣는 무료 도안",
    description:
      "칭찬스티커판, 색칠공부, 미로찾기, 숨은그림찾기, 한글 따라쓰기 도안을 무료로 뽑아 보세요. 이름을 적으면 도안에 아이 이름이 들어가요. 모두 A4 크기예요.",
  },
  guide: {
    label: "육아 글",
    title: "4~7세 육아 글 | 입학 준비, 습관, 배움, 선물",
    h1: "4~7세 엄마가 자주 묻는 것들",
    description:
      "초등 입학 준비, 유치원 생활, 습관과 마음, 배움과 선물까지. 4~7세 아이를 키우며 자주 묻는 질문에 짧게 답하고 출처를 적었어요.",
  },
};
export type Section = keyof typeof collections;
export type Article = typeof stickerChart & {
  stories?: typeof bedtimeStories.stories;
  items?: typeof riddles.items;
  modified?: string;
};
type Group = {
  section: Section;
  name: string;
  color: Portrait["tint"];
  articles: Article[];
};
export const groups: Group[] = [
  {
    section: "print",
    name: "습관과 계획",
    color: "butter",
    articles: [stickerChart, dailyPlanner, vacationPlanner, emotionCards],
  },
  {
    section: "print",
    name: "놀이",
    color: "mint",
    articles: [coloring, hiddenPictures, maze],
  },
  {
    section: "print",
    name: "쓰기와 셈",
    color: "sky",
    articles: [
      lineTracing,
      hangulTracing,
      numberTracing,
      alphabetTracing,
      dictation,
      multiplicationTable,
    ],
  },
  {
    section: "print",
    name: "독서와 준비물",
    color: "pink",
    articles: [readingLog, nameTags],
  },
  {
    section: "guide",
    name: "초등 입학",
    color: "butter",
    articles: [
      schoolEntryAge,
      schoolSupplies,
      schoolGifts,
      congratulationMessages,
    ],
  },
  {
    section: "guide",
    name: "유치원",
    color: "apricot",
    articles: [
      kindergartenSupplies,
      birthdayFavors,
      graduationGifts,
      englishKindergartenCost,
    ],
  },
  {
    section: "guide",
    name: "습관과 마음",
    color: "lilac",
    articles: [
      toothbrushing,
      pickyEating,
      daycareRefusal,
      nailBiting,
      bedtime,
      temperament,
    ],
  },
  {
    section: "guide",
    name: "배움과 성장",
    color: "sky",
    articles: [learnHangul, workbooks, pictureBooks, averageHeight],
  },
  {
    section: "guide",
    name: "선물과 놀이",
    color: "pink",
    articles: [giftsByAge, boardGames, riddles, nonsenseQuiz],
  },
  {
    section: "guide",
    name: "동화",
    color: "mint",
    articles: [bedtimeStories, aiStorybook],
  },
];
export const articles = groups.flatMap((group) => group.articles);
export function articlePath(article: Article) {
  return `/${article.section}/${article.slug}`;
}
export function entries(section: Section) {
  return articles.filter((article) => article.section === section);
}
export function modified(article: Article) {
  return article.modified ?? article.published;
}
export function collectionDate(section: Section) {
  return entries(section).map(modified).sort().at(-1)!;
}
