"use server";
import { after } from "next/server";
import { z } from "zod";
import { action, creation } from "@/server/action";
import { requireOwner } from "@/features/access/service";
import { prepareGeneration, recordView } from "./service";

const schema = creation.extend({ retry: z.boolean() });

export async function generateResult(input: z.input<typeof schema>) {
  return action(schema, input, async ({ id, retry }) => {
    const { state, run } = await prepareGeneration(
      id,
      await requireOwner(id),
      retry,
    );
    if (run)
      after(async () => {
        // Lost writes are retried after the lease expires. Never log raw errors.
        await run().catch(() => {});
      });
    return { done: state === "done", failed: state === "failed" };
  });
}

export async function viewResult(input: z.input<typeof creation>) {
  return action(creation, input, async ({ id }) =>
    recordView(id, await requireOwner(id)),
  );
}
