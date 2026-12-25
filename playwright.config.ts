import { defineConfig } from "@playwright/test";
import { testSeller } from "./tests/storybook-seller";
import { randomBytes } from "node:crypto";
import { port } from "./tests/ports";
const production = process.env.CHECK_BUILD === "1";
if (!production)
  process.env.TEST_STORYBOOK_TOKEN ??= randomBytes(32).toString("hex");
if (!production)
  process.env.TEST_WORKER_TOKEN ??= randomBytes(32).toString("hex");
const baseURL = "http://127.0.0.1:" + port(production ? 3418 : 3417);
if (production)
  process.env.TEST_HEALTH_TOKEN ??=
    Math.floor(Date.now() / 1000) + "." + randomBytes(32).toString("hex");
export default defineConfig({
  testDir: "tests",
  testMatch: production
    ? "**/production.spec.ts"
    : ["**/flow.spec.ts", "**/storybook.spec.ts"],
  workers: 1,
  timeout: 60000,
  use: {
    channel: "chrome",
    baseURL,
    hasTouch: true,
    isMobile: true,
    locale: "ko-KR",
    trace: "off",
  },
  webServer: production
    ? [
        {
          command: "npm start -- -p " + port(3418),
          env: {
            VERCEL_ENV: "production",
            AEPISOD_DATABASE_URL: "",
            AEPISOD_HEALTH_TOKEN: process.env.TEST_HEALTH_TOKEN!,
          },
          url: baseURL,
        },
        {
          command: "npm start -- -p " + port(3419),
          env: {
            VERCEL_ENV: "preview",
            AEPISOD_DATABASE_URL: "",
            AEPISOD_HEALTH_TOKEN: "",
          },
          url: "http://127.0.0.1:" + port(3419),
        },
      ]
    : {
        env: {
          STORYBOOK_BUSINESS: process.env.TEST_STORY_AI
            ? JSON.stringify({ ...testSeller, aiZeroRetentionApproved: true })
            : "{}",
          STORYBOOK_AI_TRANSFER: process.env.TEST_STORY_AI ? "1" : "0",
          AEPISOD_STORYBOOK_DEMO: "1",
          AEPISOD_STORYBOOK_SEASONS: "christmas,newyear",
          STORYBOOK_WORKER_TOKEN: process.env.TEST_WORKER_TOKEN!,
          STORYBOOK_ADMIN_TOKEN: process.env.TEST_STORYBOOK_TOKEN!,
        },
        command:
          "AEPISOD_E2E=1 AEPISOD_TEXT=partial AEPISOD_TEST_NOW=2026-12-24T12:00:00+09:00 AEPISOD_E2E_STORE=" +
          Date.now() +
          "  npm run dev -- -p " +
          port(3417),
        url: baseURL,
      },
});
