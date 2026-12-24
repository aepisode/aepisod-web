import "server-only";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { assertLocal } from "@/server/errors";
import type {
  Answers,
  Chapter,
  Product,
  Story,
  PromiseLine,
} from "@/products/types";
import { character, guardian, names, forbidden } from "@/products/story";

export const textReady = false;
export const settings = {
  model: "local-sample",
  batch: 4,
  limit: 10000,
  timeout: 30000,
};
const nonempty = z.string().trim().min(1).max(1200);
const lines = z.array(nonempty).min(1).max(40);
const block = z.union([
  z.strictObject({ type: z.enum(["paragraph", "subheading"]), text: nonempty }),
  z.strictObject({
    type: z.literal("action"),
    label: nonempty,
    text: nonempty,
  }),
  z.strictObject({ type: z.enum(["list", "steps"]), items: lines }),
  z.strictObject({
    type: z.enum(["share", "dialogue", "card", "letter"]),
    lines,
  }),
  z
    .strictObject({
      type: z.literal("table"),
      head: lines,
      rows: z.array(lines).min(1).max(40),
    })
    .refine((t) => t.rows.every((r) => r.length === t.head.length)),
]);
const output = z.strictObject({
  chapters: z
    .array(
      z.strictObject({
        n: z.int(),
        id: nonempty,
        title: nonempty,
        blocks: z.array(block).min(1).max(60),
      }),
    )
    .min(1),
});
const plan = z.strictObject({
  chapters: z.array(
    z.strictObject({
      n: z.int(),
      scene: nonempty,
      props: lines.max(3),
      point: nonempty,
      promise: nonempty,
    }),
  ),
});
export type Plan = z.infer<typeof plan>["chapters"];
export type TextRequest = {
  product: string;
  answers: Answers;
  guardian: string;
  name: string;
  call: string;
  cast: { name: string; trait: string }[];
  free: Story;
  outline: PromiseLine[];
  plan: Plan;
  batch: PromiseLine[];
  attempt: number;
  reason?: string;
};
export type TextEngine = (
  input: TextRequest,
  signal: AbortSignal,
) => Promise<unknown>;

export function sampleBook(id: string): {
  input: Answers;
  chapters: Chapter[];
} {
  if (!/^[a-z-]+$/.test(id)) throw Error();
  return JSON.parse(
    readFileSync(".local/editorial/samples/" + id + ".json", "utf8"),
  );
}
export function writingInput(p: Product, answers: Answers, free: Story) {
  return {
    product: p.id,
    answers,
    guardian: guardian(answers.guardian),
    ...names(answers.name),
    cast: [answers.character, answers.parentCharacter]
      .filter(Boolean)
      .map((id) => {
        const { name, trait } = character(id!);
        return { name, trait };
      }),
    free,
    outline: free.chapters,
  };
}
export function textEngine(): TextEngine {
  return localText();
}
export function localText(mode = process.env.AEPISOD_TEXT): TextEngine {
  return async ({ product, outline, batch, attempt }, signal) => {
    assertLocal();
    const sample = sampleBook(product);
    if (!batch.length)
      return {
        chapters: outline.map(({ n, line }) => ({
          n,
          scene: sample.chapters[n - 1].title,
          props: ["견본 " + n],
          point: line,
          promise: line,
        })),
      };
    if (mode === "slow")
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 2500);
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(Error());
          },
          { once: true },
        );
      });
    if (batch[0].n === settings.batch + 1) {
      if (mode === "fail" || (mode === "partial" && attempt === 1))
        throw Error();
      if (mode === "malformed" && attempt === 1) return { chapters: [] };
    }
    return { chapters: sample.chapters.slice(batch[0].n - 1, batch.at(-1)!.n) };
  };
}
function body(chapters: Chapter[]) {
  return chapters
    .flatMap((c) =>
      c.blocks.flatMap((b) =>
        "lines" in b
          ? b.lines
          : "items" in b
            ? b.items
            : "rows" in b
              ? [...b.head, ...b.rows.flat()]
              : [b.text],
      ),
    )
    .join("\n");
}
export function validateChapters(
  raw: unknown,
  expected: PromiseLine[],
  a: Answers,
  examples: Chapter[] = [],
) {
  const { chapters } = output.parse(raw);
  if (chapters.length !== expected.length) throw Error();
  const text = body(chapters);
  if (
    text.length > settings.limit ||
    !text.includes(names(a.name).name) ||
    forbidden.test(JSON.stringify(chapters)) ||
    /[{}]/.test(text)
  )
    throw Error();
  for (const [i, c] of chapters.entries()) {
    const e = expected[i];
    if (
      c.id !== e.id ||
      c.n !== e.n ||
      c.title !== e.title ||
      body([c]).length < 30
    )
      throw Error();
    for (const b of c.blocks)
      if (b.type === "dialogue")
        for (const l of b.lines) {
          const speaker = l.match(/^([^:]+):/u)?.[1]?.replace(/\([^)]*\)$/, "");
          if (
            speaker &&
            ![
              guardian(a.guardian),
              names(a.name).name,
              "아이",
              "보호자",
            ].includes(speaker)
          )
            throw Error();
        }
  }
  if (examples.length) {
    const source = body(examples);
    for (let i = 0; i + 21 <= text.length; i++)
      if (source.includes(text.slice(i, i + 21))) throw Error();
  }
  return chapters;
}
export async function generate(
  engine: TextEngine,
  input: TextRequest,
  p: Product,
  sample: boolean,
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([
      engine(input, controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(Error());
        }, settings.timeout);
      }),
    ]);
    if (!input.batch.length) {
      const scenes = plan.parse(raw).chapters;
      if (
        scenes.length !== input.outline.length ||
        scenes.some((s, i) => s.n !== i + 1) ||
        new Set(scenes.map((s) => s.scene)).size !== scenes.length
      )
        throw Error();
      return scenes;
    }
    // A local book has its own names and promises. Never label it as the buyer's writing.
    const a = sample ? p.sample : input.answers;
    const expected = sample
      ? p.compose(a).chapters.slice(input.batch[0].n - 1, input.batch.at(-1)!.n)
      : input.batch;
    return validateChapters(
      raw,
      expected,
      a,
      sample ? [] : sampleBook(p.id).chapters,
    );
  } finally {
    clearTimeout(timer);
  }
}
export function completeText(chapters: Chapter[], a: Answers) {
  const text = body(chapters);
  return (
    text.length <= settings.limit &&
    text.includes(guardian(a.guardian)) &&
    text.includes(names(a.name).name)
  );
}
