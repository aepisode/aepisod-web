import { actionManifest } from "./action-manifest";
import { test, expect, type Page } from "@playwright/test";
import { products } from "../src/products/registry";

async function capture(page: Page, width: number, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page
    .locator("img")
    .evaluateAll(async (imgs) =>
      Promise.all(imgs.map((i) => (i as HTMLImageElement).decode())),
    );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: "docs/verification/" + width + "/" + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
}

for (const width of [375, 320])
  test("구매부터 공유 해제까지 " + width, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 640 });
    const nickname = "구름콩";
    const email = "sample" + width + "@example.com";
    const secret = "답을 서두르지 않고";
    const leaks: string[] = [];
    const responses: Promise<void>[] = [];
    const inspect = (response: import("@playwright/test").Response) => {
      if (
        response.status() === 200 &&
        /text|json|javascript/.test(response.headers()["content-type"] ?? "")
      )
        responses.push(
          response.text().then(
            (text) => {
              if (
                text.includes(secret) ||
                text.includes("작은 걸음도, 함께 걸으면")
              )
                leaks.push("paid");
            },
            () => {},
          ),
        );
    };
    page.on("response", inspect);
    page.on("request", (req) => {
      if (
        decodeURIComponent(new URL(req.url()).search).includes(nickname) ||
        req.postData()?.includes("2020-04-01")
      )
        leaks.push("private");
    });
    await page.goto("/?utm_source=local");
    await expect(page).toHaveURL(/little-mountain\?utm_source=local$/);
    await capture(page, width, "sale");
    await page.getByText("무료로 시작하기").tap();
    const name = page.getByRole("textbox");
    await expect(page.getByRole("button", { name: "다음" })).toBeDisabled();
    await name.fill(nickname);
    if (width === 320) {
      await page.route("**/product/*/start**", async (route) => {
        if (
          !route.request().headers()["next-action"] ||
          !route.request().postDataJSON()[0]?.question
        )
          return route.continue();
        await route.fetch(); // Commit the answer, then lose only the response.
        await route.abort();
      });
      await page.getByText("다음").tap();
      await expect(page.locator("main").getByRole("alert")).toContainText(
        "저장하지 못했어요",
      );
      await expect(name).toHaveValue(nickname);
      await page.unroute("**/product/*/start**");
      await page.getByText("다시 저장하기").tap();
    } else await page.getByText("다음").tap();
    const birth = page.getByLabel("양력 생일");
    await expect(birth).toBeVisible();
    await page.reload();
    await expect(birth).toBeVisible();
    await birth.fill("2020-04-01");
    await page.getByText("다음").tap();
    await expect(page.getByRole("radio").first()).toBeVisible();
    await page.goBack();
    await expect(page.getByText(/저장한 값/)).toBeVisible();
    await expect(birth).toBeVisible();
    await page.getByText("다음").tap();
    await page.getByText("새로운 놀이를 만날 때").tap();
    await capture(page, width, "question");
    if (width === 320)
      await page.route("**/result/*", (route) => {
        if (
          route.request().headers()["next-action"] &&
          "retry" in route.request().postDataJSON()[0]
        )
          return route.abort();
        return route.continue();
      });
    await page.getByText("무료 결과 보기").tap();
    if (width === 320) {
      await expect(page.getByText("다시 만들기")).toBeVisible();
      await page.unroute("**/result/*");
      await page.getByText("다시 만들기").tap();
    }
    await expect(page.getByText("결제하면 열리는 글")).toBeVisible({
      timeout: 15000,
    });
    await capture(page, width, "free");
    const resultURL = page.url();
    const privatePage = await page.request.get(resultURL);
    expect(privatePage.headers()["cache-control"]).toContain("no-store");
    expect(privatePage.headers()["x-robots-tag"]).toContain("noindex");
    expect(privatePage.headers()["referrer-policy"]).toBe("no-referrer");
    expect((await privatePage.text()).includes(secret)).toBe(false);
    page.off("response", inspect);
    await Promise.all(responses);
    expect(leaks).toEqual([]);
    const other = await browser.newContext();
    const guest = await other.newPage();
    await guest.goto(resultURL);
    await expect(
      guest.getByText("결과를 만든 브라우저에서 열어 주세요"),
    ).toBeVisible();
    await page.getByLabel("결과를 다시 받을 이메일").fill(email);
    await page.getByText(/모의 결제하기/).tap();
    await expect(page.getByText(secret, { exact: false })).toBeVisible({
      timeout: 15000,
    });
    expect(page.url() === resultURL).toBe(true);
    await capture(page, width, "paid");
    await guest.reload();
    expect((await guest.content()).includes(secret)).toBe(false);
    await page.getByText("공유 켜기").tap();
    const share = page.getByText("공유 카드 보기");
    const url = await share.getAttribute("href");
    const response = await guest.goto(new URL(url!, resultURL).href);
    const text = await response!.text();
    for (const value of [
      nickname,
      email,
      secret,
      "새로운 놀이를 만날 때",
      resultURL.split("/").pop()!,
    ])
      expect(text.includes(value)).toBe(false);
    await expect(guest.getByText(/작은 걸음도/)).toBeVisible();
    await page.getByText("공유 카드 보기").tap();
    await expect(page.getByText(/작은 걸음도/)).toBeVisible();
    await capture(page, width, "share");
    await page.goBack();
    await page.getByText("공유 끄기").tap();
    await expect(page.getByText("공유 켜기")).toBeVisible();
    await guest.reload();
    await expect(guest.getByText(/작은 걸음도/)).toHaveCount(0);
    await page.getByText("공유 켜기").tap();
    expect(await share.getAttribute("href")).not.toEqual(url);
    const mail = await page
      .getByText("로컬 메일에서 다시 열기")
      .getAttribute("href");
    await guest.goto(new URL(mail!, resultURL).href);
    await expect(guest.getByText(secret, { exact: false })).toBeVisible();
    expect(guest.url() === resultURL).toBe(true);
    await other.close();
  });

