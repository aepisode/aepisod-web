import type { PGlite } from "@electric-sql/pglite";
import type { Creation, Order } from "./types";
import type { Block, Question, Product } from "@/products/types";
import { getProduct } from "@/products/registry";
import { campaign } from "@/products/source";
import { localText, type TextEngine } from "@/engines/text";
import type { Query } from "./db";
import { FlowError, uuid } from "./errors";
import { offer } from "./catalog";

const missing = () =>
  new FlowError(404, "NOT_FOUND", "결과를 만든 브라우저에서 열어 주세요.");
const closed = () => new FlowError(409, "CLOSED", "지금은 판매를 쉬고 있어요.");
const invalid = () => new FlowError(400, "INVALID", "답을 다시 확인해 주세요.");

async function owned(db: Query, id: string, hash: string) {
  const c = (
    await db.query<Creation & { expired: boolean }>(
      `select *,delete_after<=now() as expired from creations
   where id=$1 and owner_key_hash=$2 and purged_at is null for update`,
      [uuid(id), hash],
    )
  ).rows[0];
  if (!c) throw missing();
  if (c.expired) throw new FlowError(410, "EXPIRED", "보관 기간이 끝났어요.");
  const p = getProduct(c.product_id);
  if (!p) throw missing();
  return { c, p };
}

export async function draft(
  db: Query,
  hash: string,
  p: Product,
  landing: string,
) {
  return (
    await db.query<Pick<Creation, "id" | "answers" | "last_question">>(
      `select id,answers,last_question from creations
 where owner_key_hash=$1 and product_id=$2 and landing=$3 and product_version=$4 and last_question is not null
 and purged_at is null and delete_after>now() order by created_at desc limit 1`,
      [hash, p.id, landing, p.version],
    )
  ).rows[0];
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
export function answer(db: PGlite, hash: string, input: Answer) {
  return db.transaction(async (tx) => {
    const p = getProduct(input.product);
    if (!p || !Object.hasOwn(p.landings, input.landing)) throw invalid();
    if (!(await offer(tx, p.id))) throw closed();
    const index = p.questions.findIndex((q) => q.id === input.question);
    const q = p.questions[index],
      value = input.value.trim();
    if (!q) throw invalid();
    validate(q, value);
    let id = input.id;
    if (!id && index === 0) {
      id = (await draft(tx, hash, p, input.landing))?.id;
      if (!id)
        id = (
          await tx.query<{ id: string }>(
            `insert into creations
    (product_id,product_version,stage,owner_key_hash,landing,source,visitor_id,last_question)
    select id,$2,stage,$3,$4,$5,$6,$7 from products where id=$1 returning id`,
            [
              p.id,
              p.version,
              hash,
              input.landing,
              campaign(input.source),
              uuid(input.visitor),
              q.id,
            ],
          )
        ).rows[0].id;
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
    await tx.query(
      "update creations set answers=$2,last_question=$3 where id=$1",
      [id, { ...c.answers, [q.id]: value }, next],
    );
    return { id, done: !next };
  });
}

async function order(db: Query, id: string) {
  return (
    await db.query<Order & { offer_id: string; email: string }>(
      `select * from orders where creation_id=$1 order by created_at desc limit 1`,
      [id],
    )
  ).rows[0];
}

export function edit(db: PGlite, id: string, hash: string) {
  return db.transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (!(await offer(tx, p.id))) throw closed();
    if ((await order(tx, id)) || p.version !== c.product_version)
      throw invalid();
    const current = await draft(tx, hash, p, c.landing);
    if (current && current.id !== id)
      throw new FlowError(
        409,
        "DRAFT_EXISTS",
        "작성 중인 질문을 먼저 마쳐 주세요.",
      );
    await tx.query("delete from steps where creation_id=$1 and access='free'", [
      id,
    ]);
    await tx.query("update creations set last_question=$2 where id=$1", [
      id,
      p.questions[0].id,
    ]);
    return { slug: p.slug, landing: c.landing };
  });
}

type Step = { access: "free" | "paid"; status: string; blocks: Block[] };
export function result(db: PGlite, id: string, hash: string) {
  return db.transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (c.last_question) throw missing();
    const status = (await order(tx, id))?.status;
    const paid = status === "paid";
    const { rows } = await tx.query<Step>(
      `select distinct on (access) access,status,blocks from steps
    where creation_id=$1 and (access='free' or $2) order by access,revision desc`,
      [id, paid],
    );
    const free = rows.find((s) => s.access === "free");
    const full = rows.find((s) => s.access === "paid");
    if (free?.status === "done" && !c.first_viewed_at)
      await tx.query("update creations set first_viewed_at=now() where id=$1", [
        id,
      ]);
    const current = paid ? full : free;
    const outdated = c.product_version !== p.version;
    const portrait = { name: p.name, character: p.character, tint: p.tint };
    return {
      portrait,
      outdated,
      slug: p.slug,
      free: free?.blocks ?? [],
      full: full?.blocks ?? [],
      paid,
      refunded: status === "refunded",
      generate:
        !outdated && status !== "refunded" && current?.status !== "done",
      failed: current?.status === "failed",
      shareId: paid ? c.share_id : null,
      locked: p.paidTitles,
      price:
        !outdated && (!status || status === "pending")
          ? await offer(tx, p.id)
          : undefined,
      editable: !status && c.product_version === p.version,
    };
  });
}

