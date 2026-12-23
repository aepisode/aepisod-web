import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { assertLocal, FlowError } from "./errors";

export const email = z.email().max(254).toLowerCase();
export const creation = z.strictObject({ id: z.uuid() });

export async function action<T, R>(
  schema: z.ZodType<T>,
  input: unknown,
  run: (data: T) => Promise<R>,
) {
  try {
    assertLocal();
    const request = await headers();
    const host = request.get("host");
    if (
      !host ||
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
      request.get("origin") !== "http://" + host
    )
      throw new FlowError(403, "FORBIDDEN", "이 주소를 찾을 수 없어요.");
    const parsed = schema.safeParse(input);
    if (!parsed.success)
      throw new FlowError(400, "INVALID", "입력한 내용을 다시 확인해 주세요.");
    return { ok: true as const, data: await run(parsed.data) };
  } catch (error) {
    return {
      ok: false as const,
      message:
        error instanceof FlowError
          ? error.message
          : "처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
    };
  }
}
