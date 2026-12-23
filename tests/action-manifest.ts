import { readFile } from "node:fs/promises";

// IDs change on every build. Match the actual actions emitted by Next.
export async function actionManifest() {
  const root = process.env.CHECK_BUILD === "1" ? ".next" : ".next/dev";
  const manifest = JSON.parse(
    await readFile(root + "/server/server-reference-manifest.json", "utf8"),
  );
  return manifest.node as Record<string, { exportedName: string }>;
}
