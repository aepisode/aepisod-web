"use client";
import Image from "next/image";
import { useState } from "react";
import type { Portrait } from "@/products/types";

export function Character({
  name,
  compact = false,
}: {
  name: Portrait["character"];
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const text = { mountain: "산", sun: "해", drop: "물방울" }[name];
  return (
    <div
      className={
        compact
          ? "mx-auto grid size-28 place-items-center overflow-hidden rounded-full bg-tint"
          : "flex h-48 items-center justify-center overflow-hidden bg-tint"
      }
    >
      {broken ? (
        <span className="text-label">{text} 그림을 불러오지 못했어요.</span>
      ) : (
        <Image
          src={"/styles/" + name + ".png"}
          width={256}
          height={256}
          alt=""
          loading="eager"
          unoptimized
          onError={() => setBroken(true)}
          className={compact ? "size-full" : "size-60 max-w-none"}
        />
      )}
    </div>
  );
}