test("소개와 별칭, 잘못된 주소", async ({ request }) => {
  for (const path of ["main", "missing", "constructor"])
    expect(
      (await request.get("/product/little-mountain/" + path)).status(),
    ).toBe(404);
  expect(
    (await request.get("/product/mountain", { maxRedirects: 0 })).status(),
  ).toBe(308);
  const list = await request.get("/product", { maxRedirects: 0 });
  expect(list.status()).toBe(products.length === 1 ? 307 : 200);
});

for (const product of products)
  test("상품 정의만으로 결과 만들기 · " + product.slug, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    const path = "/product/" + product.slug;
    const landing = Object.keys(product.landings).find((key) => key !== "main");
    await page.goto(path + (landing ? "/" + landing : ""));
    await page.getByText("무료로 시작하기").tap();
    await page.getByText("이전", { exact: true }).tap();
    await expect(page).toHaveURL(
      new RegExp(path + (landing ? "/" + landing : "") + "$"),
    );
    await page.getByText("무료로 시작하기").tap();
    for (const [i, q] of product.questions.entries()) {
      if (q.type === "name") {
        const field = page.getByRole("textbox");
        await field.fill("🥕");
        await expect(page.locator("main [role=alert]")).toBeVisible();
        await field.fill("가".repeat(20));
      } else if (q.type === "birth")
        await page.getByLabel("양력 생일").fill("2020-01-01");
      else await page.getByRole("radio").first().check();
      await page
        .getByRole("button", {
          name: i === product.questions.length - 1 ? "무료 결과 보기" : "다음",
        })
        .tap();
    }
    await expect(page.getByText("결제하면 열리는 글")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await page
      .getByLabel("결과를 다시 받을 이메일")
      .fill("fiction@example.com");
    await page.getByText(/모의 결제하기/).tap();
    await expect(page.getByText(product.shareCard.body)).toBeVisible();
    await page.getByText("공유 켜기").tap();
    await page.getByText("공유 카드 보기").tap();
    await expect(page.getByText(product.shareCard.body)).toBeVisible();
  });

test("그림을 불러오지 못해도 시작 가능", async ({ page }) => {
  await page.route("**/styles/mountain.png", (route) => route.abort());
  await page.goto("/product/little-mountain");
  await expect(page.getByText(/그림을 불러오지 못했어요/)).toBeVisible();
  await page.getByText("무료로 시작하기").tap();
  await expect(page.getByRole("textbox")).toBeVisible();
});

test("다른 주인 쿠키로 수정·결제·공유 액션을 직접 요청하면 거절", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  try {
    for (const tab of [guest, page]) {
      await tab.goto(baseURL + "/product/bedtime/start");
      await tab.getByRole("textbox").fill("구름");
      await tab.getByText("다음").click();
      await expect(tab.getByRole("radio").first()).toBeVisible();
    }
    expect((await other.cookies()).some((c) => c.name === "ae-owner")).toBe(
      true,
    );
    await page.getByRole("radio").first().check();
    await page.getByText("무료 결과 보기").click();
    await expect(page.getByText("답 고치기")).toBeVisible();
    const actions = await actionManifest();
    const expected = ["editAnswers", "payOrder", "changeShare"];
    const denied: string[] = [];
    await page.route("**/result/*", async (route) => {
      const request = route.request();
      const headers = request.headers();
      const name = actions[headers["next-action"]]?.exportedName;
      if (!expected.includes(name)) return route.continue();
      const [input] = request.postDataJSON();

      // Replay only the action and body. The second context supplies its own cookies.
      const response = await other.request.post(request.url(), {
        headers: {
          Origin: baseURL!,
          Accept: "text/x-component",
          "Next-Action": headers["next-action"],
          "Content-Type": headers["content-type"],
        },
        data: request.postDataBuffer()!,
      });
      const body = await response.text();
      if (
        response.ok() &&
        body.includes('"ok":false') &&
        body.includes("결과를 만든 브라우저에서 열어 주세요.") &&
        !body.includes(input.id) &&
        !body.includes("구름")
      )
        denied.push(name);
      await route.continue();
    });
    await page.getByText("답 고치기").click();
    await page.getByText("다음").click();
    await page.getByText("무료 결과 보기").click();
    await page.getByLabel("결과를 다시 받을 이메일").fill("owner@example.com");
    await page.getByText(/모의 결제하기/).click();
    await page.getByText("공유 켜기").click();
    await expect(page.getByText("공유 카드 보기")).toBeVisible();
    expect(denied).toEqual(expected);
  } finally {
    await other.close();
  }
});
