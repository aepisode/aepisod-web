import { defineConfig } from "@playwright/test";
const production = process.env.CHECK_BUILD === "1";
const baseURL = production ? "http://127.0.0.1:3418" : "http://127.0.0.1:3417";
export default defineConfig({
  testDir: "tests",
  testMatch: production ? "**/production.spec.ts" : "**/flow.spec.ts",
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
  webServer: {
    command: production
      ? "npm start -- -p 3418"
      : "AEPISOD_E2E=1 npm run dev -- -p 3417",
    url: baseURL,
  },
});
