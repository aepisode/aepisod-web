import { actionManifest } from "./action-manifest";
import { test, expect, type Page, type Response } from "@playwright/test";
import { products } from "../src/products/registry";
import type { Product, Chapter } from "../src/products/types";
import { readFileSync } from "node:fs";
import { pillars } from "../src/questions/calendar";

const priceText = /[0-9,]+원|할인/;
const folder = ".local/screenshots/";
const nickname = "구름콩",
  email = "owner@example.com";
const utm =
  "?utm_source=local&utm_medium=social&utm_term=story&utm_content=card&utm_campaign=launch";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (i) => i.decode()));
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  await page.screenshot({
    path: folder + name + ".png",
    animations: "disabled",
  });
}
async function quiz(page: Page, p: Product, shot = false, outsideAge = false) {
  for (const [i, q] of p.questions.entries()) {
    const next = button(
      page,
      i === p.questions.length - 1 ? "무료 결과 보기" : "다음",
    );
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(priceText);
    if (q.type === "name") {
      const field = page.getByLabel("아이 이름", { exact: true });
      await expect(page.locator("h1")).toHaveText("아이의 이름은 무엇인가요?");
      await expect(field).toHaveAccessibleDescription(
        "본명 대신 별명을 적어도 돼요.",
      );
      await expect(field).toHaveAttribute("placeholder", "예: 도윤");
      await field.fill("🥕");
      await expect(page.locator("main [role=alert]")).toBeVisible();
      await field.fill("가".repeat(20));
      await expect(next).toBeDisabled();
      await field.fill(nickname);
    } else if (q.type === "birth") {
      const field = page.getByLabel("양력 생일");
      await field.fill("20210229");
      await expect(page.getByText(/달력에 없는/)).toBeVisible();
      await field.fill(q.id === "character" ? "20200401" : "19880705");
    } else if (q.type === "time") {
      await page.getByLabel("정확히 알아요", { exact: true }).check();
      await page.locator("input[type=time]").fill("13:50");
    } else {
      const inputs = page.getByRole(q.pick ? "checkbox" : "radio");
      await inputs.first().check();
      if (q.pick) {
        if (await inputs.nth(1).isChecked()) await inputs.nth(1).uncheck();
        await expect(next).toBeDisabled();
        await inputs.nth(1).check();
      }
    }
    if (i === 0 && shot) await capture(page, p.slug + "/question");
    await next.tap();
    if (q.id === "character" && outsideAge) {
      await expect(
        page.getByText("4~7세 아이에게 맞춘 글이에요. 그래도 볼까요?"),
      ).toBeVisible();
      await button(page, "계속하기").tap();
    }
  }
  await expect(page.getByText("결제하면 열리는 글")).toBeVisible();
}
async function consent(page: Page) {
  await page.locator("button.action:not(.secondary)").tap();
  const submit = button(page, "결제하러 가기");
  await expect(page.getByText("출시 기념 50% 할인 14,900원")).toBeVisible();
  await expect(
    page.getByText("12월 31일까지 · 1월 1일부터 29,900원"),
  ).toBeVisible();
  await page.getByLabel("결과를 다시 받을 이메일").fill(email);
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox", { name: "모두 동의" }).check();
  await expect(submit).toBeEnabled();
  await submit.tap();
}
test("결제 전 본문을 읽어도 동의 상태가 유지되고 모두 동의는 네 항목과 연동된다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/product/" + products[0].slug + "/start");
  await quiz(page, products[0]);
  await page.locator("button.action:not(.secondary)").tap();
  const group = page.getByRole("group", { name: "결제 전 동의" });
  const all = group.getByRole("checkbox", { name: "모두 동의" });
  const items = group.locator("input[required]");
  const details = group.getByRole("button");
  const bodies = group.locator("p");
  const submit = button(page, "결제하러 가기");
  await expect(items).toHaveCount(4);
  await expect(group.locator("input:checked")).toHaveCount(0);
  await expect(group.locator("button[aria-expanded=false]")).toHaveCount(4);
  await expect(group.locator("p:visible")).toHaveCount(0);
  await details.first().tap();
  await expect(bodies.first()).toBeVisible();
  await expect(group.locator("p:visible")).toHaveCount(1);
  await expect(group.locator("input:checked")).toHaveCount(0);
  await items.first().check();
  await details.first().tap();
  await expect(bodies.first()).toBeHidden();
  await expect(items.first()).toBeChecked();
  await expect(all).toBeChecked({ indeterminate: true });
  await all.tap();
  await expect(group.locator("input[required]:checked")).toHaveCount(4);
  await expect(submit).toBeDisabled();
  await page.getByLabel("결과를 다시 받을 이메일").fill(email);
  await expect(submit).toBeEnabled();
  await items.last().uncheck();
  await expect(all).toBeChecked({ indeterminate: true });
  await expect(submit).toBeDisabled();
  await items.last().check();
  await expect(all).toBeChecked();
  await all.uncheck();
  await expect(group.locator("input:checked")).toHaveCount(0);
  await expect(submit).toBeDisabled();
  for (const box of await items.all()) await box.check();
  await expect(all).toBeChecked();
  await expect(submit).toBeEnabled();
});
function chaptersFor(p: Product): Chapter[] {
  return JSON.parse(
    readFileSync(".local/editorial/samples/" + p.slug + ".json", "utf8"),
  ).chapters;
}
const secretFor = (p: Product) => {
  const block = chaptersFor(p).at(-1)!.blocks.at(-1)!;
  if (!("lines" in block)) throw Error("Missing last card");
  return block.lines[0];
};
for (const width of [375, 320, 1280])
  for (const p of products)
    test(
      "구매부터 공유 해제까지 " + width + " " + p.slug,
      async ({ page, browser, baseURL }) => {
        await page.setViewportSize({
          width,
          height: width === 320 ? 640 : 812,
        });
        const shot = width === 375,
          secret = secretFor(p);
        const leaks: string[] = [],
          responses: Promise<void>[] = [];
        const inspect = (response: Response) => {
          if (
            response.status() === 200 &&
            /text|json|javascript/.test(
              response.headers()["content-type"] ?? "",
            )
          )
            responses.push(
              response.text().then(
                (t) => {
                  if (
                    t.includes(secret) ||
                    locked.some((line) => t.includes(line))
                  )
                    leaks.push("paid");
                },
                () => {},
              ),
            );
        };
        const locked = chaptersFor(p).map((c) => {
          const passages = c.blocks.flatMap((b) =>
            "text" in b
              ? [b.text]
              : "lines" in b
                ? b.lines
                : "items" in b
                  ? b.items
                  : b.rows.flat(),
          );
          return passages.sort((a, b) => b.length - a.length)[0].slice(0, 24);
        });
        const chart = pillars({ year: 2020, month: 4, day: 1 }, 830);
        let sent = false;
        const counts: string[] = [];
        page.on("response", inspect);
        page.on("request", (req) => {
          const raw =
            decodeURI(req.url()) +
            " " +
            (req.postData() ?? "") +
            " " +
            JSON.stringify(req.headers());
          if (
            [
              "2020-04-01",
              "20200401",
              "19880705",
              "13:50",
              chart.year + chart.month + chart.day + chart.hour,
              "庚子己卯甲戌辛未",
            ].some((s) => raw.includes(s))
          )
            leaks.push("birth");
          if (!req.url().startsWith(baseURL!) && !req.url().startsWith("blob:"))
            leaks.push("external");
          if (decodeURI(req.url()).includes(nickname)) leaks.push("nickname");
          if (!sent && !req.headers()["next-action"] && raw.includes(nickname))
            leaks.push("private");
          if (req.headers()["next-action"]) {
            const data = req.postDataJSON()[0];
            if (data.answers) sent = true;
            if (data.stage) {
              counts.push(data.stage);
              expect(Object.keys(data).sort()).toEqual([
                "landing",
                "product",
                "source",
                "stage",
              ]);
              expect(Object.keys(data.source)).toHaveLength(5);
            }
            if (
              !sent &&
              (raw.includes(nickname) ||
                /"(?:answers|guardian|character|plays|talents|concern|situation|moment)"/.test(
                  raw,
                ))
            )
              leaks.push("private");
          }
        });
        await page.goto((p === products[0] ? "/" : "/product/" + p.slug) + utm);
        await expect(page).toHaveURL(
          new RegExp(p.slug + "\\?utm_source=local"),
        );
        await expect(page.locator("main")).not.toContainText(priceText);
        await expect(
          page.getByRole("heading", { name: "자주 묻는 질문" }),
        ).toBeVisible();
        await expect(page.locator("main dt")).toHaveText(
          p.sales.benefits.map((benefit) => benefit.title),
        );
        await expect(page.locator("main")).not.toContainText(
          /견본|자주 묻는 것/,
        );
        await capture(page, p.slug + (shot ? "/sale" : "/" + width + "-sale"));
        const start = button(page, p.sales.startCta);
        await expect(start).toHaveCount(2);
        await start.first().tap();
        await quiz(page, p, shot);
        await page.reload();
        await expect(page.getByText("결제하면 열리는 글")).toBeVisible();
        await capture(page, p.slug + (shot ? "/free" : "/" + width + "-free"));
        await expect(
          page.getByText("지금 열면 50% 할인 14,900원"),
        ).toBeVisible();
        await expect(
          page.getByText("1월 1일부터는 29,900원이에요"),
        ).toBeVisible();
        const stored = await page.evaluate(
          () =>
            JSON.stringify(sessionStorage) +
            JSON.stringify(localStorage) +
            JSON.stringify(history.state),
        );
        expect(stored).toContain(nickname);
        expect(stored).not.toMatch(/20200401|19880705|13:50|경자기묘갑술/);
        const download = page.waitForEvent("download");
        await button(page, "이미지 저장").first().tap();
        await (
          await download
        ).saveAs(folder + p.slug + "/card-" + width + ".png");
        if (shot) {
          await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
          await capture(page, p.slug + "/price");
        }
        if (width === 320 && p === products[0]) {
          await page.route("**/product/*/start**", async (route) => {
            if (
              !route.request().headers()["next-action"] ||
              !route.request().postDataJSON()[0]?.answers
            )
              return route.continue();
            await route.fetch();
            await route.abort();
          });
        }
        await consent(page);
        if (width === 320 && p === products[0]) {
          await expect(
            page.getByText("결제 화면을 열지 못했어요"),
          ).toBeVisible();
          await page.unroute("**/product/*/start**");
          await button(page, "다시 하기").tap();
        }
        await expect(
          page.getByRole("heading", { name: "모의 결제" }),
        ).toBeVisible({ timeout: 15000 });
        expect(counts).toEqual(["start", "free", "checkout"]);
        const resultURL = page.url();
        const privatePage = await page.request.get(resultURL);
        expect(privatePage.headers()["cache-control"]).toContain("no-store");
        expect(privatePage.headers()["x-robots-tag"]).toContain("noindex");
        expect(privatePage.headers()["referrer-policy"]).toBe("no-referrer");
        expect(await privatePage.text()).not.toContain(secret);
        page.off("response", inspect);
        await Promise.all(responses);
        expect(leaks).toEqual([]);
        const other = await browser.newContext();
        const guest = await other.newPage();
        await guest.goto(baseURL + "/return/" + p.slug);
        await expect(
          guest.getByText("이 기기에서는 열 수 없어요"),
        ).toBeVisible();
        await guest.goto(resultURL);
        await expect(
          guest.getByText("이 기기에서는 열 수 없어요"),
        ).toBeVisible();
        const pending = await page.request.get("/return/" + p.slug);
        expect(await pending.text()).toContain("결제를 확인하고 있어요");
        await button(page, "결제 취소").tap();
        await button(page, "이어서 열기").tap();
        const disconnect = width === 320 && p === products[0];
        if (disconnect) {
          const actions = await actionManifest();
          await page.route("**/result/*", (route) =>
            actions[route.request().headers()["next-action"]]?.exportedName ===
            "generateResult"
              ? route.abort()
              : route.continue(),
          );
        }
        await page.getByText(/모의 결제하기/).tap();
        if (disconnect) {
          await expect(button(page, "다시 만들기")).toBeVisible();
          await page.unroute("**/result/*");
          await button(page, "다시 만들기").tap();
        }
        await expect(
          page.getByText(secret, { exact: false }).first(),
        ).toBeVisible({ timeout: 20000 });
        expect(page.url()).toBe(resultURL);
        expect((await page.request.get("/return/" + p.slug)).url()).toBe(
          resultURL,
        );
        expect(
          await page.evaluate(() => JSON.stringify(sessionStorage)),
        ).not.toContain(nickname);
        await capture(
          page,
          p.slug + (shot ? "/paid-top" : "/" + width + "-paid"),
        );
        await page.locator("#contents summary").tap();
        await page.locator('a[href="#chapter-6"]').tap();
        if (shot) await capture(page, p.slug + "/paid-middle");
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        if (shot) await capture(page, p.slug + "/paid-end");
        const card = page.waitForEvent("download");
        await button(page, "이미지 저장").last().tap();
        await (
          await card
        ).saveAs(folder + p.slug + "/paid-card-" + width + ".png");
        await guest.reload();
        expect(await guest.content()).not.toContain(secret);
        await button(page, "공유 켜기").tap();
        const share = page.getByText("공유 카드 보기");
        const url = await share.getAttribute("href");
        const response = await guest.goto(new URL(url!, resultURL).href);
        const text = await response!.text();
        for (const value of [
          email,
          secret,
          resultURL.split("/").pop()!,
          "고집과 떼쓰기",
          "캐릭터를 찾는 데만",
          "경자기묘갑술",
        ])
          expect(text).not.toContain(value);
        await expect(
          guest.getByText(nickname + "이", { exact: true }),
        ).toBeVisible();
        await expect(guest.getByText("우리 아이도 보기")).toHaveAttribute(
          "href",
          "/product/" + p.slug,
        );
        await share.tap();
        await expect(page.getByText("우리 아이도 보기")).toBeVisible();
        if (shot) await capture(page, p.slug + "/share");
        await page.goBack();
        await button(page, "공유 끄기").tap();
        await expect(button(page, "공유 켜기")).toBeVisible();
        await guest.reload();
        await expect(guest.getByText(nickname + "이")).toHaveCount(0);
        await button(page, "공유 켜기").tap();
        expect(await share.getAttribute("href")).not.toEqual(url);
        const mail = await page
          .getByText("로컬 메일에서 다시 열기")
          .getAttribute("href");
        await guest.goto(new URL(mail!, resultURL).href);
        await expect(
          guest.getByText(secret, { exact: false }).first(),
        ).toBeVisible();
        expect(guest.url()).toBe(resultURL);
        await guest.goto(new URL(mail!, resultURL).href);
        await expect(guest.getByText(/링크가 만료됐어요/)).toBeVisible();
        expect(leaks).toEqual([]);
        await other.close();
      },
    );
