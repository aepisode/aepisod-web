import { measurable } from "../src/app/measurement-paths";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { POST } from "../src/app/api/health/db/route";
import { ping } from "../src/features/health/repository";
import { trustedOrigin } from "../src/server/release";
import { pay } from "../src/features/orders/service";

test("상태 확인 질의는 빈 DB에서도 데이터 변경 없이 성공", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.transaction(async (tx) => {
    await tx.exec("set transaction read only");
    assert.equal(await ping(tx), true);
  });
});

test("운영 출처와 개발 출처를 구분하고 운영 모의 결제는 DB 연결 전에 거절", async (t) => {
  const env: NodeJS.Dict<string> = process.env;
  const previous = env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previous;
  });
  env.NODE_ENV = "production";
  assert.equal(trustedOrigin("aepisod.com", "https://aepisod.com"), true);
  for (const origin of [
    null,
    "null",
    "http://aepisod.com",
    "https://aepisod.com:8080",
    "https://aepisod.com.example.org",
    "http://localhost:3000",
  ])
    assert.equal(trustedOrigin("aepisod.com", origin), false);
  assert.equal(
    trustedOrigin("other.example.org", "https://aepisod.com"),
    false,
  );
  assert.equal(trustedOrigin("localhost:3000", "http://localhost:3000"), false);
  await assert.rejects(pay("", "", "", ""), { code: "NOT_FOUND" });
  env.NODE_ENV = "development";
  assert.equal(trustedOrigin("127.0.0.1:3417", "http://127.0.0.1:3417"), true);
  assert.equal(trustedOrigin("localhost:3000", "http://localhost:3001"), false);
  assert.equal(trustedOrigin("aepisod.com", "https://aepisod.com"), false);
});

test("만료된 DB 확인 키는 이전 배포에서도 거절", async () => {
  const env: NodeJS.Dict<string> = process.env;
  const previous = {
    NODE_ENV: env.NODE_ENV,
    AEPISOD_HEALTH_TOKEN: env.AEPISOD_HEALTH_TOKEN,
  };
  try {
    env.NODE_ENV = "production";
    const expired = Math.floor(Date.now() / 1000 - 3601) + "." + "a".repeat(64);
    env.AEPISOD_HEALTH_TOKEN = expired;
    const res = await POST(
      new Request("https://aepisod.com/api/health/db", {
        method: "POST",
        headers: { Authorization: "Bearer " + expired },
      }),
    );
    assert.equal(res.status, 404);
    assert.equal(await res.text(), "");
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
  }
});

test("실제로 등록된 정식 상품과 소개 주소만 방문 측정 허용", () => {
  for (const path of [
    "/",
    "/product",
    "/product/bedtime",
    "/product/little-mountain/together",
  ])
    assert.equal(measurable(path), true);
  for (const path of [
    "/product/bedtime/start",
    "/product/unknown",
    "/product/bedtime/unknown",
    "/product/mountain",
    "/result/123",
    "/share/123",
    "/find",
    "/?email=private",
  ])
    assert.equal(measurable(path), false);
});
