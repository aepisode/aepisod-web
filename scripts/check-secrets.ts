import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

const sensitive =
  /(?:^|_)(?:DATABASE|DB|POSTGRES(?:QL)?|SUPABASE|PGHOST|PGPASSWORD|PGUSER|PGDATABASE|PGPORT|SECRET|TOKEN$|PASSWORD|PASSWD|CREDENTIALS|APIKEY|PRIVATE_KEY|API_KEY|SERVICE_ROLE|ACCESS_TOKEN|AUTH_TOKEN|REFRESH_TOKEN|SIGNING_KEY|WEBHOOK_URL|ENCRYPTION_KEY)(?:_|$)/i;
const connection =
  /postgres(?:ql)?:\/\/|\.pooler\.supabase\.com|sb_secret_|SCRAM-SHA-256\$/i;
const names =
  /\b(?:[A-Z][A-Z0-9_]*_[A-Z0-9_]+|PG(?:HOST|PASSWORD|USER|DATABASE|PORT))\b/g;

function fail(): never {
  throw new Error(
    "브라우저에 노출될 수 있는 DB 접속 정보 또는 비밀 키가 있습니다.",
  );
}

function files(root: string) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

export function checkSecrets(build: boolean) {
  const secrets = new Set<string>();
  const exposed: string[] = [];
  function collect(env: NodeJS.Dict<string>) {
    for (const [key, value] of Object.entries(env)) {
      if (key.startsWith("NEXT_PUBLIC_")) {
        if (sensitive.test(key)) fail();
        if (value) exposed.push(value);
      }
      if (!value || key === "AEPISOD_DB" || !sensitive.test(key)) continue;
      secrets.add(value);
      if (/^postgres(?:ql)?:\/\//i.test(value)) {
        try {
          const { password } = new URL(value);
          if (password) {
            secrets.add(password);
            secrets.add(decodeURIComponent(password));
          }
        } catch {
          fail();
        }
      }
    }
  }
  collect(process.env);
  for (const file of readdirSync(".", { withFileTypes: true })) {
    if (file.isFile() && /^\.env(?:\.|$)/.test(file.name))
      collect(parseEnv(readFileSync(file.name, "utf8")));
  }
  function check(text: string, browser: boolean) {
    for (const [key] of text.matchAll(names)) {
      if ((browser || key.startsWith("NEXT_PUBLIC_")) && sensitive.test(key))
        fail();
    }
    if (
      browser &&
      (connection.test(text) ||
        [...secrets].some((value) => text.includes(value)))
    )
      fail();
  }
  for (const value of exposed) check(value, true);
  for (const file of [...files("src"), "next.config.ts"])
    check(readFileSync(file, "utf8"), false);

  const assets = files("public");
  if (build) {
    assets.push(...files(".next/static"));
    for (const root of [".next/server/app", ".next/server/pages"]) {
      if (existsSync(root))
        assets.push(
          ...files(root).filter(
            (file) =>
              /\.(?:html|rsc|body|meta|json|txt)$/.test(file) &&
              !file.endsWith(".nft.json"),
          ),
        );
    }
  }
  for (const file of assets)
    check(file + "\n" + readFileSync(file, "utf8"), true);
}