test("소개와 별칭, 잘못된 주소", async ({ request }) => {
  for (const path of ["main", "missing", "constructor"])
    expect((await request.get("/product/why/" + path)).status()).toBe(404);
  for (const path of ["little-mountain", "bedtime", "sun-letter", "mountain"])
    expect(
      (await request.get("/product/" + path, { maxRedirects: 0 })).status(),
    ).toBe(404);
  expect((await request.get("/product", { maxRedirects: 0 })).status()).toBe(
    200,
  );
});
for (const p of products)
  test("상품 정의만으로 결과 만들기 · " + p.slug, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    const landing = Object.keys(p.landings).find((k) => k !== "main");
    const path = "/product/" + p.slug + (landing ? "/" + landing : "");
    await page.goto(path);
    await button(page, p.sales.startCta).first().tap();
    await button(page, "이전").tap();
    await expect(page).toHaveURL(new RegExp(path + "$"));
    await button(page, p.sales.startCta).last().tap();
    await quiz(page, p);
    await button(page, "답 고치기").tap();
    await quiz(page, p);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await consent(page);
    await page.getByText(/모의 결제하기/).tap();
    await expect(
      page.getByText(secretFor(p), { exact: false }).first(),
    ).toBeVisible({ timeout: 15000 });
    await button(page, "공유 켜기").tap();
    await page.getByText("공유 카드 보기").tap();
    await expect(
      page.getByText(nickname + "이", { exact: true }),
    ).toBeVisible();
  });
