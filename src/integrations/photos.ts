import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { assertLocal, uuid } from "../server/errors";

// A separate directory per PGlite store. No browser-supplied filenames.
function root() {
  assertLocal();
  const key = process.env.AEPISOD_E2E_STORE;
  return (
    ".local/photos/" +
    (process.env.AEPISOD_E2E === "1"
      ? "test-" + (key && /^\d+$/.test(key) ? key : process.pid)
      : "dev")
  );
}
export function photoPath(id: string) {
  return root() + "/" + uuid(id) + ".jpg";
}
export async function savePhoto(id: string, bytes: Buffer) {
  await mkdir(root(), { recursive: true, mode: 0o700 });
  await writeFile(photoPath(id), bytes, { flag: "wx", mode: 0o600 });
}
export async function hasPhoto(id: string) {
  const file = await stat(photoPath(id)).catch(() => null);
  return !!file?.isFile() && file.size > 0;
}
export const readPhoto = (id: string) => readFile(photoPath(id));
export const removePhoto = (id: string) => rm(photoPath(id), { force: true });

// Run under the embedded DB's exclusive transaction, including after restart.
// This also reaps incomplete writes if a process died before commit.
export async function removeOrphans(keep: Set<string>) {
  const files = await readdir(root()).catch((error) => {
    if (error.code === "ENOENT") return [] as string[];
    throw error;
  });
  for (const name of files) {
    if (!/^[0-9a-f-]{36}\.jpg$/.test(name)) continue;
    const id = name.slice(0, -4);
    if (!keep.has(id)) await removePhoto(id);
  }
}

// The encryption key stays in Vercel. Bind each blob to the file and order.
function photoKey() {
  const value = process.env.STORYBOOK_PHOTO_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value))
    throw new Error("사진 보관 설정을 확인해 주세요.");
  return Buffer.from(value, "hex");
}
export function sealPhoto(id: string, path: string, bytes: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", photoKey(), iv);
  cipher.setAAD(Buffer.from(id + ":" + path));
  const data = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}
export function openPhoto(id: string, path: string, bytes: Buffer) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    photoKey(),
    bytes.subarray(0, 12),
  );
  decipher.setAAD(Buffer.from(id + ":" + path));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
}