// Local engine has no network I/O. Keep the claim and write together for retries and concurrent tabs.
export function generate(
  db: PGlite,
  id: string,
  hash: string,
  engine: TextEngine = localText,
) {
  return db.transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (c.last_question || p.version !== c.product_version) throw invalid();
    const status = (await order(tx, id))?.status;
    if (status === "refunded") throw invalid();
    const access = status === "paid" ? "paid" : "free";
    const claim = await tx.query<{ id: string }>(
      `insert into steps(creation_id,key,access,status,attempts)
   values($1,$2,$3,'running',1) on conflict(creation_id,key,revision) do update
   set status='running',attempts=steps.attempts+1,error=null where steps.status='failed' returning id`,
      [id, p.steps[access], access],
    );
    if (!claim.rows.length) return { failed: false };
    let blocks: Block[];
    try {
      blocks = await engine(p, c.answers, access);
    } catch {
      await tx.query(
        "update steps set status='failed', error='generation' where id=$1",
        [claim.rows[0].id],
      );
      return { failed: true };
    }
    // Never trust a generator to decide which blocks may be shown to strangers.
    blocks = blocks.map(({ type, title, body }) => ({ type, title, body }));
    if (access === "paid") blocks.push({ ...p.shareCard, publicCard: true });
    await tx.query(
      "update steps set status='done',blocks=$2,finished_at=now() where id=$1",
      [claim.rows[0].id, JSON.stringify(blocks)],
    );
    return { failed: false };
  });
}

export function checkout(
  db: PGlite,
  id: string,
  hash: string,
  offerId: string,
  email: string,
) {
  return db.transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    const price = await offer(tx, p.id);
    if (!price) throw closed();
    const existing = await order(tx, id);
    if (
      c.product_version !== p.version ||
      existing?.status === "refunded" ||
      c.last_question ||
      price.id !== offerId ||
      !(
        await tx.query(
          "select 1 from steps where creation_id=$1 and access='free' and status='done'",
          [id],
        )
      ).rows.length
    )
      throw invalid();
    if (existing) {
      if (existing.offer_id !== offerId) throw invalid();
      return existing;
    }
    return (
      await tx.query<Order & { email: string }>(
        `insert into orders(creation_id,product_id,offer_id,landing,source,amount_krw,email)
    values($1,$2,$3,$4,$5,$6,$7) returning *`,
        [id, p.id, price.id, c.landing, c.source, price.price_krw, email],
      )
    ).rows[0];
  });
}

export function toggleShare(
  db: PGlite,
  id: string,
  hash: string,
  enable: boolean,
) {
  return db.transaction(async (tx) => {
    await owned(tx, id, hash);
    if (
      enable &&
      ((await order(tx, id))?.status !== "paid" ||
        !(
          await tx.query(
            "select 1 from steps where creation_id=$1 and access='paid' and status='done'",
            [id],
          )
        ).rows.length)
    )
      throw invalid();
    return (
      await tx.query<{ share_id: string | null }>(
        "update creations set share_id=case when $2 then coalesce(share_id,gen_random_uuid()) end where id=$1 returning share_id",
        [id, enable],
      )
    ).rows[0];
  });
}

export async function shared(db: Query, shareId: string) {
  // Only project the explicitly public card from the stored paid result.
  const row = (
    await db.query<{ product_id: string; title: string; body: string }>(
      `
 select c.product_id, b->>'title' as title,b->>'body' as body
 from creations c join steps s on s.creation_id=c.id cross join lateral jsonb_array_elements(s.blocks) b
 where c.share_id=$1 and c.purged_at is null and c.delete_after>now()
 and s.access='paid' and s.status='done' and b->>'type'='card' and b->>'publicCard'='true'
 and exists(select 1 from orders o where o.creation_id=c.id and o.status='paid')
 order by s.revision desc limit 1`,
      [uuid(shareId)],
    )
  ).rows[0];
  const p = row && getProduct(row.product_id);
  if (!p) return;
  return {
    portrait: { name: p.name, tint: p.tint, character: p.character },
    title: row.title,
    body: row.body,
  };
}
