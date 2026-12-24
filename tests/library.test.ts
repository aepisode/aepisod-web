import { test } from "node:test";
import assert from "node:assert/strict";
import { expired, entryPath } from "../src/library/publication";
import { drawSheets } from "../src/library/sheets";

test("한국 시각 자정부터 입학 나이 글 하나만 만료된다", () => {
  const midnight = Date.parse("2026-12-31T15:00:00Z");
  assert.equal(expired(entryPath, midnight - 1), false);
  assert.equal(expired(entryPath, midnight), true);
  assert.equal(expired("/guide/school-supplies", midnight), false);
});

test("이름은 SVG의 글자로만 쓰고 다른 도안 요청에는 남지 않는다", () => {
  const svg = drawSheets("hangul-tracing", '<a>"&')[0].svg;
  assert(!svg.includes("<a>"));
  assert(svg.includes("&lt;a&gt;&quot;&amp;"));
  const clean = drawSheets("hangul-tracing")[0].svg;
  assert.equal(clean, drawSheets("hangul-tracing", "  ")[0].svg);
  assert(clean.includes("우리 아이의 이름 쓰기"));
  assert(!clean.includes("&lt;a&gt;"));
});
