import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
const folder = ".local/screenshots/storybook/";
const path = "/product/storybook";
async function shot(page: Page, name: string) {
  mkdirSync(folder, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: folder + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function start(page: Page, width: number) {
  await page.setViewportSize({ width, height: 812 });
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page.locator("main")).not.toContainText(/무료|원|4,900/);
  if (width === 375) await shot(page, "01-start");
  await page.getByRole("button", { name: "이야기 고르기" }).tap();
  await expect(
    page.getByRole("heading", { name: "어떤 이야기로 떠날까요?" }),
  ).toBeVisible();
  await page
    .locator("main img")
    .evaluateAll((images) =>
      Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
    );
  if (width === 375) await shot(page, "02-choices");
  await page.getByRole("button", { name: /떡국 먹으러 온/ }).click();
  const next = page.getByRole("button", { name: "다음" });
  await next.click();
  await expect(page.locator("main").getByRole("alert")).toContainText("이름");
  await page
    .getByPlaceholder("한글 1~8자")
    .fill(width === 375 ? "지우" : "가나다라마바사봄");
  await page.getByLabel("나이").selectOption("5");
  await next.click();
  await page.getByLabel("함께 나올 가족").fill("엄마와 아빠");
  await next.click();
  await expect(
    page.getByText(width === 375 ? /지우는 어떤/ : /봄은 어떤/),
  ).toBeVisible();
  await page.locator("textarea").fill("내가 먼저 안아 줄게.");
  await next.click();
  await page.getByLabel("받을 이메일").fill("story@example.com");
  await page.getByRole("button", { name: "가족사진 고르기" }).click();
  const photos = page.locator('input[type="file"]');
  const count = width === 375 ? 1 : 5;
  await photos.setInputFiles(Array(count).fill("public/storybook/2.webp"));
  for (let i = 2; i <= count; i++)
    await page.getByLabel("사진 " + i + "에 나온 사람").fill("엄마");
  await expect(page.locator("main img")).toHaveCount(count);
  await page
    .locator("main img")
    .evaluateAll((images) =>
      Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
    );
  await page.getByLabel("사진 1에 나온 사람").fill("왼쪽부터 지우, 엄마");
  const check = page.getByRole("checkbox");
  const submit = page.getByRole("button", { name: "동의하고 사진 올리기" });
  for (let i = 0; i < 3; i++) {
    await expect(submit).toBeDisabled();
    await check.nth(i).check();
  }
  if (width === 375) await shot(page, "03-photos");
  return submit;
}
test("375px · 저장 뒤에만 준비 체크, 모의 결제와 관리자 확인", async ({
  page,
  context,
  request,
}) => {
  const outside: string[] = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  const submit = await start(page, 375);
  await page.route("**/product/storybook", (route) => route.abort(), {
    times: 1,
  });
  await submit.click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "저장하지 못했어요",
  );
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await page.getByRole("button", { name: "다시 시도하기" }).click();
  const bar = page.getByRole("progressbar");
  await expect(bar).toHaveAttribute("aria-valuenow", "33");
  await shot(page, "04-preparing");
  await expect(bar).toHaveAttribute("aria-valuenow", "50");
  await expect(
    page.getByRole("heading", { name: /지우 동화 준비가.*50% 끝났어요/ }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("4,900원");
  await expect(page.locator("main")).toContainText(
    "결제한 뒤 24시간 안에 이메일로",
  );
  await expect(page.locator("main")).not.toContainText(
    /무료|완성|그리고 있어요/,
  );
  await expect(page.locator("main img")).toHaveCount(0);
  await shot(page, "05-payment");
  const stranger = await request.get(path);
  expect(await stranger.text()).not.toContain("지우");
  await page.getByRole("button", { name: "동화 만들기 시작" }).click();
  await expect(page.getByText("새해 동화 신청을 받았어요")).toBeVisible();
  await shot(page, "06-received");
  expect(new URL(page.url()).pathname).toBe(path);
  await page.goto("/admin/storybook");
  await page.getByLabel("관리자 키").fill(process.env.TEST_STORYBOOK_TOKEN!);
  await page.getByRole("button", { name: "관리 화면 열기" }).click();
  await expect(page.getByText("story@example.com")).toBeVisible();
  await expect(
    page.getByText(/결제 완료 · 우리 아이 새해 동화 · 4,900원/),
  ).toBeAttached();
  await expect(page.getByText(/내려받기/)).toHaveCount(0);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "동의 확인함" }).click();
  await expect(page.getByText(/동의 확인함 ·/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /내려받기/ }).click();
  const file = await download;
  expect(await file.failure()).toBeNull();
  expect((await request.get(file.url())).status()).toBe(404);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "발송 시각 기록" }).click();
  await expect(page.getByText(/발송 기록 ·/)).toBeVisible();
  expect(outside).toEqual([]);
});
test("320px · 긴 이름, 동작 줄이기, 새로고침과 직접 삭제", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await (await start(page, 320)).click();
  await expect(page.getByText(/결제 총액/)).toBeVisible();
  await expect(page.getByText("5장", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.reload();
  await page.getByText("지금 지우기").click();
  await expect(page.getByText("사진과 답을 지웠어요")).toBeVisible();
  await page.reload();
  await expect(page.getByText("이야기 고르기")).toBeVisible();
});
