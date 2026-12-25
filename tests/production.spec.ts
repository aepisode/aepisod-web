import { ga, clarity, intercept, origin, waitForVisit } from "./measurement";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { actionManifest } from "./action-manifest";
import { test, expect } from "@playwright/test";
import { port } from "./ports";
test("운영 서버에 견본, 모의 판매와 결제가 노출되지 않음", async ({
  page,
  request,
  baseURL,
}) => {
  for (const path of [
    "/styles",
    "/product/storybook",
    "/product/storybook/christmas",
    "/product/storybook/newyear",
    "/admin/storybook",
    "/product/why",
    "/product/talent",
    "/product/together",
    "/product/why/shy",
    "/product/why/start",
    "/return/why",
    "/legal/terms",
    "/find",
    "/product/little-mountain",
    "/product/little-mountain/start",
  ]) {
    const response = await page.goto(path);
    if (path.startsWith("/product/storybook")) {
      expect(response?.status()).toBe(200);
      await expect(page.getByText("아직 신청을 받지 않아요.")).toBeVisible();
    } else expect(response?.status()).toBe(404);
    await expect(page.getByText(/모의 결제/)).toHaveCount(0);
  }
  const photo = await request.get("/admin/storybook/photo");
  expect(photo.status()).toBe(404);
  expect((await photo.body()).length).toBe(0);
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
  for (const route of [
    "(public)/product/[slug]/page",
    "api/webhooks/groble/route",
    "api/health/db/route",
  ]) {
    const trace = `.next/server/app/${route}.js.nft.json`;
    const { files }: { files: string[] } = JSON.parse(
      readFileSync(trace, "utf8"),
    );
    expect(files.map((file) => resolve(dirname(trace), file))).toContain(root);
  }
});

test("DB 확인은 토큰 없이는 닫히고 DB 미설정은 본문 없이 실패", async ({
  request,
}) => {
  const path = "/api/health/db";
  const headers = { Authorization: "Bearer " + process.env.TEST_HEALTH_TOKEN };
  for (const [response, status] of [
    [await request.post(path), 404],
    [
      await request.post(path, {
        headers: { Authorization: headers.Authorization.slice(0, -1) + "x" },
      }),
      404,
    ],
    [
      await request.post("http://127.0.0.1:" + port(3419) + path, { headers }),
      404,
    ],
    [await request.post(path, { headers }), 503],
  ] as const) {
    expect(response.status()).toBe(status);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.text()).toBe("");
  }
});

for (const width of [320, 375, 1280])
  test("운영 준비 화면과 헤더 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 812 });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    const headers = response!.headers();
    expect(headers["x-robots-tag"]).toContain("noindex");
    expect(headers["strict-transport-security"]).toBe("max-age=31536000");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
    await expect(page.locator("main")).toHaveText(
      "애피소드준비 중이에요.개인정보 처리방침",
    );
    await expect(page.locator("input, form, button")).toHaveCount(0);
    await expect(page.locator("a")).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "개인정보 처리방침" }),
    ).toHaveAttribute("href", "/privacy");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await page.locator("img").evaluate((img: HTMLImageElement) => img.decode());
    expect(
      await page.evaluate(async () => {
        await document.fonts.ready;
        return (
          document.documentElement.scrollWidth === innerWidth &&
          document.documentElement.scrollHeight <= innerHeight &&
          [...document.fonts].some(
            (f) =>
              f.family.toLowerCase().includes("paperlogy") &&
              f.status === "loaded",
          ) &&
          [...document.fonts].some(
            (f) => f.family.includes("Pretendard") && f.status === "loaded",
          )
        );
      }),
    ).toBe(true);
    await page.screenshot({
      path: ".local/screenshots/" + width + "/ready.png",
    });
  });

