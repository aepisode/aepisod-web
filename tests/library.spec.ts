import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import type { Article } from "../src/library/catalog";
import { drawSheets } from "../src/library/sheets";
import { clarity, ga, intercept, waitForVisit } from "./measurement";
import { port } from "./ports";

const root = "src/library/content/";
const docs: Article[] = readdirSync(root).map((f) =>
  JSON.parse(readFileSync(root + f, "utf8")),
);
const paths = [
  "/print",
  "/guide",
  ...docs.map((a) => "/" + a.section + "/" + a.slug),
];
const origin = "https://aepisod.com";
const entry = "/guide/school-entry-age";
const on = "http://127.0.0.1:" + port(43855);
const after = "http://127.0.0.1:" + port(43856);
const headers = { Host: "aepisod.com" };

test("공개 스위치, 정식 도메인, 한국 시각 신청 마감", async ({
  request,
  baseURL,
}) => {
  expect(new Set(paths).size).toBe(41);
  for (const server of [baseURL!, on, after]) {
    const closed = server === baseURL;
    const indexable = closed
      ? []
      : paths.filter((p) => server !== after || p !== entry);
    const get = (p: string) => request.get(server + p, { headers });
    const xml = await (await get("/sitemap.xml")).text();
    expect(
      [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).sort(),
    ).toEqual(indexable.map((p) => origin + p).sort());
    const robots = await (await get("/robots.txt")).text();
    expect(robots.includes("Sitemap:")).toBe(!closed);
    for (const bot of [
      "OAI-SearchBot",
      "ChatGPT-User",
      "Yeti",
      "Claude-SearchBot",
      "PerplexityBot",
      "Googlebot",
    ])
      expect(
        robots
          .split("\n\n")
          .find((rule) => rule.includes("User-Agent: " + bot + "\n")),
      ).toContain("Allow: /");
    for (const bot of [
      "ClaudeBot",
      "GPTBot",
      "Google-Extended",
      "CCBot",
      "Bytespider",
    ])
      expect(
        robots
          .split("\n\n")
          .find((rule) => rule.includes("User-Agent: " + bot + "\n")),
      ).toContain("Disallow: /\n".trim());
    const llms = await (await get("/llms.txt")).text();
    expect([...llms.matchAll(/\]\((.*?)\)/g)].map((m) => m[1])).toEqual(
      closed ? [] : [origin + "/print", origin + "/guide"],
    );
    for (const path of paths) {
      const response = await get(path);
      expect(response.status(), path).toBe(closed ? 404 : 200);
      expect(
        response.headers()["x-robots-tag"]?.includes("noindex") ?? false,
        path,
      ).toBe(!indexable.includes(path));
      const html = await response.text();
      if (indexable.includes(path))
        expect(html).not.toMatch(/name="robots"[^>]+noindex/);
      if (closed) expect(html).toBe("");
      if (path === entry && server === after) {
        expect(html).toContain("끝났어요");
        expect(html).not.toContain("일주일 남았어요");
      }
    }
    expect((await get("/guide/no-such-page")).status()).toBe(404);
    expect((await get(entry + "/closed")).status()).toBe(404);
    const home = await get("/");
    expect(await home.text()).toContain("준비 중이에요.");
    expect(home.headers()["x-robots-tag"]).toContain("noindex");
    for (const url of ["/product", "/result/example", "/share/example"])
      expect((await get(url)).status()).toBe(404);
  }
  for (const path of paths) {
    const preview = await request.get(on + path, {
      headers: { Host: "preview.vercel.app" },
    });
    expect(preview.headers()["x-robots-tag"]).toContain("noindex");
  }
  expect(
    await (
      await request.get(on + "/sitemap.xml", {
        headers: { Host: "preview.vercel.app" },
      })
    ).text(),
  ).not.toContain("<loc>");
});

