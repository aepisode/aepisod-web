import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { products } from "../src/products/registry";
import {
  validAnswers,
  names,
  guardian,
  characters,
  talents,
  forbidden,
  fill,
} from "../src/products/story";
import q from "../src/products/questions.json";
import type { Answers, Product } from "../src/products/types";
import { sampleBook, validateChapters } from "../src/integrations/text";
const [why, talent, together] = products;
const forms = [
  ["도윤", "도윤이", "도윤아"],
  ["봄", "봄이", "봄아"],
  ["하루", "하루", "하루야"],
  ["콩이", "콩이", "콩이야"],
];
test("별명과 보호자 조사, 무료 글 전수 검사", () => {
  const ranges = new Map<string, number[]>();
  function check(p: Product, values: Partial<Answers>) {
    const range = ranges.get(p.id) ?? [0, Infinity, 0, 0];
    for (const [name, display, call] of forms)
      for (const g of q.guardian.options) {
        const a = { ...p.sample, ...values, name, guardian: g.id };
        assert(validAnswers(p, a));
        assert.deepEqual(names(name), { name: display, call });
        assert.equal(guardian(g.id), g.label);
        assert.equal(
          fill(a)("{아이야}, {아이}가 {보호자}를"),
          call + ", " + display + "가 " + g.label + "를",
        );
        const s = p.compose(a);
        const fields = [
          s.line,
          ...s.sections.flatMap((v) => [
            ...(v.heading ? [v.heading] : []),
            ...v.paragraphs,
          ]),
          ...s.signs,
        ];
        assert.equal(s.signs.length, 3);
        assert.equal(s.portrait.name, display);
        const copy = [
          ...fields,
          s.heading,
          s.unlock,
          ...s.chapters.flatMap((c) => [c.line, c.title]),
        ];
        if (copy.some((t) => !t?.trim())) throw Error("빈 문장 " + p.id);
        const text = copy.join("\n");
        assert.doesNotMatch(text, /[{}]|undefined/);
        assert.doesNotMatch(text, forbidden);
        for (const who of [display, g.label])
          assert(
            !["은", "을", "이", "과"].some((particle) =>
              text.includes(who + particle),
            ),
            who,
          );
        assert(s.chapters.every((c, i) => c.n === i + 1));
        const length = fields.join("").length;
        range[0]++;
        range[1] = Math.min(range[1], length);
        range[2] = Math.max(range[2], length);
        if (length < 700 || length > 900) range[3]++;
      }
    ranges.set(p.id, range);
  }
  for (const { id: character } of characters) {
    for (const [concern, list] of Object.entries(q.why.situation.options))
      for (const { id: situation } of list)
        check(why, { character, concern, situation });
    const plays = q.talent.plays.options;
    for (const second of talents)
      for (const [i, one] of plays.entries())
        for (const two of plays.slice(i + 1))
          for (const { id: flow } of q.talent.flow.options) {
            const order = talents.filter((t) => t !== second);
            order.splice(1, 0, second);
            check(talent, {
              character,
              talents: order,
              plays: [one.id, two.id],
              flow,
            });
          }
    for (const { id: parentCharacter } of characters)
      for (const { id: moment } of q.together.moment.options)
        check(together, { character, parentCharacter, moment });
  }
  assert.deepEqual(
    Array.from(ranges.values(), (a) => a[0]),
    [3200, 112000, 8000],
  );
  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/copy.json", JSON.stringify(Object.fromEntries(ranges)));
});
test("견본 네 편의 번호·제목·형식·분량 검사와 본보기 베끼기 차단", () => {
  for (const id of ["why", "shy", "talent", "together"]) {
    const book = sampleBook(id),
      p = id === "shy" ? why : products.find((x) => x.id === id)!;
    const a = { ...p.sample, ...book.input };
    const expected = p.compose(a).chapters;
    const output = { chapters: book.chapters };
    assert.equal(validateChapters(output, expected, a).length, expected.length);
    assert.throws(() => validateChapters(output, expected, a, book.chapters));
    assert.throws(() =>
      validateChapters(output, expected, { ...a, name: "가나다라마바사" }),
    );
    assert.throws(() => validateChapters({ chapters: [] }, expected, a));
    for (const props of [
      { title: "틀림" },
      { n: 100 },
      { blocks: [] },
      { blocks: [{ type: "paragraph", text: "천재".repeat(100) }] },
      { blocks: [{ type: "paragraph", text: "긴글".repeat(2000) }] },
    ])
      assert.throws(() =>
        validateChapters(
          { chapters: [{ ...book.chapters[0], ...props }] },
          expected.slice(0, 1),
          a,
        ),
      );
  }
});
