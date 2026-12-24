"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { action, creation } from "@/server/action";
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
export async function trackBook(id: Season, stage: "start" | "selected") {
  return action(
    z.strictObject({ season, stage: z.enum(["start", "selected"]) }),
    { season: id, stage },
    async (input) => {
      await service.record(input.season, input.stage);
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
  return action(application, data, async ({ id, season }) =>
    service.startCheckout(await requireOwner(), id, season),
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
