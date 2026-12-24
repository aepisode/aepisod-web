import { product as why } from "./why/product";
import { product as talent } from "./talent/product";
import { product as together } from "./together/product";
import { validAnswers } from "./story";
import type { Product } from "./types";
export const products: Product[] = [why, talent, together];
export const getProduct = (id: string) => products.find((p) => p.id === id);
export const bySlug = (slug: string) =>
  products.find((p) => p.slug === slug || p.aliases?.includes(slug));
export function validateRegistry(items: Product[] = products) {
  const paths = new Set<string>(),
    ids = new Set<string>();
  const valid = /^[a-z][a-z0-9-]*$/;
  for (const p of items) {
    if (!valid.test(p.id) || ids.has(p.id))
      throw new Error("Invalid or duplicate product id");
    ids.add(p.id);
    for (const path of [p.slug, ...(p.aliases ?? [])]) {
      if (!valid.test(path) || paths.has(path))
        throw new Error("Invalid or duplicate product path");
      paths.add(path);
    }
    if (!p.landings.main || p.landings.start)
      throw new Error("Reserved landing path");
    for (const key of Object.keys(p.landings))
      if (!valid.test(key)) throw new Error("Invalid landing");
    if (
      !p.questions.length ||
      new Set(p.questions.map((q) => q.id)).size !== p.questions.length ||
      p.questions.some(
        (q) =>
          !/^[a-z][a-zA-Z]*$/.test(q.id) ||
          (q.type === "choice" && !q.options?.length && !q.choices),
      )
    )
      throw new Error("Invalid questions");
    if (!validAnswers(p, p.sample) || !p.compose(p.sample).chapters.length)
      throw new Error("Invalid steps or copy");
  }
}
validateRegistry();
