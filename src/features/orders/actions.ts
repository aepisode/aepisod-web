"use server";
import { z } from "zod";
import { action, creation, email } from "@/server/action";
import { requireOwner } from "@/features/access/service";
import { pay } from "./service";

const schema = creation.extend({ offerId: z.uuid(), email });

export async function payOrder(input: z.input<typeof schema>) {
  return action(schema, input, async ({ id, offerId, email }) =>
    pay(id, await requireOwner(id), offerId, email),
  );
}