test("자바스크립트 없이 정적 HTML과 원고, 링크, 표, 구조화 데이터 대조", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  const titles = new Set(),
    descriptions = new Set();
  const images = new Set<string>();
  const ids = new Set<string>(),
    anchors = new Set<string>();
  let sheets = 0,
    stories = 0,
    quizzes = 0;
  for (const path of paths) {
    expect(existsSync(".next/server/app" + path + ".html")).toBe(true);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    const doc = docs.find((a) => path.endsWith("/" + a.slug));
    const html = await response!.text();
    expect(doc ?? {}).not.toHaveProperty("review");
    expect(html).not.toContain('"review":');
    if (doc?.cta) expect(html).not.toContain(doc.cta);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBe(width);
      expect(
        await page
          .locator("table")
          .evaluateAll((tables) =>
            tables.every(
              (t) =>
                parseFloat(getComputedStyle(t).fontSize) >= 16 &&
                t.parentElement!.tabIndex === 0 &&
                t.clientWidth <= t.parentElement!.scrollWidth,
            ),
          ),
      ).toBe(true);
    }
    const state = await page.evaluate((doc) => {
      const all = (s: string) => [...document.querySelectorAll(s)];
      const text = (s: string) => document.querySelector(s)?.textContent;
      const meta = (s: string) =>
        document.querySelector(s)?.getAttribute("content");
      const canonical = document
        .querySelector("link[rel=canonical]")
        ?.getAttribute("href");
      const scripts = all('script[type="application/ld+json"]');
      const graph = JSON.parse(scripts[0].textContent!)["@graph"];
      const bodies = all('[id^="part-"]');
      const tables = (node: Element) =>
        [...node.querySelectorAll("tr")].map((row) =>
          [...row.cells].map((cell) => cell.textContent),
        );
      return {
        canonical,
        title: document.title,
        description: meta('meta[name="description"]'),
        lang: document.documentElement.lang,
        og: meta('[property="og:url"]'),
        image: meta('[property="og:image"]'),
        scriptCount: scripts.length,
        graph,
        headings: all("h1").map((h) => h.textContent),
        answer: text("article header p:nth-of-type(2)"),
        sections: bodies.map((body, i) => {
          const source = document.createElement("div");
          source.innerHTML = doc!.sections[i].html;
          const rendered = body.querySelector("div")!;
          return {
            heading: body.querySelector("h2")?.textContent,
            matches:
              rendered.textContent === source.textContent &&
              JSON.stringify(tables(rendered)) ===
                JSON.stringify(tables(source)),
          };
        }),
        faq: all("#faq h3").map((h) => ({
          q: h.textContent,
          a: h.nextElementSibling?.textContent,
        })),
        sources: all("#sources a").map((a) => ({
          name: a.textContent,
          url: a.getAttribute("href"),
          checked: a.parentElement?.querySelector("time")?.dateTime,
        })),
        links: all("a").map((a) => (a as HTMLAnchorElement).href),
        members: all("main section li a").map((a) => ({
          url: a.getAttribute("href"),
          name: a.querySelector("strong")?.textContent,
        })),
        ids: all("[id]").map((a) => a.id),
        images: all("img, image").map(
          (e) => e.getAttribute("src") ?? e.getAttribute("href")!,
        ),
        paper: all(".worksheets > section").map((e) => [
          e.querySelector("h2")?.textContent,
          e.querySelector("p")?.textContent,
          !!e.querySelector("svg[role=img]"),
        ]),
        stories: all('[id^="story-"]').map((e) => e.textContent),
        quiz: all("details").map((d) => d.parentElement!.textContent),
      };
    }, doc);
    expect(state.lang).toBe("ko");
    expect(state.headings).toHaveLength(1);
    expect(state.canonical).toBe(origin + path);
    expect(state.og).toBe(state.canonical);
    expect(state.title).toBeTruthy();
    expect(state.description).toBeTruthy();
    titles.add(state.title);
    descriptions.add(state.description);
    images.add(new URL(state.image!).pathname);
    state.images.forEach((s) => images.add(s));
    state.ids.forEach((id) => ids.add(path + "#" + id));
    for (const href of state.links) {
      const u = new URL(href);
      if (u.origin === baseURL) {
        // The footer may link only to the site privacy page besides the 41.
        expect([...paths, "/privacy"]).toContain(u.pathname);
        if (u.hash) anchors.add(u.pathname + u.hash);
      }
    }
    expect(state.scriptCount).toBe(1);
    const graph = Object.fromEntries(
      state.graph.map((item: Record<string, string>) => [item["@type"], item]),
    );
    expect(Object.keys(graph).sort()).toEqual(
      [
        "Organization",
        "WebSite",
        "BreadcrumbList",
        ...(doc ? ["Article", "FAQPage"] : ["CollectionPage", "ItemList"]),
      ].sort(),
    );
    expect(graph.Organization.name).toBe("애피소드");
    expect(graph.BreadcrumbList.itemListElement.at(-1).item).toBe(
      origin + path,
    );
    if (!doc) {
      expect(graph.CollectionPage.name).toBe(state.headings[0]);
      expect(graph.ItemList.itemListElement).toEqual(
        state.members.map(({ name, url }, i) => ({
          "@type": "ListItem",
          name,
          url: origin + url,
          position: i + 1,
        })),
      );
      expect(state.members).toHaveLength(path === "/guide" ? 24 : 15);
      continue;
    }
    expect(state.headings[0]).toBe(doc.h1);
    expect(state.description).toBe(doc.description);
    expect(state.answer).toBe(doc.answer);
    expect(state.sections).toEqual(
      doc.sections.map((s) => ({ heading: s.h2, matches: true })),
    );
    expect(state.sources).toEqual(doc.sources);
    expect(state.faq).toEqual(doc.faq);
    expect(graph.Article).toMatchObject({
      headline: doc.h1,
      datePublished: doc.published,
      author: { "@id": graph.Organization["@id"] },
      image: {
        "@type": "ImageObject",
        url: state.image,
        width: doc.section === "print" ? 1190 : 320,
        height: doc.section === "print" ? 1684 : 320,
      },
      citation: doc.sources.map((s) => s.url),
    });
    expect(graph.FAQPage.mainEntity).toEqual(
      doc.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    );
    if (doc.section === "print")
      expect(state.paper).toEqual(
        drawSheets(doc.slug).map((s) => [s.title, s.description, true]),
      );
    sheets += state.paper.length;
    if (doc.items) {
      expect(state.quiz).toHaveLength(doc.slug === "riddles" ? 60 : 50);
      for (const { q, a, hint } of doc.items)
        expect(
          state.quiz.some(
            (s) => s!.includes(q) && s!.includes(hint) && s!.includes(a),
          ),
        ).toBe(true);
      quizzes += state.quiz.length;
    }
    doc.stories?.forEach((story, i) => {
      for (const p of [story.title, ...story.paragraphs, story.ask])
        expect(state.stories[i]).toContain(p);
    });
    stories += state.stories.length;
  }
  expect([titles.size, descriptions.size, sheets, quizzes, stories]).toEqual([
    41, 41, 55, 110, 5,
  ]);
  expect([...anchors].filter((a) => !ids.has(a))).toEqual([]);
  for (const img of images)
    expect((await page.request.get(img)).status(), img).toBe(200);
  await page.close();
});

