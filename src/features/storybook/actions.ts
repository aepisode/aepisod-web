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
import * as service from "./service";

const season = z.enum(seasonIds);
const application = creation.extend({ season });
type Application = z.infer<typeof application>;
export async function trackBook(
  id: Season,
  stage: "start" | "selected",
  source: Record<string, string> = {},
) {
  return action(
    z.strictObject({
      season,
      source: z.record(z.string(), z.string()),
      stage: z.enum(["start", "selected"]),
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
    service.erase(await requireOwner(), id, season),
  );
}
export async function retryNotice(data: Application) {
  return action(application, data, async ({ id, season }) =>
    service.retrySms(await requireOwner(), id, season),
  );
}
export async function openPayment(data: Application) {
  return action(application, data, async ({ id, season }) => {
    const dest = await service.startCheckout(await requireOwner(), id, season);
    if (dest && dest !== "preview")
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