test("정식 도메인의 방문만 기록하고 Next 화면 이동 뒤에는 기존 스크립트도 사라짐", async ({
  page,
  baseURL,
}) => {
  const requests = await intercept(page, baseURL!);
  const id = randomUUID();
  const secret = "구름콩";
  const query =
    "?unlistedProbe=private-probe&utm_source=naver&utm_campaign=" +
    id +
    "&utm_term=" +
    secret +
    "&answer=answer-only&email=sample@example.com&birth=2020-04-01#token-only";
  await page.goto(origin + "/" + query);
  await waitForVisit(requests);
  await expect(page).toHaveURL(origin + "/");
  expect(
    requests.filter((r) => r.url === ga || r.url === clarity),
  ).toHaveLength(2);
  for (const host of ["google-analytics.com", "clarity.ms"])
    await expect
      .poll(() =>
        requests.some(
          (r) =>
            r.url.includes(host + "/") &&
            r.url.includes("/collect") &&
            r.payload.includes("naver"),
        ),
      )
      .toBe(true);
  if (!process.env.AEPISOD_TAG_FIXTURES) {
    const google = requests.find((r) =>
      r.url.includes("google-analytics.com/g/collect"),
    )!.payload;
    for (const setting of [
      "send_page_view",
      "allow_google_signals",
      "allow_ad_personalization_signals",
    ])
      expect(google).toContain(JSON.stringify(setting) + ":false");
    const microsoft = requests.find((r) =>
      r.url.includes(".clarity.ms/collect"),
    )!.payload;
    // GA4 may keep its visitor cookie; every advertising signal stays off.
    expect(google).toContain('"analytics_storage":"granted"');
    for (const setting of ["ad_storage", "ad_user_data", "ad_personalization"])
      expect(google).toContain('"' + setting + '":"denied"');
    for (const setting of ["analytics", "ad"])
      expect(microsoft).toContain('"' + setting + '_Storage":"denied"');
  } else {
    const views = requests.filter(
      (r) => new URL(r.url).searchParams.get("en") === "page_view",
    );
    expect(views).toHaveLength(1);
    const fields = new URL(views[0].url).searchParams;
    expect(fields.get("cs")).toBe("naver");
    expect(fields.get("dl")).toBe(origin + "/");
    expect(fields.get("dr")).toBeFalsy();
    expect(fields.get("npa")).toBe("1");
    expect(fields.get("gcs")).toBe("G101");
    expect(fields.get("ngs")).toBe("1");
  }
  const cookies = (await page.context().cookies()).map((c) => c.name);
  expect(cookies.filter((name) => /^_(clck|clsk)/.test(name))).toEqual([]);
  if (process.env.AEPISOD_TAG_FIXTURES)
    expect(cookies).toEqual(expect.arrayContaining(["_ga", "_ga_RV7MJF3MGZ"]));
  for (const path of [
    "/result/" + id,
    "/share/" + id,
    "/find",
    "/product/bedtime/start",
    "/product/storybook",
    "/product/storybook/christmas",
    "/product/storybook/newyear",
    "/admin/storybook",
  ]) {
    if (page.url() !== origin + "/") {
      requests.length = 0;
      await page.goto(origin + "/");
      await waitForVisit(requests);
    }
    await page.evaluate((path) => {
      const app = window as unknown as Window & {
        next: { router: { push(path: string): void } };
      };
      app.next.router.push(path);
    }, path);
    await expect(page).toHaveURL(origin + path);
    await expect(
      page.getByText(
        path.startsWith("/product/storybook")
          ? "아직 신청을 받지 않아요."
          : "이 페이지를 찾을 수 없어요",
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(() => "clarity" in window || "dataLayer" in window),
    ).toBe(false);
    await page.evaluate(() => window.dispatchEvent(new Event("input")));
    const payload = requests.map((r) => r.payload).join("\n");
    for (const value of [
      id,
      secret,
      "answer-only",
      "sample@example.com",
      "2020-04-01",
      "token-only",
      "/result/",
      "/share/",
      "/find",
      "/start",
      "?utm_",
      "private-probe",
      "unlistedProbe",
      origin + "/?",
    ])
      expect(payload).not.toContain(value);
  }
});

test("로컬, 미리보기와 닫힌 화면에는 태그가 없음", async ({
  page,
  baseURL,
}) => {
  const requests = await intercept(page, baseURL!);
  for (const url of [
    baseURL!,
    "https://preview.vercel.app/",
    ...[
      "/product",
      "/product/bedtime",
      "/product/storybook",
      "/product/storybook/christmas",
      "/product/storybook/newyear",
      "/admin/storybook",
      "/product/together/start",
      "/product/why",
      "/product/talent",
      "/return/talent",
      "/product/little-mountain/together",
      "/product/bedtime/start",
      "/result/" + randomUUID(),
      "/share/" + randomUUID(),
      "/find",
      "/missing",
    ].map((path) => origin + path),
  ]) {
    const response = await page.goto(url);
    if (url.startsWith(origin))
      expect(response?.status()).toBe(
        url.startsWith(origin + "/product/storybook") ? 200 : 404,
      );
    await page.waitForLoadState("networkidle");
    expect(requests).toEqual([]);
  }
  const preview = await page.context().browser()!.newPage();
  try {
    const visits = await intercept(preview, "http://127.0.0.1:" + port(3419));
    await preview.goto(origin);
    await preview.waitForLoadState("networkidle");
    expect(visits).toEqual([]);
  } finally {
    await preview.close();
  }
});

for (const key of ["pushState", "replaceState"] as const)
  test(
    "직접 " + key + "로 주소를 바꿔도 원래 태그가 새 주소를 읽지 않음",
    async ({ page, baseURL }) => {
      const requests = await intercept(page, baseURL!);
      const id = randomUUID();
      await page.goto(origin, { referer: origin + "/result/" + id });
      await waitForVisit(requests);
      const target =
        (key === "pushState" ? "/result/" : "/product/") +
        id +
        "?secret=hidden-value";
      await page.evaluate(({ key, target }) => history[key]({}, "", target), {
        key,
        target,
      });
      await expect(page).toHaveURL(origin + target);
      await page.waitForLoadState("networkidle");
      expect(
        await page.evaluate(() => "clarity" in window || "dataLayer" in window),
      ).toBe(false);
      for (const request of requests) {
        expect(request.payload).not.toContain(id);
        expect(request.payload).not.toContain("hidden-value");
      }
    },
  );

test("장식 그림이 차단되어도 이름과 준비 상태를 읽을 수 있음", async ({
  page,
}) => {
  await page.route("**/styles/sun.png", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "애피소드" })).toBeVisible();
  await expect(page.getByText("준비 중이에요.")).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
});

