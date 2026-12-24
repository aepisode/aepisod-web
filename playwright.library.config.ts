import { defineConfig } from "@playwright/test";
const local = "http://127.0.0.1:";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/library.spec.ts",
  workers: 1,
  timeout: 120000,
  use: {
    channel: "chrome",
    baseURL: local + "43854",
    locale: "ko-KR",
    trace: "off",
  },
  webServer: [43854, 43855, 43856].map((port) => ({
    command:
      "node --require ./tests/library-clock.cjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p " +
      port,
    url: local + port,
    env: {
      AEPISOD_SEARCH_OPEN: port === 43854 ? "0" : "1",
      AEPISOD_DATABASE_URL: "",
      VERCEL_ENV: "production",
      LIBRARY_TIME:
        port === 43856
          ? "2027-01-01T00:00:00+09:00"
          : "2026-12-31T23:00:00+09:00",
    },
  })),
});
