export type Answers = {
  name: string;
  guardian: string;
  character: string;
  timeKnown: boolean;
  sajuRuleVersion: string;
  concern?: string;
  situation?: string;
  moment?: string;
  parentCharacter?: string;
  plays?: string[];
  flow?: string;
  talents?: string[];
};
export type Option = { id: string; label: string };
export type Question = {
  id: keyof Answers;
  title: string;
  help?: string;
  placeholder?: string;
  type: "name" | "birth" | "time" | "choice";
  options?: Option[];
  pick?: number;
  choices?: Record<string, Option[]>;
  depends?: keyof Answers;
};
export type Portrait = {
  tint: string;
  character: string;
  parentCharacter?: string;
  name: string;
};
export type CardData = { portrait: Portrait; line: string };
export type PromiseLine = {
  n: number;
  id: string;
  title: string;
  line: string;
};
export type Block =
  | { type: "paragraph" | "subheading"; text: string }
  | { type: "action"; text: string; label: string }
  | { type: "list" | "steps"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "share" | "letter" | "card" | "dialogue"; lines: string[] };
export type Chapter = Omit<PromiseLine, "line"> & { blocks: Block[] };
export type Story = CardData & {
  sections: { heading?: string; paragraphs: string[] }[];
  signs: string[];
  chapters: PromiseLine[];
  heading: string;
  unlock: string;
  basis: string;
};
export type Product = {
  grobleId: string;
  id: string;
  slug: string;
  version: string;
  aliases?: string[];
  name: string;
  questions: Question[];
  landings: Record<
    string,
    {
      title: string;
      description: string;
      canonical?: boolean;
      defaults?: Partial<Answers>;
    }
  >;
  sales: {
    startCta: string;
    listTitle: string;
    benefits: string[];
    sampleChapter: number;
    unlockCta: string;
  };
  sample: Answers;
  compose: (a: Answers) => Story;
};
export type Source = {
  product: string;
  landing: string;
  source: Record<string, string>;
};
export type ConsentCopy = {
  intro: string;
  instructions: string;
  items: { title: string; body: string }[];
  notice: string;
  image: string;
  version: string;
};