test("도안 55장 키보드 선택·인쇄, 이름 처리와 미로 교체", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route("**/*", async (route) => {
    const request = route.request();
    requests.push(
      JSON.stringify([request.url(), request.headers(), request.postData()]),
    );
    if (!request.url().startsWith(origin + "/")) return route.abort();
    const url = new URL(request.url());
    await route.fulfill({
      response: await route.fetch({
        url: on + url.pathname + url.search,
        headers: { ...request.headers(), host: "aepisod.com" },
        maxRedirects: 0,
      }),
    });
  });
  await page.addInitScript(() => {
    window.print = () => {
      document.body.dataset.printed =
        document.querySelector("[data-print]")?.id;
    };
  });
  let count = 0;
  for (const a of docs.filter((d) => d.section === "print")) {
    await page.goto(origin + "/print/" + a.slug, { waitUntil: "networkidle" });
    const input = page.getByLabel("아이 이름", { exact: true });
    const svg = page.locator(".sheet svg").first();
    const long = "봄별여름솔가을윤";
    const samples = ["별윤", "채봄아", "", long];
    if (a.slug !== "emotion-cards") {
      await expect(input).toHaveAttribute("data-clarity-mask", "true");
      for (const sample of samples) {
        await input.fill(sample);
        const label = sample
          ? sample + (sample.endsWith("윤") ? "이" : "")
          : "우리 아이";
        if (a.slug === "name-tags")
          await expect(svg.locator("text").nth(2)).toHaveText(sample || "이름");
        else
          await expect(svg).toHaveAttribute(
            "aria-label",
            new RegExp("^" + label + "의 "),
          );
      }
      if (a.slug === "hangul-tracing")
        expect(
          await svg.locator("text").evaluateAll((ts) =>
            ts
              .slice(2, 10)
              .map((t) => t.textContent)
              .join(""),
          ),
        ).toBe(long);
    }
    if (a.slug === "maze") {
      const first = await svg.innerHTML();
      const newMaze = page.getByRole("button", { name: /새 미로/ }).first();
      await newMaze.focus();
      await page.keyboard.press("Enter");
      expect(await svg.innerHTML()).not.toBe(first);
    }
    const links = page
      .getByRole("navigation", { name: "도안 바로가기" })
      .getByRole("link");
    for (let i = 0; i < (await links.count()); i++) {
      await links.nth(i).focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      const paper = page.locator("#sheet-" + i);
      await expect(
        paper.getByRole("button", { name: /인쇄하기/ }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("body")).toHaveAttribute(
        "data-printed",
        "sheet-" + i,
      );
      const outside = await paper.locator("svg").evaluate((svg) =>
        [...svg.querySelectorAll("text,image,rect,circle,path")]
          .filter((node) => {
            const b = (node as SVGGraphicsElement).getBBox();
            return (
              b.x < 0 ||
              b.y < 0 ||
              b.x + b.width > 794.1 ||
              b.y + b.height > 1123.1
            );
          })
          .map((node) => node.tagName),
      );
      expect(outside, a.slug + " " + i).toEqual([]);
      if (process.env.CHECK_PDF) {
        // 인쇄 대화 상자를 대신해 호출 시 선택되어 있던 한 장에 동일한 인쇄 CSS를 적용한다.
        await paper.evaluate((node) => node.setAttribute("data-print", ""));
        await page.pdf({
          path: ".local/pdfs/" + a.slug + "-" + (i + 1) + ".pdf",
          preferCSSPageSize: true,
          printBackground: true,
        });
        await paper.evaluate((node) => node.removeAttribute("data-print"));
      }
      count++;
    }
    const stored = await page.evaluate(() =>
      JSON.stringify([
        location.href,
        history.state,
        localStorage,
        sessionStorage,
        document.cookie,
        "dataLayer" in window,
        "clarity" in window,
      ]),
    );
    // Printables report the visit to GA only. Nothing replays the name field.
    expect(stored.endsWith("true,false]")).toBe(true);
    for (const sample of samples.filter(Boolean)) {
      const data =
        stored +
        JSON.stringify(await context.storageState({ indexedDB: true })) +
        requests.join("\n");
      expect(
        data.includes(sample) || data.includes(encodeURIComponent(sample)),
      ).toBe(false);
    }
  }
  expect(
    requests.filter(
      (r) =>
        !r.startsWith('["' + origin + "/") && !r.startsWith('["' + ga + '"'),
    ),
  ).toEqual([]);
  expect(errors).toEqual([]);
  expect(count).toBe(55);
});