test("그림을 불러오지 못해도 시작 가능", async ({ page }) => {
  await page.route("**/portraits.png", (r) => r.abort());
  await page.goto("/product/why");
  await expect(page.getByText(/그림을 불러오지 못했어요/)).toBeVisible();
  await button(page, "우리 아이 속마음 보기").first().tap();
  await expect(page.getByRole("radio").first()).toBeVisible();
});
test("다른 주인 쿠키로 결제·생성·공유 액션을 직접 요청하면 거절", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  for (const tab of [guest, page]) {
    await tab.goto(baseURL + "/product/why/start");
    await quiz(tab, products[0]);
    await consent(tab);
    await expect(tab.getByRole("heading", { name: "모의 결제" })).toBeVisible();
  }
  expect((await other.cookies()).some((c) => c.name === "ae-owner")).toBe(true);
  const actions = await actionManifest();
  const expected = ["payOrder", "generateResult", "changeShare"];
  const denied = new Set<string>();
  await page.route("**/result/*", async (route) => {
    const req = route.request(),
      headers = req.headers(),
      name = actions[headers["next-action"]]?.exportedName;
    if (!expected.includes(name)) return route.continue();
    const [input] = req.postDataJSON();
    const response = await other.request.post(req.url(), {
      headers: {
        Origin: baseURL!,
        Accept: "text/x-component",
        "Next-Action": headers["next-action"],
        "Content-Type": headers["content-type"],
      },
      data: req.postDataBuffer()!,
    });
    const body = await response.text();
    if (
      response.ok() &&
      body.includes('"ok":false') &&
      body.includes("결과를 만든 브라우저에서 열어 주세요.") &&
      !body.includes(input.id) &&
      !body.includes(nickname)
    )
      denied.add(name);
    await route.continue();
  });
  await page.getByText(/모의 결제하기/).click();
  await button(page, "공유 켜기").click();
  await expect(page.getByText("공유 카드 보기")).toBeVisible();
  expect([...denied]).toEqual(expected);
  await other.close();
});
test("소개별 기본 답, 변경, 탭 복원과 생일 다시 입력", async ({ page }) => {
  await page.goto("/product");
  await expect(page.locator("main")).not.toContainText(priceText);
  for (const [key, landing] of Object.entries(products[0].landings)) {
    if (key === "main") continue;
    await page.goto("/product/why/" + key);
    await expect(page.locator("main")).not.toContainText(priceText);
    await button(page, "우리 아이 속마음 보기").first().click();
    await expect(
      page
        .getByRole("radio")
        .nth(Object.keys(products[0].landings).indexOf(key) - 1),
    ).toBeChecked();
    expect(landing.defaults?.concern).toBe(key);
  }
  await button(page, "다음").click();
  await page.getByRole("radio").first().check();
  await page.goBack();
  await page.getByRole("radio").first().check();
  await button(page, "다음").click();
  await expect(button(page, "다음")).toBeDisabled();
  await page.goto("/product/talent/start");
  await page.getByRole("radio").first().check();
  await button(page, "다음").click();
  await page.getByLabel("아이 이름").fill("가나다라마바사아");
  await button(page, "다음").click();
  await page.getByLabel("양력 생일").fill("20200401");
  await button(page, "다음").click();
  await expect(page.getByText("정확히 알아요")).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("양력 생일")).toHaveValue("20200401");
  await page.reload();
  await expect(page.getByLabel("양력 생일")).toHaveValue("");
  await page.getByLabel("양력 생일").fill("20300101");
  await expect(button(page, "다음")).toBeDisabled();
  await page.getByLabel("양력 생일").fill("20000501");
  await button(page, "다음").click();
  await button(page, "계속하기").click();
  await page.getByText("태어난 시간을 몰라요").click();
  await button(page, "다음").click();
  await expect(page.getByRole("checkbox")).toHaveCount(8);
});

