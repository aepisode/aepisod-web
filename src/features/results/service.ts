import "server-only";
import { transaction } from "@/server/db";
import { invalid } from "@/server/errors";
import { owned } from "@/features/access/service";
import {
  markFailure,
  notify,
  orderStatus,
  resultOrder,
} from "@/features/orders/service";
import { getProduct } from "@/products/registry";
import {
  sampleBook,
  completeText,
  generate,
  textEngine,
  settings,
  writingInput,
  type Plan,
  type TextEngine,
} from "@/integrations/text";
import type { Story, Chapter } from "@/products/types";
import * as steps from "./repository";

function contents(rows: steps.Step[]) {
  const free = rows.find((s) => s.key === "free")?.blocks[0] as Story;
  const full = rows
    .filter((s) => s.key.startsWith("batch-"))
    .flatMap((s) => s.blocks as Chapter[])
    .sort((a, b) => a.n - b.n);
  const sealed = rows.some((s) => s.key === "full" && s.status === "done");
  return { free, full, sealed };
}
export function result(id: string, hash: string) {
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    const outdated = c.product_version !== p.version;
    const order = await resultOrder(tx, id, p.id, outdated);
    const paid = order.status === "paid";
    const rows = await steps.visibleSteps(tx, id, paid);
    const { free, full, sealed } = contents(rows);
    return {
      free,
      full: paid && sealed ? full : [],
      paid,
      refunded: order.status === "refunded",
      outdated,
      slug: p.slug,
      landing: c.landing,
      price: order.price,
      failed: order.failed,
      mail: order.mail,
      sample: c.sample,
      retrying: rows.some((s) => s.failures && s.status !== "done"),
      shareId: paid && sealed ? c.share_id : null,
    };
  });
}
export function prepareGeneration(id: string, hash: string) {
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (
      c.product_version !== p.version ||
      !c.verification ||
      (await orderStatus(tx, id)) !== "paid"
    )
      throw invalid();
    const rows = await steps.visibleSteps(tx, id, true);
    const { free, full, sealed } = contents(rows);
    if (sealed) return { state: "done" };
    const plan = (rows.find((s) => s.key === "plan" && s.status === "done")
      ?.blocks ?? []) as Plan;
    const count = full.length;
    const batch = plan.length
      ? free.chapters.slice(count, count + settings.batch)
      : [];
    const key = plan.length ? "batch-" + (count + 1) : "plan";
    const failures = rows.find((s) => s.key === key)?.failures ?? 0;
    if (failures >= 3) return { state: "failed" };
    const { claim } = await steps.claim(tx, id, key);
    const state = failures ? "retrying" : "running";
    if (!claim) return { state };
    const input = {
      ...writingInput(p, c.answers, free),
      batch,
      plan,
      attempt: failures + 1,
      reason: failures
        ? "이전 묶음의 생성 또는 형식 검사가 실패했습니다."
        : undefined,
    };
    const run = async (engine: TextEngine = textEngine()) => {
      const heartbeat = setInterval(
        () => void transaction((t) => steps.renew(t, claim)).catch(() => {}),
        20000,
      );
      let blocks: Chapter[] | Plan | null = null;
      try {
        blocks = await generate(engine, input, p, c.sample);
        if (
          batch.length &&
          count + blocks.length === free.chapters.length &&
          !completeText(
            [...full, ...(blocks as Chapter[])],
            c.sample ? p.sample : c.answers,
          )
        )
          blocks = null;
      } catch {
        blocks = null;
      } finally {
        clearInterval(heartbeat);
      }
      return transaction(async (t) => {
        const current = await owned(t, id, hash);
        if (
          current.c.product_version !== p.version ||
          (await orderStatus(t, id)) !== "paid"
        )
          return "stale";
        const saved = await steps.finish(t, claim, blocks);
        if (!saved) return "stale";
        if (saved.failures >= 3) {
          await markFailure(t, id);
          return "failed";
        }
        if (
          blocks &&
          batch.length &&
          count + blocks.length === free.chapters.length
        ) {
          await steps.seal(t, id);
          return "done";
        }
        return blocks ? "running" : "retrying";
      });
    };
    return { state, run };
  });
}
// The lock is held only while claiming and committing a batch. A later poll can resume.
export async function runPending(id: string, hash: string) {
  for (;;) {
    const { state, run } = await prepareGeneration(id, hash);
    if (!run) {
      if (state === "done") await notify(id, hash);
      return;
    }
    const next = await run();
    if (next === "done") {
      await notify(id, hash);
      return;
    }
    if (next === "stale" || next === "failed") return;
    if (next === "retrying")
      await new Promise((resolve) => setTimeout(resolve, 900));
  }
}
export async function sendAgain(id: string, hash: string) {
  const data = await result(id, hash);
  if (!data.full.length || data.mail !== "failed") throw invalid();
  await notify(id, hash, true);
}

export function salesChapter(id: string) {
  const p = getProduct(id)!;
  return sampleBook(id).chapters[p.sales.sampleChapter - 1];
}
