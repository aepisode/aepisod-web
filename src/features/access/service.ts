import "server-only";
import { getProduct } from "@/products/registry";
import { transaction, type Session } from "@/server/db";
import { FlowError, missing, uuid } from "@/server/errors";
import {
  lockCreation,
  paidLinks,
  granted,
  issueLink,
  redeemLink,
  hasLink,
} from "./repository";
import { createHash, randomBytes } from "node:crypto";

import { cookies } from "next/headers";
import { mailer, localMessages } from "@/integrations/email";

const secret = () => randomBytes(32).toString("hex");
const digest = (key: string) => createHash("sha256").update(key).digest("hex");
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: 30 * 86400,
};

export async function owner(id?: string) {
  const jar = await cookies();
  const key = jar.get("ae-owner")?.value;
  const grant = id && jar.get("ae-access-" + id)?.value;
  if (id && grant) {
    const hash = await transaction((tx) =>
      granted(tx, uuid(id), digest(grant)),
    );
    if (hash) return hash;
  }
  return key ? digest(key) : "";
}

export async function beginSession() {
  const jar = await cookies();
  const key = jar.get("ae-owner")?.value;

  jar.set(
    "ae-owner",
    key && /^[a-f0-9]{64}$/.test(key) ? key : secret(),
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

export async function sendLinks(
  email: string,
  only?: string,
  complete = false,
) {
  const rows = await transaction((tx) => paidLinks(tx, email, only));
  for (const { id } of rows) {
    const token = secret();
    await transaction((tx) => issueLink(tx, id, digest(token)));
    await mailer.send({
      to: email,
      subject: complete
        ? "주문하신 이야기가 완성됐어요"
        : "애피소드 결과 다시 열기",
      body:
        "아래 버튼으로 다시 볼 수 있어요. 이 링크는 다른 사람에게 보내지 마세요.\n/find#" +
        token +
        "\n환불·문의 안내 /legal/refund",
    });
  }
}

// Only the already authenticated owner can preview the local email.
export async function preview(id: string, hash: string) {
  if (process.env.NODE_ENV === "production") return;
  const messages = localMessages();
  return transaction(async (tx) => {
    for (const message of messages) {
      const link = message.body.split("\n")[1];
      if (await hasLink(tx, id, hash, digest(link.slice("/find#".length))))
        return link;
    }
  });
}
export async function redeem(token: string) {
  const key = secret();
  const id = await transaction((tx) =>
    redeemLink(tx, digest(token), digest(key)),
  );
  if (!id)
    throw new FlowError(410, "EXPIRED", "링크가 만료됐어요. 다시 받아 주세요.");
  (await cookies()).set("ae-access-" + id, key, cookieOptions);
  return { id };
}
