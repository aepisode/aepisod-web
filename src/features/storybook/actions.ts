"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { storyAction as action, creation } from "@/server/action";
import { beginSession, requireOwner } from "@/features/access/service";
import {
  seasonIds,
  type Season,
  type Submission,
} from "@/products/storybook/product";
import { FlowError } from "@/server/errors";
import * as service from "./service";

const season = z.enum(seasonIds);
const application = creation.extend({ season });
type Application = z.infer<typeof application>;
export async function trackBook(
  id: Season,
  stage: "visit" | "start" | "selected",
  source: Record<string, string> = {},
) {
  return action(
    z.strictObject({
      season,
      source: z.record(z.string(), z.string()),
      stage: z.enum(["visit", "start", "selected"]),
    }),
    { season: id, stage, source },
    async (input) => {
      await service.record(input.season, input.stage, input.source);
      if (input.stage === "start") await beginSession();
    },
  );
}
export async function uploadBook(data: Submission, files: File[]) {
  return action(
    z.strictObject({ data: service.submission, files: service.photoList }),
    { data, files },
    async (input) =>
      service.upload(await requireOwner(), input.data, input.files),
  );
}
export async function viewBook(data: Application) {
  return action(application, data, async ({ id, season }) =>
    service.sawPreview(await requireOwner(), id, season),
  );
}
export async function deleteBook(data: Application) {
  return action(application, data, async ({ id, season }) =>
    service.erase(await requireOwner(), id, season, await arrived(id)),
  );
}
// Groble only sends customers back after a payment. Remember that for the
// application page, where the notice may still be missing.
const arrival = "ae-book-arrived";
async function arrived(id: string) {
  return (await cookies()).get(arrival)?.value === id;
}
export async function arriveBook(id: string) {
  return action(creation, { id }, async (input) => {
    if (!(await service.returned(await requireOwner(), input.id))) return;
    (await cookies()).set(arrival, input.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/product/storybook",
      maxAge: 86400,
    });
  });
}
export async function checkBook(id: string) {
  return action(creation, { id }, async (input) =>
    service.returned(await requireOwner(), input.id),
  );
}
export async function retryNotice(data: Application) {
  return action(application, data, async ({ id, season }) =>
    service.retrySms(await requireOwner(), id, season),
  );
}
export async function openPayment(data: Application, unpaid?: boolean) {
  const input = application.extend({ unpaid: z.boolean().optional() });
  return action(input, { ...data, unpaid }, async ({ id, season, unpaid }) => {
    const dest = await service.startCheckout(await requireOwner(), id, season, {
      unpaid,
      arrived: await arrived(id),
    });
    // Pages opened before this release only know payment addresses.
    if (dest === "waiting" && unpaid === undefined)
      throw new FlowError(
        409,
        "WAITING",
        "결제를 확인하고 있어요. 이미 결제했다면 다시 결제하지 마세요.",
      );
    if (dest && dest !== "preview" && dest !== "waiting")
      (await cookies()).set("ae-book-return", id, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/return/storybook",
        maxAge: 86400,
      });
    return dest;
  });
}
export async function confirmNotice(id: string) {
  return action(creation, { id }, async (input) =>
    service.sentNotice(await session(), input.id),
  );
}
export async function payBook(data: Application, amount: number) {
  return action(
    application.extend({ amount: z.int().positive() }),
    { ...data, amount },
    async (input) =>
      service.checkout(
        await requireOwner(),
        input.id,
        input.amount,
        input.season,
      ),
  );
}
const adminKey = "ae-story-admin";
async function session() {
  return (await cookies()).get(adminKey)?.value ?? "";
}
export async function loginBook(value: string) {
  return action(z.string().min(32).max(256), value, async (token) => {
    (await cookies()).set(adminKey, service.login(token), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1800,
      path: "/admin/storybook",
    });
  });
}
export async function recordDelivery(id: string) {
  return action(creation, { id }, async (input) =>
    service.recordDelivery(await session(), input.id),
  );
}
export async function requestPhoto(id: string, path: string) {
  return action(
    creation.extend({ path: z.uuid() }),
    { id, path },
    async (input) => service.photoLink(await session(), input.id, input.path),
  );
}
