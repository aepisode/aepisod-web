export type Block = {
  type: "text" | "card";
  publicCard?: boolean;
  title: string;
  body: string;
};
export type Question = { id: string; title: string; description?: string } & (
  { type: "name" | "birth" } | { type: "choice"; options: string[] }
);
export type Portrait = {
  tint: "sky" | "mint" | "butter" | "apricot" | "pink" | "lilac";
  character: "mountain" | "sun" | "drop";
  name: string;
};
export type Product = Portrait & {
  id: string;
  slug: string;
  version: string;
  fixture: boolean;
  aliases?: string[];
  questions: Question[];
  landings: Record<
    string,
    { title: string; description: string; canonical?: boolean }
  >;
  sample: { title: string; body: string };
  layout: "reading";
  steps: { free: string; paid: string };
  paidTitles: string[];
  // Public card has no access to answers, email, or owner-only text.
  shareCard: Block & { type: "card" };
  generate: (
    answers: Record<string, string>,
    access: "free" | "paid",
  ) => Promise<Block[]>;
  checkCopy: (text: string) => boolean;
};