for (const width of [320, 375, 1280])
  test("사이트 처리방침 화면 " + width, async ({ page, request }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 812 });
    const response = await page.goto("/privacy");
    expect(response?.status()).toBe(200);
    expect(response!.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(
      page.getByRole("heading", {
        name: "애피소드 개인정보 처리방침",
        level: 1,
      }),
    ).toBeVisible();
    const button = page.getByRole("button", { name: "방문 분석 끄기" });
    await expect(button).toBeEnabled();
    const box = (await button.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(56);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    const text = await page.locator("main").innerText();
    for (const fact of [
      "Google LLC",
      "Microsoft Corporation",
      "_ga_RV7MJF3MGZ",
      "2년",
      "2개월",
      "14개월",
      "30일",
      "9개월",
      "hapisode1219@gmail.com",
    ])
      expect(text).toContain(fact);
    expect(text).not.toMatch(/것들|—|–/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: ".local/screenshots/" + width + "/privacy.png",
      fullPage: true,
    });
    if (width === 375) {
      const xml = await (await request.get("/sitemap.xml")).text();
      expect(xml).not.toContain("/privacy");
      expect(await (await request.get("/robots.txt")).text()).not.toContain(
        "/privacy",
      );
    }
  });

test("방문 분석 끄기 뒤에는 GA4와 Clarity 요청과 분석 쿠키가 없고 다시 켤 수 있음", async ({
  page,
  baseURL,
}) => {
  const requests = await intercept(page, baseURL!);
  const tags = () =>
    requests.filter((r) => /google|clarity/.test(new URL(r.url).hostname));
  await page.goto(origin + "/");
  await waitForVisit(requests);
  // Cookies from an earlier visit, including ones the stand-in cannot make.
  await page.context().addCookies(
    ["_ga", "_ga_RV7MJF3MGZ", "_gid", "_clck", "_clsk"].map((name) => ({
      name,
      value: "GA1.1.1",
      domain: ".aepisod.com",
      path: "/",
    })),
  );
  const analytics = async () =>
    (await page.context().cookies(origin)).filter((c) =>
      /^_(ga|gid|clck|clsk)/.test(c.name),
    );
  expect((await analytics()).length).toBeGreaterThanOrEqual(5);

  requests.length = 0;
  await page.goto(origin + "/privacy");
  await page.getByRole("button", { name: "방문 분석 끄기" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "이 브라우저에서 방문 분석을 껐어요. 분석 쿠키도 지웠어요.",
  );
  expect(await analytics()).toEqual([]);
  for (const path of ["/", "/privacy", "/"]) {
    await page.goto(origin + path, { referer: "https://search.naver.com/" });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
  }
  expect(tags()).toEqual([]);
  expect(await analytics()).toEqual([]);
  expect(
    await page.evaluate(() => "dataLayer" in window || "clarity" in window),
  ).toBe(false);

  await page.goto(origin + "/privacy");
  await expect(page.getByRole("status")).toContainText("껐어요");
  await page.getByRole("button", { name: "방문 분석 다시 켜기" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "이 브라우저에서 방문 분석이 켜져 있어요.",
  );
  await page.goto(origin + "/");
  await waitForVisit(requests);
});
