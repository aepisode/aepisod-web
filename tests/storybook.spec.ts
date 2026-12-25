import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { seasons, type Season } from "../src/products/storybook/product";
import { ga, intercept, origin } from "./measurement";

const path = "/product/storybook";
const ad =
  "?utm_source=meta&utm_medium=paid&utm_campaign=xmas_storybook_2612&utm_content=a_collage";
async function shot(page: Page, id: Season, name: string) {
  const folder = ".local/screenshots/storybook/" + id + "/";
  mkdirSync(folder, { recursive: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.querySelectorAll("main img"), (img) =>
        (img as HTMLImageElement).decode(),
      ),
    );
  });
  await page.screenshot({
    path: folder + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function start(page: Page, id: Season, width = 375) {
  const sale = seasons[id];
  await page.setViewportSize({ width, height: 812 });
  const response = await page.goto(
    path + "/" + id + (id === "christmas" ? ad : ""),
  );
  if (id === "christmas") {
    await page.waitForFunction(() =>
      sessionStorage.getItem("ae-book-visit-christmas"),
    );
    await page.reload();
    await page.goto(path + "/" + id);
  }
  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  const main = page.locator("main");
  await expect(main).not.toContainText(/무료|원|4,900/);
  await expect(main).toContainText(sale.title);
  await expect(main).not.toContainText("예시 그림이에요");
  if (width === 375) await shot(page, id, "01-start");
  await page.getByRole("button", { name: "우리 아이 동화 만들기" }).tap();
  await expect(
    page.getByRole("heading", { name: "어떤 이야기로 만들까요?" }),
  ).toBeVisible();
  const next = page.getByRole("button", { name: "다음" });
  await expect(next).toBeDisabled();
  await expect(main).not.toContainText(
    seasons[id === "christmas" ? "newyear" : "christmas"].choices[0].title,
  );
  for (const choice of sale.choices)
    await expect(main).toContainText(choice.title);
  if (width === 375) await shot(page, id, "02-choices");
  await page.getByRole("button", { name: /직접 정할래요/ }).click();
  const idea = page.getByLabel("원하는 이야기");
  await expect(idea).toHaveAttribute("maxlength", "100");
  await idea.fill("피 카 츄랑 놀기");
  await expect(next).toBeDisabled();
  await expect(main.getByRole("alert")).toContainText("다시 적어");
  for (const text of sale.ideas)
    await expect(page.getByRole("button", { name: text })).toBeVisible();
  await page.getByRole("button", { name: sale.ideas[0] }).click();
  await expect(idea).toHaveValue(sale.ideas[0]);
  if (width === 375) await shot(page, id, "02-custom");
  if (width === 375)
    await page
      .getByRole("button", { name: new RegExp(sale.choices[0].title) })
      .click();
  await next.click();
  const name =
    width !== 375 ? "가나다라마바사봄" : id === "christmas" ? "지우" : "봄";
  await page.getByLabel(/아이 이름/).fill(name);
  await page.getByRole("button", { name: "6살" }).click();
  await next.click();
  await expect(main).toContainText(
    name + (name.endsWith("봄") ? "이와" : "와"),
  );
  await page.getByRole("button", { name: "엄마" }).click();
  await page.getByRole("button", { name: "아빠" }).click();
  await next.click();
  await page.getByLabel("아이의 말이나 행동").fill(sale.memory);
  await next.click();
  await page.getByLabel("이메일").fill(id + "@example.com");
  await expect(next).toBeDisabled();
  await page.getByLabel("보호자 휴대폰 번호").fill("010-0000-0000");
  await next.click();
  const count = width === 375 ? 1 : 5;
  await page
    .locator('input[type="file"]')
    .setInputFiles(
      Array(count).fill(
        "public/storybook/" +
          id +
          "/" +
          (id === "newyear" ? "dad" : "1") +
          ".webp",
      ),
    );
  for (let i = 1; i <= count; i++)
    await page
      .getByLabel("사진 " + i + "에 나온 사람")
      .fill("왼쪽부터 " + name + ", 아빠");
  const submit = page.getByRole("button", { name: "다 넣었어요" });
  await expect(main).toContainText("광고나 AI 학습에 쓰지 않아요.");
  if (process.env.TEST_STORY_AI)
    for (const phrase of [
      "미국의 가상 그림사",
      "업체 보관 기간은 0일",
      "해외 이전 동의를 거부할 수 있어요",
    ])
      await expect(main).toContainText(phrase);
  const policy = await page.request.get("/legal/storybook-privacy");
  const policyText = (await policy.text()).replaceAll("<!-- -->", "");
  expect(policyText).toContain("애피소드 팀 개인정보 담당");
  expect(policyText).toContain("hapisode1219@gmail.com");
  expect(policyText).toContain("환불이나 사진 삭제");
  expect(policyText).not.toMatch(
    /사업자등록번호|사업자정보 확인|사업장 |통신판매 |tel:/,
  );
  if (process.env.TEST_STORY_AI) {
    expect(policyText).toContain("미국의 가상 그림사");
    expect(policyText).toContain("업체 보관 기간은 0일");
    await page.getByLabel("해외 이전 외 세 항목에 동의해요").check();
    await expect(page.getByLabel(/해외 AI/)).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await page.getByLabel(/해외 AI/).check();
    await expect(submit).toBeEnabled();
    await expect(
      page.getByLabel("해외 이전 외 세 항목에 동의해요"),
    ).toBeChecked();
  } else {
    for (const name of ["Vercel", "Supabase", "그로블", "Discord"])
      expect(policyText).toContain(name);
    expect(policyText).not.toContain("가상 그림사");
    await expect(page.getByLabel(/해외 AI/)).toHaveCount(0);
    await page.getByLabel("모두 동의해요").check();
    await expect(submit).toBeEnabled();
  }
  if (width === 375) await shot(page, id, "03-photos");
  return submit;
}

for (const id of ["christmas", "newyear"] as const)
  test(
    id + " 375px · 신청, 50%, 모의 결제, 문자 기록과 사진 권한",
    async ({ page, context, request }) => {
      const outside: string[] = [];
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
        outside.push(route.request().url());
        return route.abort();
      });
      const submit = await start(page, id);
      await page.route("**/product/storybook/" + id, (route) => route.abort(), {
        times: 1,
      });
      await submit.click();
      await expect(page.locator("main").getByRole("alert")).toContainText(
        "저장하지 못했어요",
      );
      await expect(page.getByRole("progressbar")).toHaveCount(0);
      await page.getByRole("button", { name: "다시 시도하기" }).click();
      const bar = page.getByRole("progressbar");
      await expect(bar).toHaveAttribute("aria-valuenow", "32");
      await shot(page, id, "04-preparing");
      await expect(bar).toHaveAttribute("aria-valuenow", "50");
      await expect(
        page.getByRole("heading", { name: /동화 준비가.*50% 끝났어요/ }),
      ).toBeVisible();
      await shot(page, id, "04-ready");
      const modal = page.getByRole("dialog");
      await expect(modal).toContainText("4,900원");
      await expect(modal).toContainText("전액 환불해 드려요");
      await expect(modal).toContainText(
        "결제와 판매자 정보는 그로블 결제 화면에서 확인할 수 있어요",
      );
      await expect(modal).toContainText("결제한 뒤 24시간 안에 이메일로");
      await expect(modal).not.toContainText("10분");
      await expect(page.locator("main")).not.toContainText(
        /사람이|완성|그리고 있어요|인증번호/,
      );
      await shot(page, id, "05-payment");
      const stranger = await request.get(path + "/" + id);
      expect(await stranger.text()).not.toContain(id + "@example.com");
      await page.getByRole("button", { name: "동화 만들기 시작" }).click();
      await expect(page.getByText(seasons[id].name)).toBeVisible();
      // Coming back before the notice arrives must not offer payment again.
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "결제를 확인하고 있어요" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "동화 만들기 시작" }),
      ).toHaveCount(0);
      await expect(page.getByText("지금 지우기")).toHaveCount(0);
      await shot(page, id, "05-waiting");
      await page
        .getByRole("button", { name: "아직 결제하지 않았어요" })
        .click();
      await expect(page.getByRole("dialog")).not.toContainText(
        "휴대폰 번호로 인증",
      );
      await page.getByRole("button", { name: "동화 만들기 시작" }).click();
      await shot(page, id, "05-groble");
      await page.getByRole("button", { name: "4,900원 결제하기" }).click();
      await expect(
        page.getByRole("heading", { name: /접수 완료/ }),
      ).toBeVisible();
      await expect(page.locator("main")).not.toContainText(
        "보호자 동의를 확인했어요",
      );
      await shot(page, id, "06-received");
      await page.goto("/admin/storybook");
      await page
        .getByLabel("관리자 키")
        .fill(process.env.TEST_STORYBOOK_TOKEN!);
      await page.getByRole("button", { name: "관리 화면 열기" }).click();
      const order = page
        .locator("section")
        .filter({ hasText: id + "@example.com" });
      await expect(order.getByText("보낼 문장 복사")).toBeVisible();
      await page.getByText("유입 경로별 하루 합계").click();
      const entry = page
        .getByText(id === "christmas" ? /utm_content=a_collage/ : /직접 방문/)
        .locator("..");
      await expect(entry).toContainText(
        "방문 1 · 시작 1 · 사진 1 · 50% 1 · 결제 클릭 2 · 완료 1",
      );
      await expect(order.getByText(/내려받기/)).toHaveCount(0);
      const endpoint = "/api/storybook/orders";
      const headers = {
        Authorization: "Bearer " + process.env.TEST_WORKER_TOKEN!,
      };
      const jobs = async () =>
        (await request.get(endpoint, { headers })).json();
      expect((await request.get(endpoint)).status()).toBe(401);
      expect((await jobs()).orders).toHaveLength(0);
      await order.getByRole("checkbox").check();
      await order.getByRole("button", { name: "보냄" }).click();
      await expect(order).toContainText(seasons[id].choices[0].title);
      await expect(order).toContainText("동의 안내 문자 발송");
      await expect(
        page.getByText(
          new RegExp("결제 완료 · " + seasons[id].name + " · 4,900원"),
        ),
      ).toBeAttached();
      await expect(page.getByText("동의 확인함")).toHaveCount(0);
      const work = (await jobs()).orders;
      expect(work).toHaveLength(1);
      expect(work[0].id).toBe(await order.getAttribute("data-order-id"));
      expect(work[0].externalAiAllowed).toBe(false);
      expect(work[0]).not.toHaveProperty("phone");
      const url = work[0].photos[0].url;
      expect((await request.get(url)).status()).toBe(401);
      const photo = await request.get(url, { headers });
      expect(photo.headers()["content-type"]).toBe("image/jpeg");
      expect(photo.headers()["cache-control"]).toContain("no-store");
      const download = page.waitForEvent("download");
      await order.getByRole("button", { name: /내려받기/ }).click();
      const file = await download;
      expect(await file.failure()).toBeNull();
      expect((await request.get(file.url())).status()).toBe(404);
      if (id === "christmas") {
        const complete = endpoint + "/" + work[0].id + "/complete";
        for (let i = 0; i < 2; i++)
          expect(
            (
              await request.post(complete, {
                headers,
                data: { delivered: true },
              })
            ).status(),
          ).toBe(204);
        expect((await request.get(url, { headers })).status()).toBe(404);
        expect((await jobs()).orders).toHaveLength(0);
        await page.reload();
      } else {
        await order.getByRole("checkbox").check();
        await order.getByRole("button", { name: "발송 시각 기록" }).click();
      }
      await expect(order.getByText(/발송 기록 ·/)).toBeVisible();
      expect(outside).toEqual([]);
    },
  );

