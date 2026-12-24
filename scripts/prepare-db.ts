import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import {
  constants,
  openSync,
  closeSync,
  fchmodSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { parseEnv } from "node:util";
import { poolAddress, poolUser } from "../src/server/db";

// ASCII base64url needs no SASLprep transformations.
function verifier(password: string) {
  const salt = randomBytes(16);
  const iterations = 4096;
  const key = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const hmac = (label: string) =>
    createHmac("sha256", key).update(label).digest();
  const stored = createHash("sha256")
    .update(hmac("Client Key"))
    .digest("base64");
  const server = hmac("Server Key").toString("base64");
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${stored}:${server}`;
}

function prepare(host: string) {
  const password = randomBytes(32).toString("base64url");
  const url = `postgresql://${poolUser}:${password}@${host}:6543/postgres`;
  if (poolAddress(url).hostname !== host) throw new Error();
  const sql = `alter role app_server login password '${verifier(password)}';`;
  const file = process.env.NODE_ENV === "test" ? ".env.test" : ".env.local";
  const lock = file + ".lock";
  const lockFd = openSync(lock, "wx", 0o600);
  try {
    const fd = openSync(
      file,
      constants.O_CREAT |
        constants.O_RDWR |
        constants.O_APPEND |
        constants.O_NOFOLLOW,
      0o600,
    );
    try {
      fchmodSync(fd, 0o600);
      const env = parseEnv(readFileSync(fd, "utf8"));
      if (
        "AEPISOD_DATABASE_URL" in env ||
        "AEPISOD_DATABASE_URL" in process.env
      )
        throw new Error();
      writeFileSync(fd, `\nAEPISOD_DATABASE_URL=${url}\n`);
    } finally {
      closeSync(fd);
    }
  } finally {
    closeSync(lockFd);
    unlinkSync(lock);
  }
  console.log(sql);
}

try {
  prepare(process.argv[2]);
} catch {
  console.error(
    "저장하지 못했습니다. 서울 풀러 호스트, 기존 접속 정보와 파일 권한을 확인하세요.",
  );
  process.exitCode = 1;
}
