"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { action, creation } from "@/server/action";
import { beginSession, requireOwner } from "@/features/access/service";
import type { Submission } from "@/products/storybook/product";
import * as service from "./service";

export async function trackBook(stage: "start" | "selected") {
  return action(z.enum(["start", "selected"]), stage, async (value) => {
    await service.record(value);
    if (value === "start") await beginSession();
  });
}
export async function uploadBook(data: Submission, files: File[]) {
  return action(
    z.strictObject({ data: service.submission, files: service.photoList }),
    { data, files },
    async (input) =>
      service.upload(await requireOwner(), input.data, input.files),
  );
}
export async function viewBook(id: string) {
  return action(creation, { id }, async (input) =>
    service.sawPreview(await requireOwner(), input.id),
  );
}
export async function deleteBook(id: string) {
  return action(creation, { id }, async (input) =>
    service.erase(await requireOwner(), input.id),
  );
}
export async function payBook(id: string, amount: number) {
  return action(
    creation.extend({ amount: z.int().positive() }),
    { id, amount },
    async (input) =>
      service.checkout(await requireOwner(), input.id, input.amount),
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
export async function updateBook(id: string, operation: "verify" | "deliver") {
  return action(
    creation.extend({ operation: z.enum(["verify", "deliver"]) }),
    { id, operation },
    async (input) => service.manage(await session(), input.id, input.operation),
  );
}
export async function requestPhoto(id: string, path: string) {
  return action(
    creation.extend({ path: z.uuid() }),
    { id, path },
    async (input) => service.photoLink(await session(), input.id, input.path),
  );
}
