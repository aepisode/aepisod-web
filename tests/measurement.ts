import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

export const origin = "https://aepisod.com";
export const ga = "https://www.googletagmanager.com/gtag/js?id=G-RV7MJF3MGZ";
export const clarity = "https://www.clarity.ms/tag/zxkrlb9syu";
const vendor = process.env.AEPISOD_TAG_FIXTURES;

// Without local vendor files, simulate SDKs that keep observing history,
// forms, and the live address after the mounting component disappears.
function script(src: string) {
  const name =
    src === ga
      ? "google.js"
      : src === clarity
        ? "clarity-tag.js"
        : src.startsWith("https://scripts.clarity.ms/")
          ? "clarity.js"
          : null;
  if (!name) return;
  if (vendor) return readFileSync(vendor + "/" + name, "utf8");
  const google = src === ga;
  const endpoint = google
    ? "https://www.google-analytics.com/g/collect"
    : "https://h.clarity.ms/collect";
  // Like gtag.js, the Google stand-in honors the documented opt-out flag.
  const quiet = google ? 'if (window["ga-disable-G-RV7MJF3MGZ"]) return; ' : "";
  return `(() => {
    const send = () => { ${quiet}navigator.sendBeacon("${endpoint}", JSON.stringify([
      location.href, document.referrer, ${google ? "window.dataLayer" : "window.clarity.q"},
      [...document.querySelectorAll("input, textarea")].map(i => i.value)
    ])); };
    for (const event of ["popstate", "input", "pagehide"]) addEventListener(event, send);
    for (const key of ["pushState", "replaceState"]) {
      const old = history[key];
      history[key] = function(...args) { old.apply(this, args); send(); };
    }
    send();
    ${google ? "for (const args of window.dataLayer) args[2]?.event_callback?.();" : ""}
  })();`;
}

export async function intercept(page: Page, local: string) {
  const requests: { url: string; payload: string }[] = [];
  // The development server hydrates only after its update socket connects.
  // It refuses a forwarded Origin, so bridge the socket from the test process.
  await page.context().routeWebSocket(/^wss:\/\/aepisod\.com\//, (ws) => {
    const { pathname, search } = new URL(ws.url());
    const server = new WebSocket(
      local.replace("http", "ws") + pathname + search,
    );
    const pending: (string | Buffer)[] = [];
    server.onopen = () => pending.splice(0).forEach((m) => server.send(m));
    server.binaryType = "arraybuffer";
    server.onmessage = (e) =>
      ws.send(typeof e.data === "string" ? e.data : Buffer.from(e.data));
    server.onclose = () => ws.close();
    ws.onMessage((m) =>
      server.readyState === WebSocket.OPEN ? server.send(m) : pending.push(m),
    );
    ws.onClose(() => server.close());
  });
  await page.context().route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if ([origin, "https://preview.vercel.app", local].includes(url.origin)) {
      // Server actions compare Origin with the local host they reach.
      const headers = req.headers();
      if (headers.origin) headers.origin = local;
      const response = await route.fetch({
        url: local + url.pathname + url.search,
        headers,
        maxRedirects: 0,
      });
      await route.fulfill({ response });
      return;
    }
    const body = req.postDataBuffer() ?? Buffer.alloc(0);
    const content = body[0] === 31 && body[1] === 139 ? gunzipSync(body) : body;
    let payload = [
      req.url(),
      JSON.stringify(req.headers()),
      content.toString(),
    ].join("\n");
    for (let i = 0; i < 2; i++)
      payload = payload.replace(/(?:%[0-9a-f]{2})+/gi, (value) =>
        decodeURIComponent(value),
      );
    requests.push({ url: req.url(), payload });
    const js = script(req.url());
    await route.fulfill({
      status: js ? 200 : 204,
      contentType: js ? "application/javascript" : "text/plain",
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
      },
      body: js,
    });
  });
  return requests;
}

export async function waitForVisit(
  requests: Awaited<ReturnType<typeof intercept>>,
) {
  for (const part of [
    ga,
    clarity,
    ".google-analytics.com/g/collect",
    ".clarity.ms/collect",
  ])
    await expect
      .poll(() => requests.some((r) => r.url.includes(part)), {
        timeout: 12000,
        message: part,
      })
      .toBe(true);
}
