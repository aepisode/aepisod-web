"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { action, creation } from "@/server/action";
import { FlowError } from "@/server/errors";
import { requireOwner } from "@/features/access/service";
import { answer, edit } from "./service";

const schema = z.strictObject({
  id: z.uuid().optional(),
  product: z.string(),
  landing: z.string(),
  source: z.record(z.string(), z.string()),
  question: z.string(),
  value: z.string().max(100),
});

export async function saveAnswer(input: z.input<typeof schema>) {
  return action(schema, input, async (data) => {
    const hash = await requireOwner(data.id);
    const visitor = z
      .uuid()
      .safeParse((await cookies()).get("ae-visitor")?.value).data;
    if (!visitor)
      throw new FlowError(
        400,
        "SESSION",
        "쿠키를 허용하고 다시 시도해 주세요.",
      );
    return answer(hash, { ...data, visitor });
  });
}

export async function editAnswers(input: z.input<typeof creation>) {
  return action(creation, input, async ({ id }) =>
    edit(id, await requireOwner(id)),
  );
}
