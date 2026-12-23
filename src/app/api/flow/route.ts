import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/server/db";
import { answer, checkout, edit, generate, toggleShare } from "@/server/flow";
import {
  cookieOptions,
  owner,
  redeem,
  secret,
  sendLinks,
} from "@/server/access";
import { LocalPaymentAdapter } from "@/server/adapters/payment";
import { FlowError } from "@/server/errors";

const id = z.uuid();
const email = z.email().max(254).toLowerCase();
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("begin") }),
  z.object({
    action: z.literal("answer"),
    id: id.optional(),
    product: z.string(),
    landing: z.string(),
    source: z.record(z.string(), z.string()),
    question: z.string(),
    value: z.string().max(100),
  }),
  z.object({ action: z.literal("generate"), id }),
  z.object({ action: z.literal("edit"), id }),
  z.object({ action: z.literal("pay"), id, offerId: id, email }),
  z.object({ action: z.literal("share"), id, enable: z.boolean() }),
  z.object({ action: z.literal("find"), email }),
  z.object({ action: z.literal("open"), token: z.string().length(64) }),
]);

async function run(input: z.infer<typeof schema>) {
  const db = await getDb();
  if (input.action === "find") {
    await sendLinks(db, input.email);
    return {};
  }
  if (input.action === "open") return redeem(input.token);
  if (input.action === "begin") {
    const jar = await cookies();
    const key = jar.get("ae-owner")?.value ?? secret();
    const visitor = jar.get("ae-visitor")?.value ?? randomUUID();

    jar.set("ae-owner", key, cookieOptions);
    jar.set("ae-visitor", visitor, cookieOptions);
    return {};
  }
  const hash = await owner(input.id);
  if (!hash)
    throw new FlowError(
      404,
      "NOT_FOUND",
      "결과를 만든 브라우저에서 열어 주세요.",
    );
  if (input.action === "answer") {
    const visitor = (await cookies()).get("ae-visitor")?.value;
    if (!visitor)
      throw new FlowError(
        400,
        "SESSION",
        "쿠키를 허용하고 다시 시도해 주세요.",
      );
    return answer(db, hash, { ...input, visitor });
  }
  switch (input.action) {
    case "edit":
      return edit(db, input.id, hash);
    case "share":
      return toggleShare(db, input.id, hash, input.enable);
    case "generate":
      return generate(db, input.id, hash);
    case "pay": {
      const order = await checkout(
        db,
        input.id,
        hash,
        input.offerId,
        input.email,
      );
      const event = {
        eventId: "paid-" + order.id,
        orderId: order.id,
        paymentId: "local-" + order.id,
        amount: order.amount_krw,
        type: "paid" as const,
      };
      const handled = await new LocalPaymentAdapter(db).handle(event);
      if (!handled.duplicate) await sendLinks(db, order.email, input.id);
      return {};
    }
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production")
    return new Response(null, { status: 404 });
  const host = request.headers.get("host");
  if (
    !host ||
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    request.headers.get("origin") !== "http://" + host ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  try {
    const input = schema.safeParse(await request.json().catch(() => null));
    if (!input.success)
      throw new FlowError(400, "INVALID", "입력한 내용을 다시 확인해 주세요.");
    return Response.json(await run(input.data));
  } catch (error) {
    if (error instanceof FlowError)
      return Response.json(
        { message: error.message },
        { status: error.status },
      );
    return Response.json(
      { message: "처리하지 못했어요. 잠시 후 다시 시도해 주세요." },
      { status: 500 },
    );
  }
}
