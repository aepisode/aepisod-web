import "server-only";
import { transaction } from "@/server/db";
import { invalid, missing } from "@/server/errors";
import { owned } from "@/features/access/service";
import { orderStatus, resultOrder } from "@/features/orders/service";
import { localText, type TextEngine } from "@/integrations/text";
import type { Block } from "@/products/types";
import * as steps from "./repository";

export function result(id: string, hash: string) {
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (c.last_question) throw missing();
    const outdated = c.product_version !== p.version;
    const { status, price } = await resultOrder(tx, id, p.id, outdated);
    const paid = status === "paid";
    const rows = await steps.visibleSteps(tx, id, paid);
    const free = rows.find((s) => s.access === "free");
    const full = rows.find((s) => s.access === "paid");
    const current = paid ? full : free;
    return {
      firstView: free?.status === "done" && !c.first_viewed_at,
      portrait: { name: p.name, character: p.character, tint: p.tint },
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
      price,
      editable: !status && !outdated,
    };
  });
}

export function recordView(id: string, hash: string) {
  return transaction(async (tx) => {
    const { c } = await owned(tx, id, hash);
    if (c.last_question) throw missing();
    if (!c.first_viewed_at) await steps.markViewed(tx, id);
  });
}

export function prepareGeneration(id: string, hash: string, retry: boolean) {
  return transaction(async (tx) => {
    const { c, p } = await owned(tx, id, hash);
    if (c.last_question || p.version !== c.product_version) throw invalid();
    const status = await orderStatus(tx, id);
    if (status === "refunded") throw invalid();
    const access = status === "paid" ? "paid" : "free";
    const { state, claim } = await steps.claim(
      tx,
      id,
      p.steps[access],
      access,
      retry,
    );
    if (!claim) return { state };

    // The claim commits before the engine starts. No DB lock during generation.
    const run = async (engine: TextEngine = localText) => {
      // A live worker keeps its lease. A stopped process leaves only the deadline.
      const heartbeat = setInterval(() => {
        void transaction((session) => steps.renew(session, claim)).catch(
          () => {},
        );
      }, 20000);
      let blocks: Block[] | null;
      try {
        const generated = await engine(p, c.answers, access);
        blocks = generated.map(({ type, title, body }) => ({
          type,
          title,
          body,
        }));
        if (access === "paid")
          blocks.push({ ...p.shareCard, publicCard: true });
      } catch {
        blocks = null;
      } finally {
        clearInterval(heartbeat);
      }
      await transaction(async (session) => {
        const current = await owned(session, id, hash);
        if (
          current.c.last_question ||
          current.c.product_version !== p.version ||
          (await orderStatus(session, id)) === "refunded"
        )
          return;
        await steps.finish(session, claim, blocks);
      });
      return { failed: !blocks };
    };
    return { state, run };
  });
}
