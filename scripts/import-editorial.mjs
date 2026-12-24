// One-time local import. Never put unpublished manuscripts under public/ or src/.
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const from = process.argv[2];
if (!from) throw Error("준비물 폴더를 지정해 주세요.");
const to = ".local/editorial";
mkdirSync(to + "/samples", { recursive: true });
mkdirSync(to + "/legal", { recursive: true });
cpSync(join(from, "prompts"), to + "/prompts", {
  recursive: true,
  force: false,
});
for (const [source, target] of Object.entries({
  "samples/A_콩이.json": "samples/why.json",
  "samples/A_하루.json": "samples/shy.json",
  "samples/B_도토리.json": "samples/talent.json",
  "samples/C_콩이아빠.json": "samples/together.json",
  "legal/화면_동의문구.md": "legal/consent.md",
  "legal/확인할_것.md": "legal/review.md",
  "legal/terms.md": "legal/terms.md",
  "legal/refund.md": "legal/refund.md",
  "legal/privacy.md": "legal/privacy.md",
}))
  copyFileSync(join(from, source), join(to, target), 1);