test("320px · 시즌 분리, 직접 정한 이야기, 동작 줄이기와 직접 삭제", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page).toHaveURL(/storybook\/christmas$/);
  await (await start(page, "newyear", 320)).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.goto(path + "/christmas");
  await expect(page.getByText("우리 아이 동화 만들기")).toBeVisible();
  await page.goto(path + "/newyear");
  await expect(page.getByText("5장", { exact: true })).toBeAttached();
  await page.getByText("지금 지우기").click();
  await expect(page.getByText("사진과 답을 지웠어요")).toBeVisible();
  await page.reload();
  await expect(page.getByText("우리 아이 동화 만들기")).toBeVisible();
});

test("기본 주소에서 4개 UTM만 유지하고 외부 식별자 제거", async ({ page }) => {
  await page.goto(path + ad + "&fbclid=ignored&utm_term=ignored");
  expect(new URL(page.url()).pathname).toBe(path + "/christmas");
  expect(new URL(page.url()).search).toBe(ad);
});

test("그로블에서 돌아온 뒤 알림이 늦으면 다시 결제할 수 없고, 도착하면 접수 완료", async ({
  page,
  context,
}) => {
  await (await start(page, "newyear")).click();
  await page.getByRole("button", { name: "동화 만들기 시작" }).click();
  await expect(
    page.getByRole("button", { name: "4,900원 결제하기" }),
  ).toBeVisible();
  // A second tab still shows the simulated window while this one comes back.
  const back = await context.newPage();
  await back.goto(path + "/newyear");
  const { id } = await back.evaluate(async () => {
    const text = document.documentElement.innerHTML;
    return {
      id: text.match(/\\"initial\\":\{\\"id\\":\\"([0-9a-f-]{36})/)?.[1],
    };
  });
  expect(id).toBeTruthy();
  const url = new URL(page.url());
  await context.addCookies([
    {
      name: "ae-book-return",
      value: id!,
      domain: url.hostname,
      path: "/return",
    },
  ]);
  await back.goto("/return/storybook");
  await expect(
    back.getByRole("heading", { name: "결제 내역을 확인하고 있어요" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await context.cookies(url.origin + path)).some(
        (c) => c.name === "ae-book-arrived" && c.value === id,
      ),
    )
    .toBe(true);
  await back.goto(path + "/newyear");
  await expect(
    back.getByRole("heading", { name: "결제를 확인하고 있어요" }),
  ).toBeVisible();
  await expect(back.getByRole("button", { name: /결제/ })).toHaveCount(0);
  await page.getByRole("button", { name: "4,900원 결제하기" }).click();
  await expect(back.getByRole("heading", { name: /접수 완료/ })).toBeVisible({
    timeout: 15000,
  });
});

for (const id of ["christmas", "newyear"] as const)
  test(
    id + " 정식 주소 · 시작 화면만 GA4 방문 한 번, 신청부터 접수까지 0건",
    async ({ page, baseURL }) => {
      const requests = await intercept(page, baseURL!);
      const google = () =>
        requests.filter((r) => /google-analytics|googletagmanager/.test(r.url));
      const views = () =>
        google().filter((r) =>
          process.env.AEPISOD_TAG_FIXTURES
            ? new URL(r.url).searchParams.get("en") === "page_view" ||
              r.payload.includes("en=page_view")
            : r.url.includes("/g/collect"),
        );
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(origin + path + "/" + id + ad);
      await expect(page.getByText("우리 아이 동화 만들기")).toBeVisible();
      await expect.poll(() => views().length, { timeout: 12000 }).toBe(1);
      expect(requests.filter((r) => r.url === ga)).toHaveLength(1);
      expect(requests.filter((r) => r.url.includes("clarity"))).toEqual([]);
      const view = views()[0];
      if (process.env.AEPISOD_TAG_FIXTURES) {
        const fields = new URL(view.url).searchParams;
        expect(fields.get("dl")).toBe(origin + path + "/" + id);
        expect(fields.get("dr")).toBeFalsy();
        expect(fields.get("gcs")).toBe("G101");
        expect(fields.get("npa")).toBe("1");
        expect(fields.get("cs")).toBe("meta");
        expect(fields.get("cn")).toBe("xmas_storybook_2612");
      } else {
        expect(view.payload).toContain('"analytics_storage":"granted"');
        for (const ad of ["ad_storage", "ad_user_data", "ad_personalization"])
          expect(view.payload).toContain('"' + ad + '":"denied"');
        expect(view.payload).toContain('"page_location":"' + origin + path);
      }
      expect(view.payload).not.toContain("a_collage");
      // With the real tag, prove an event still goes out on the start screen
      // and nothing does once the application starts.
      const probe = (name: string) =>
        page.evaluate((name) => {
          const w = window as unknown as { dataLayer: IArguments[] };
          const gtag = function () {
            // eslint-disable-next-line prefer-rest-params
            w.dataLayer.push(arguments);
          } as (...args: unknown[]) => void;
          gtag("event", name);
        }, name);
      if (process.env.AEPISOD_TAG_FIXTURES) {
        await probe("probe_start");
        await expect
          .poll(() => google().some((r) => r.payload.includes("probe_start")), {
            timeout: 15000,
          })
          .toBe(true);
      }
      const counted = google().length;

      const name = id === "christmas" ? "별윤솔" : "봄다온";
      const memory = "구름콩 " + id + " 비밀 말";
      const email = id + "-measure@example.com";
      const phone = "010-1234-5678";
      const caption = "왼쪽부터 " + name + ", 엄마";
      const next = page.getByRole("button", { name: "다음" });
      await page.getByRole("button", { name: "우리 아이 동화 만들기" }).tap();
      await page.getByRole("button", { name: "뒤로" }).click();
      await page.getByRole("button", { name: "우리 아이 동화 만들기" }).tap();
      await page
        .getByRole("button", { name: new RegExp(seasons[id].choices[0].title) })
        .click();
      await next.click();
      await page.getByLabel(/아이 이름/).fill(name);
      await page.getByRole("button", { name: "6살" }).click();
      await next.click();
      await page.getByRole("button", { name: "엄마" }).click();
      await next.click();
      await page.getByLabel("아이의 말이나 행동").fill(memory);
      await next.click();
      await page.getByLabel("이메일").fill(email);
      await page.getByLabel("보호자 휴대폰 번호").fill(phone);
      await next.click();
      await page
        .locator('input[type="file"]')
        .setInputFiles(
          "public/storybook/" +
            id +
            "/" +
            (id === "newyear" ? "dad" : "1") +
            ".webp",
        );
      await page.getByLabel("사진 1에 나온 사람").fill(caption);
      await page.getByLabel("모두 동의해요").check();
      await page.getByRole("button", { name: "다 넣었어요" }).click();
      await expect(
        page.getByRole("heading", { name: /동화 준비가.*50% 끝났어요/ }),
      ).toBeVisible({ timeout: 15000 });
      const order = await page.evaluate(
        () =>
          document.documentElement.innerHTML.match(
            /\\"initial\\":\{\\"id\\":\\"([0-9a-f-]{36})/,
          )?.[1] ?? "",
      );
      const ready = page.getByRole("heading", { name: /50% 끝났어요/ });
      // Still the start screen's document: the loaded tag must stay quiet.
      if (process.env.AEPISOD_TAG_FIXTURES) {
        await probe("probe_after");
        await page.waitForTimeout(15000);
      }
      await page.reload();
      await expect(ready).toBeVisible();
      await page.goto(origin + "/legal/storybook-privacy");
      await page.goBack();
      await expect(ready).toBeVisible();
      await page.getByRole("button", { name: "동화 만들기 시작" }).click();
      await page.getByRole("button", { name: "4,900원 결제하기" }).click();
      await expect(
        page.getByRole("heading", { name: /접수 완료/ }),
      ).toBeVisible();
      await page.goto(origin + "/admin/storybook");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => dispatchEvent(new Event("pagehide")));

      expect(google().length).toBe(counted);
      expect(views()).toHaveLength(1);
      expect(requests.filter((r) => r.url.includes("clarity"))).toEqual([]);
      const payload = requests.map((r) => r.payload).join("\n");
      for (const value of [
        name,
        memory,
        email,
        phone,
        "01012345678",
        caption,
        "6살",
      ])
        expect(payload).not.toContain(value);
      if (order) expect(payload).not.toContain(order);
    },
  );
