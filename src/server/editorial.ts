import "server-only";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
const root = ".local/editorial/legal/";
function read(name: string) {
  const path = root + name + ".md";
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}
export const documents = {
  privacy: read("privacy"),
  terms: read("terms"),
  refund: read("refund"),
};
const copy = read("consent");
const texts = [...Object.values(documents), copy];
export const legalReady = texts.every(
  (t) =>
    t.trim() &&
    !/초안|\[(?!필수(?:·해당 상품만)?\]| \])[^\]]+\]/.test(
      t.replace(/\[[^\]]+\]\(https?:[^)]+\)/g, ""),
    ),
);
const [, intro = "", checkout = "", notice = "", image = ""] = copy
  .split(/^## .*\n/gm)
  .map((s) => s.trim());
const [instructions, ...items] = checkout.split(/^- \[ \] /gm);
export const consent = {
  intro,
  instructions: instructions.trim(),
  notice,
  image,
  version: createHash("sha256").update(texts.join("\n")).digest("hex"),
  items: items.map((s) => {
    const [title, ...body] = s.trim().split("\n");
    return { title: title.replaceAll("**", ""), body: body.join("\n").trim() };
  }),
};
