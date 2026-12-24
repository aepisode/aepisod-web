import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseEnv } from "node:util";
import { checkSecrets } from "../scripts/check-secrets";

test("공개 환경 변수와 소스, 공개 파일에 DB 정보와 비밀 키가 없음", () => {
  checkSecrets(existsSync(".next/static"));
});

test("NEXT_PUBLIC과 브라우저 빌드의 이름·값 노출을 각각 거부", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "browser-check-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const dir of ["src", "public", ".next/static", ".next/server/app"])
    mkdirSync(join(cwd, dir), { recursive: true });
  writeFileSync(join(cwd, "next.config.ts"), "");
  const secret = "only-a-test-value-89271";
  const build = () => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [
        "--import",
        require.resolve("tsx"),
        resolve("scripts/check-browser.ts"),
        "--build",
      ],
      {
        cwd,
        encoding: "utf8",
        env: { NODE_ENV: "test", GROBLE_SECRET_KEY: secret },
      },
    );
    assert(!(stdout + stderr).includes(secret));
    return status;
  };
  const env = join(cwd, ".env.test");
  const js = join(cwd, ".next/static/chunk.js");
  const rsc = join(cwd, ".next/server/app/index.rsc");
  assert.equal(build(), 0);
  writeFileSync(env, "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=" + secret);
  assert.equal(build(), 1);
  writeFileSync(env, "NEXT_PUBLIC_DISCORD_PAYMENT_WEBHOOK_URL=" + secret);
  assert.equal(build(), 1);
  writeFileSync(env, "");
  writeFileSync(js, "process.env.AEPISOD_DATABASE_URL");
  assert.equal(build(), 1);
  writeFileSync(js, "");
  writeFileSync(rsc, secret);
  assert.equal(build(), 1);
  writeFileSync(rsc, "");
  assert.equal(build(), 0);
});

test("비밀번호 준비는 검증값 SQL만 출력하고 기존 설정을 덮어쓰지 않음", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "db-prepare-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = join(cwd, ".env.test");
  writeFileSync(file, "KEEP=1", { mode: 0o644 });
  const prepare = () =>
    spawnSync(
      process.execPath,
      [
        "--conditions=react-server",
        "--import",
        require.resolve("tsx"),
        resolve("scripts/prepare-db.ts"),
        "aws-1-ap-northeast-2.pooler.supabase.com",
      ],
      { cwd, encoding: "utf8", env: { NODE_ENV: "test" } },
    );
  const result = prepare();
  assert.equal(result.status, 0);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const first = readFileSync(file, "utf8");
  const values = parseEnv(first);
  assert.equal(values.KEEP, "1");
  const { password } = new URL(values.AEPISOD_DATABASE_URL!);
  assert(
    password.length >= 40 &&
      !(result.stdout + result.stderr).includes(password),
  );
  assert.match(
    result.stdout,
    /^alter role app_server login password 'SCRAM-SHA-256\$4096:[\w+/=]+\$[\w+/=]+:[\w+/=]+';\n$/,
  );
  const retry = prepare();
  assert.equal(retry.status, 1);
  assert.equal(retry.stdout, "");
  assert(!retry.stderr.includes(password));
  assert(readFileSync(file, "utf8") === first);
});
