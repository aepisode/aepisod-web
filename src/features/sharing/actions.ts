"use server";
import { z } from "zod";
import { action, creation } from "@/server/action";
import { requireOwner } from "@/features/access/service";
import { toggleShare } from "./service";

const schema = creation.extend({ enable: z.boolean() });

export async function changeShare(input: z.input<typeof schema>) {
  return action(schema, input, async ({ id, enable }) =>
    toggleShare(id, await requireOwner(id), enable),
  );
}
