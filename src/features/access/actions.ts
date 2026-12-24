"use server";
import { z } from "zod";
import { action, email } from "@/server/action";
import { beginSession, redeem, sendLinks } from "./service";

export async function begin(input: Record<string, never>) {
  return action(z.strictObject({}), input, beginSession);
}

// Public recovery never discloses whether there was a matching order.
export async function find(input: { email: string }) {
  return action(z.strictObject({ email }), input, (data) =>
    sendLinks(data.email).catch(() => {}),
  );
}

export async function openLink(input: { token: string }) {
  return action(
    z.strictObject({ token: z.string().regex(/^[0-9a-f]{64}$/) }),
    input,
    (data) => redeem(data.token),
  );
}
