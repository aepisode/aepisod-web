"use server";
import { z } from "zod";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { action, creation, email } from "@/server/action";
import { requireOwner } from "@/features/access/service";
import { runPending } from "@/features/results/service";
import { prepare, pay, track, type Prepare } from "./service";
import type { Source } from "@/products/types";

const attribution = z.strictObject({
  product: z.string().max(48),
  landing: z.string().max(48),
  source: z.record(z.string(), z.string().max(80)),
});
const price = { offerId: z.uuid(), amount: z.int().positive() };
const code = z.string().regex(/^[a-z]+$/);
const schema = attribution.extend({
  ...price,
  requestKey: z.uuid(),
  email,
  version: z.string(),
  agreements: z.array(z.literal(true)).length(4),
  answers: z.strictObject({
    name: z
      .string()
      .trim()
      .regex(/^[가-힣]{1,8}$/),
    guardian: code,
    character: code,
    parentCharacter: code.optional(),
    concern: code.optional(),
    situation: code.optional(),
    moment: code.optional(),
    timeKnown: z.boolean(),
    sajuRuleVersion: z.string(),
    plays: z.array(code).length(2).optional(),
    flow: code.optional(),
    talents: z.array(code).length(5).optional(),
  }),
});
export async function openOrder(input: Prepare) {
  return action(schema, input, async (data) => {
    const result = await prepare(await requireOwner(), data);
    (await cookies()).set("ae-return-" + data.product, result.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 86400,
      path: "/return",
    });
    return result;
  });
}
export async function payOrder(input: {
  id: string;
  offerId: string;
  amount: number;
}) {
  return action(
    creation.extend(price),
    input,
    async ({ id, offerId, amount }) => {
      const hash = await requireOwner(id);
      await pay(id, hash, offerId, amount);
      after(() => runPending(id, hash).catch(() => {}));
    },
  );
}
export async function measure(
  input: Source & { stage: "start" | "free" | "checkout" },
) {
  return action(
    attribution.extend({ stage: z.enum(["start", "free", "checkout"]) }),
    input,
    async (data) => {
      if (
        !/bot|crawler|spider|preview/i.test(
          (await headers()).get("user-agent") ?? "",
        )
      )
        await track(data, data.stage);
    },
  );
}
