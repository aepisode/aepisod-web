import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { actionManifest } from "./action-manifest";
import { test, expect } from "@playwright/test";
test("운영 서버에 견본, 모의 판매와 결제가 노출되지 않음", async ({
  page,
  request,
  baseURL,
}) => {
  for (const path of [
    "/styles",
    "/find",
    "/product/little-mountain",
    "/product/little-mountain/start",
  ]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/모의 결제/)).toHaveCount(0);
  }
  const response = await request.post("/api/flow", {
    headers: { Origin: baseURL! },
    data: { action: "pay" },
  });
  expect(response.status()).toBe(404);
});

test("운영 빌드는 직접 호출한 모의 결제 액션과 미설정 그로블 알림을 차단", async ({
  request,
  baseURL,
}) => {
  const actions = await actionManifest();
  const pay = Object.keys(actions).find(
    (id) => actions[id].exportedName === "payOrder",
  );
  expect(pay).toBeTruthy();
  const id = randomUUID();
  const response = await request.post("/result/" + id, {
    headers: {
      Origin: baseURL!,
      Accept: "text/x-component",
      "Next-Action": pay!,
      "Content-Type": "text/plain;charset=UTF-8",
    },
    data: JSON.stringify([
      { id, offerId: randomUUID(), email: "test@example.com" },
    ]),
  });
  const body = await response.text();
  expect(
    body.includes('"ok":false') && body.includes("이 주소를 찾을 수 없어요."),
  ).toBe(true);
  expect(body.includes(id)).toBe(false);
  const webhook = await request.post("/api/webhooks/groble");
  expect(webhook.status()).toBe(503);
  expect(await webhook.text()).toBe("");
});

test("운영 서버 배포 목록에 풀러 인증서 포함", () => {
  const root = resolve("src/server/supabase-prod-ca-2021.crt");
  for (const route of ["product/[slug]/page", "api/webhooks/groble/route"]) {
    const trace = `.next/server/app/${route}.js.nft.json`;
    const { files }: { files: string[] } = JSON.parse(
      readFileSync(trace, "utf8"),
    );
    expect(files.map((file) => resolve(dirname(trace), file))).toContain(root);
  }
});
