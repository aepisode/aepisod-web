"use client";
import { useState } from "react";
import { characters } from "@/products/story";
import type { Portrait } from "@/products/types";

async function render(p: Portrait, lines: string[], notice: string) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const img = new Image();
  img.src = "/portraits.png";
  const font = '400 34px "Pretendard Variable"';
  await Promise.all([
    img.decode(),
    document.fonts.load(font, lines.join("")),
    document.fonts.ready,
  ]);
  ctx.font = font;
  const rows: string[] = [];
  for (const text of lines) {
    let row = "";
    for (const word of text.split(" ")) {
      if (row && ctx.measureText(row + " " + word).width > 600) {
        rows.push(row);
        row = "";
      }
      for (const ch of (row ? " " : "") + word) {
        if (ctx.measureText(row + ch).width > 600) {
          rows.push(row);
          row = "";
        }
        row += ch;
      }
    }
    rows.push(row, "");
  }
  canvas.width = 720;
  canvas.height = 440 + rows.length * 52 + (notice ? 80 : 0);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
    "--color-tint-" + p.tint,
  );
  ctx.fillRect(0, 0, 720, 360);
  const ids = p.parentCharacter
    ? [p.character, p.parentCharacter]
    : [p.character];
  ids.forEach((id, i) => {
    const n = characters.findIndex((c) => c.id === id);
    ctx.drawImage(
      img,
      (n % 5) * 720,
      Math.floor(n / 5) * 720,
      720,
      720,
      ids.length === 1 ? 180 : i * 360,
      0,
      360,
      360,
    );
  });
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
    "--color-paper",
  );
  ctx.fillRect(0, 360, 720, canvas.height - 360);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
    "--color-ink",
  );
  rows.forEach((row, i) => ctx.fillText(row, 360, 440 + i * 52));
  if (notice) {
    ctx.font = '400 26px "Pretendard Variable"';
    ctx.fillText(notice, 360, canvas.height - 48, 640);
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error();
  return new File([blob], "aepisod.png", { type: "image/png" });
}
export function Export({
  portrait,
  lines,
  notice = "",
  text = false,
}: {
  portrait: Portrait;
  lines: string[];
  notice?: string;
  text?: boolean;
}) {
  const [status, setStatus] = useState("");
  async function send(share: boolean) {
    try {
      const message = lines.join("\n") + (notice ? "\n\n" + notice : "");
      if (text) {
        if (share && navigator.share) await navigator.share({ text: message });
        else {
          await navigator.clipboard.writeText(message);
          setStatus("복사했어요.");
        }
        return;
      }
      const file = await render(portrait, lines, notice);
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setStatus(
        share
          ? "이미지를 저장했어요. 사진에서 공유해 주세요."
          : "이미지를 저장했어요.",
      );
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setStatus("저장하거나 보내지 못했어요. 다시 시도해 주세요.");
    }
  }
  return (
    <div className="mt-4 text-center">
      <p className="text-label text-ink-sub">입력한 이름이 함께 보여요</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className="action secondary"
          onClick={() => send(false)}
        >
          {text ? "복사" : "이미지 저장"}
        </button>
        {(text || !notice) && (
          <button
            type="button"
            className="action secondary"
            onClick={() => send(true)}
          >
            공유하기
          </button>
        )}
      </div>
      <p className="text-label" role="status">
        {status}
      </p>
    </div>
  );
}
