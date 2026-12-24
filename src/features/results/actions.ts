"use server";
import { after } from "next/server";
import { action, creation } from "@/server/action";
import { requireOwner } from "@/features/access/service";
import { result, runPending, sendAgain } from "./service";
export async function generateResult(input: { id: string }) {
  return action(creation, input, async ({ id }) => {
    const hash = await requireOwner(id);
    const data = await result(id, hash);
    const done = data.full.length > 0;
    if (
      data.paid &&
      !data.failed &&
      !data.outdated &&
      (!done || !data.mail || data.mail === "sending")
    )
      after(() => runPending(id, hash).catch(() => {}));
    return {
      done,
      paid: data.paid,
      failed: data.failed,
      retrying: data.retrying,
      mail: data.mail,
    };
  });
}
export async function resend(input: { id: string }) {
  return action(creation, input, async ({ id }) =>
    sendAgain(id, await requireOwner(id)),
  );
}
