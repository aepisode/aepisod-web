import "server-only";
import { getProduct } from "@/products/registry";
import { transaction, type Session } from "@/server/db";
import { FlowError, missing, uuid } from "@/server/errors";
import { lockCreation, paidLinks } from "./repository";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { cookies } from "next/headers";
import { LocalEmailAdapter } from "@/integrations/email";

const secret = () => randomBytes(32).toString("hex");
const digest = (key: string) => createHash("sha256").update(key).digest("hex");
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: 30 * 86400,
};

type Grant = { id: string; hash: string; until: number };
const local = globalThis as typeof globalThis & {
  mail?: LocalEmailAdapter;
  links?: Map<string, Grant>;
  grants?: Map<string, Grant>;
};
const outbox = (local.mail ??= new LocalEmailAdapter());
const links = (local.links ??= new Map<string, Grant>());
const grants = (local.grants ??= new Map<string, Grant>());

export async function owner(id?: string) {
  const jar = await cookies();
  const key = jar.get("ae-owner")?.value;
  if (id) {
    const grant = grants.get(digest(jar.get("ae-access-" + id)?.value ?? ""));
    if (grant && grant.id === id && grant.until > Date.now()) return grant.hash;
  }
  return key ? digest(key) : "";
}

export async function beginSession() {
  const jar = await cookies();
  const key = jar.get("ae-owner")?.value;
  const visitor = jar.get("ae-visitor")?.value;
  jar.set(
    "ae-owner",
    key && /^[a-f0-9]{64}$/.test(key) ? key : secret(),
    cookieOptions,
  );
  jar.set(
    "ae-visitor",
    z.uuid().safeParse(visitor).data ?? randomUUID(),
    cookieOptions,
  );
}

export async function requireOwner(id?: string) {
  const hash = await owner(id);
  if (!hash) throw missing();
  return hash;
}

// Check the exact creation while holding the same lock as the mutation.
export async function owned(tx: Session, id: string, hash: string) {
  const c = await lockCreation(tx, uuid(id), hash);
  if (!c) throw missing();
  if (c.expired) throw new FlowError(410, "EXPIRED", "보관 기간이 끝났어요.");
  const p = getProduct(c.product_id);
  if (!p) throw missing();
  return { c, p };
}

export async function sendLinks(email: string, only?: string) {
  const rows = await transaction((tx) => paidLinks(tx, email, only));
  for (const { id, hash } of rows) {
    const token = secret();
    links.set(digest(token), { id, hash, until: Date.now() + 15 * 60000 });
    await outbox.send({
      to: email,
      subject: "애피소드 결과 다시 열기",
      body: "/find#" + token,
    });
  }
}

// Only the already authenticated owner can preview the local email.
export function preview(id: string, hash: string) {
  return outbox.outbox.findLast((m) => {
    const link = links.get(digest(m.body.slice("/find#".length)));
    return (
      link && link.id === id && link.hash === hash && link.until > Date.now()
    );
  })?.body;
}
export async function redeem(token: string) {
  const link = links.get(digest(token));
  links.delete(digest(token));
  if (!link || link.until <= Date.now())
    throw new FlowError(410, "EXPIRED", "링크가 만료됐어요. 다시 받아 주세요.");
  const key = secret();
  grants.set(digest(key), {
    ...link,
    until: Date.now() + cookieOptions.maxAge * 1000,
  });
  (await cookies()).set("ae-access-" + link.id, key, cookieOptions);
  return { id: link.id };
}
