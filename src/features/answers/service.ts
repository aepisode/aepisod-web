import "server-only";
import type { Question, Product } from "@/products/types";
import { getProduct } from "@/products/registry";
import { campaign } from "@/products/source";
import { transaction } from "@/server/db";
import { FlowError, invalid, uuid } from "@/server/errors";
import { owned } from "@/features/access/service";
import { orderStatus, requireOffer } from "@/features/orders/service";
import * as answers from "./repository";

export async function draft(hash: string, p: Product, landing: string) {
  if (!hash || !Object.hasOwn(p.landings, landing)) return;
  return transaction((tx) => answers.draft(tx, hash, p, landing));
}

function validate(q: Question, value: string) {
  if (
    !value ||
    (q.type === "choice" && !q.options.includes(value)) ||
    (q.type === "name" && !/^[\p{L}\p{M}\p{N} .'-]{1,20}$/u.test(value)) ||
    (q.type === "birth" &&
      !/^(?:[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]){4}$/.test(value))
  )
    throw invalid();
}

type Answer = {
  id?: string;
  product: string;
  landing: string;
  source: Record<string, string>;
  question: string;
  value: string;
  visitor: string;
};
export function answer(hash: string, input: Answer) {
  return transaction(async (tx) => {
    const p = getProduct(input.product);
    if (!p || !Object.hasOwn(p.landings, input.landing)) throw invalid();
    await requireOffer(tx, p.id);
    const index = p.questions.findIndex((q) => q.id === input.question);
    const q = p.questions[index],
      value = input.value.trim();
    if (!q) throw invalid();
    validate(q, value);
    let id = input.id;
    if (!id && index === 0) {
      id = (await answers.draft(tx, hash, p, input.landing))?.id;

      if (!id)
        id = await answers.createDraft(
          tx,
          p,
          hash,
          input.landing,
          campaign(input.source),
          uuid(input.visitor),
        );
    }
    if (!id) throw invalid();
    const { c } = await owned(tx, id, hash);
    if (
      c.product_id !== p.id ||
      c.product_version !== p.version ||
      c.landing !== input.landing
    )
      throw invalid();
    if (!c.last_question) {
      // A retry after the final response was lost must not edit a finished order.
      if (index === p.questions.length - 1 && c.answers[q.id] === value)
        return { id, done: true };
      throw invalid();
    }
    if (
      p.questions
        .slice(0, index)
        .some((prev) => !Object.hasOwn(c.answers, prev.id))
    )
      throw invalid();
    const next = p.questions[index + 1]?.id ?? null;

    await answers.save(tx, id, { ...c.answers, [q.id]: value }, next);
    return { id, done: !next };
  });
}

export function edit(id: string, hash: string) {
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    await requireOffer(tx, p.id);
    if ((await orderStatus(tx, id)) || p.version !== c.product_version)
      throw invalid();
    const current = await answers.draft(tx, hash, p, c.landing);
    if (current && current.id !== id)
      throw new FlowError(
        409,
        "DRAFT_EXISTS",
        "작성 중인 질문을 먼저 마쳐 주세요.",
      );

    await answers.reopen(tx, id, p.questions[0].id);
    return { slug: p.slug, landing: c.landing };
  });
}