test("검색 유입은 서비스 이름만, 인쇄 화면은 조회만 기록", async ({ page }) => {
  const requests = await intercept(page, on);
  const guide = docs.find((d) => d.section === "guide")!.slug;
  const sent = (part: string) => requests.filter((r) => r.url.includes(part));
  const payload = () => requests.map((r) => r.payload).join("\n");
  for (const [path, options, source] of [
    ["/guide", { referer: "https://search.naver.com/?query=private" }, "naver"],
    ["/print", { referer: origin + "/result/private-order" }, ""],
    [
      "/guide/" + guide + "?utm_source=meta&utm_term=private#private",
      {},
      "meta",
    ],
  ] as const) {
    await page.goto("about:blank");
    requests.length = 0;
    await page.goto(origin + path, options);
    await waitForVisit(requests);
    await expect(page).toHaveURL(origin + path.split("?")[0]);
    expect(requests.filter((r) => r.url === ga)).toHaveLength(1);
    expect(requests.filter((r) => r.url === clarity)).toHaveLength(1);
    expect(payload()).not.toContain("private");
    if (source) expect(payload()).toContain(source);
  }
  await page.goto("about:blank");
  requests.length = 0;
  await page.goto(origin + "/print/name-tags");
  await page.getByLabel("아이 이름", { exact: true }).fill("별윤솔");
  // With a session cookie the real tag can hold the hit for a few seconds.
  await expect
    .poll(() => sent(".google-analytics.com/g/collect").length, {
      timeout: 12000,
    })
    .toBeGreaterThan(0);
  await page
    .getByRole("button", { name: /인쇄하기/ })
    .first()
    .focus();
  await page.goto("about:blank");
  expect(sent("clarity.ms")).toEqual([]);
  // The stand-in script reads inputs on purpose; only the real tag proves this.
  if (process.env.AEPISOD_TAG_FIXTURES)
    expect(payload()).not.toContain("별윤솔");
});

test("검색 페이지 아래 처리방침 링크, 방문 분석을 끄면 GA4와 Clarity 0건", async ({
  page,
}) => {
  const requests = await intercept(page, on);
  const guide = docs.find((d) => d.section === "guide")!.slug;
  for (const path of ["/print", "/guide/" + guide]) {
    await page.goto(origin + path);
    await waitForVisit(requests);
    const link = page.locator("footer").getByRole("link", {
      name: "개인정보 처리방침",
    });
    await expect(link).toHaveAttribute("href", "/privacy");
  }
  await page.goto(origin + "/privacy");
  await page.getByRole("button", { name: "방문 분석 끄기" }).click();
  await expect(page.getByRole("status")).toContainText("껐어요");
  requests.length = 0;
  for (const path of [
    "/print",
    "/guide",
    "/guide/" + guide,
    "/print/name-tags",
  ]) {
    await page.goto(origin + path, {
      referer: "https://search.naver.com/?query=private",
    });
    await page.waitForLoadState("networkidle");
  }
  await page.waitForTimeout(1000);
  expect(requests).toEqual([]);
  expect(
    (await page.context().cookies(origin)).filter((c) =>
      /^_(ga|clck|clsk)/.test(c.name),
    ),
  ).toEqual([]);
});
