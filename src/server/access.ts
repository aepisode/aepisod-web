import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { LocalEmailAdapter } from "./adapters/email";
import type { Query } from "./db";
import { FlowError } from "./errors";

export const secret = () => randomBytes(32).toString("hex");
export const digest = (key: string) =>
  createHash("sha256").update(key).digest("hex");
export const cookieOptions = {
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

export async function sendLinks(db: Query, email: string, only?: string) {
  const { rows } = await db.query<{ id: string; hash: string }>(
    `select c.id,c.owner_key_hash as hash from orders o join creations c on c.id=o.creation_id
 where o.status='paid' and o.email=$1 and c.purged_at is null and c.delete_after>now() and ($2::uuid is null or c.id=$2)`,
    [email, only ?? null],
  );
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