test("결제 확인, 지연, 생성, 재시도, 실패, 환불, 만료, 판매 쉼과 이메일 오류 화면", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const [state, text] of Object.entries({
    checking: "결제를 확인하고 있어요",
    late: "확인이 조금 늦어지고 있어요",
    writing: "콩이 이야기를 쓰고 있어요",
    retry: "조금 더 걸리고 있어요",
    failed: "이야기를 완성하지 못했어요",
    refund: "환불된 이야기예요",
    expired: "보관 기간이 지난 이야기예요",
    closed: "지금은 판매를 쉬고 있어요",
    mail: "이메일을 보내지 못했어요",
  })) {
    await page.goto("/styles?state=" + state);
    await expect(page.getByText(text)).toBeVisible();
    await capture(page, "states/" + state);
  }
  await page.goto("/return/why");
  await expect(page.getByText("이 기기에서는 열 수 없어요")).toBeVisible();
  await capture(page, "states/guest");
  await page.goto("/product/together/start");
  await quiz(page, products[2]);
  await page.locator("button.action:not(.secondary)").tap();
  await button(page, "법정대리인이 아니에요").tap();
  await expect(
    page.getByText("이 이야기는 부모님이 열 수 있어요"),
  ).toBeVisible();
  await capture(page, "states/guardian");
  for (const name of ["privacy", "terms", "refund"]) {
    await page.goto("/legal/" + name);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  }
});
test("기기 시계·시간대를 바꿔도 한국 날짜, 결과와 가격이 동일", async ({
  browser,
  baseURL,
}) => {
  const snapshots: string[] = [];
  for (const timezoneId of ["Asia/Seoul", "America/Los_Angeles"]) {
    const context = await browser.newContext({ timezoneId, hasTouch: true });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2031-01-01T08:15:00Z"));
    await page.goto(baseURL + "/product/talent/start");
    await quiz(page, products[1], false, true);
    await expect(page.getByText("지금 열면 50% 할인 14,900원")).toBeVisible();
    snapshots.push(await page.locator("main").innerText());
    await context.close();
  }
  expect(snapshots[0]).toBe(snapshots[1]);
});
