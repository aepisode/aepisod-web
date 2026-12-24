"use client";
import Image from "next/image";
import { useState } from "react";
import { characters } from "@/products/story";

// One sprite request for all outcomes, including a parent-child pair.
export function Character({
  name,
  second,
  compact = false,
}: {
  name: string;
  second?: string;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const ids = second ? [name, second] : [name];
  return (
    <div
      className={
        "flex items-center justify-center overflow-hidden bg-tint " +
        (compact ? "mx-auto size-28 rounded-full" : second ? "h-44" : "h-52")
      }
    >
      {broken ? (
        <span className="text-label">그림을 불러오지 못했어요.</span>
      ) : (
        ids.map((id, i) => {
          const index = characters.findIndex((c) => c.id === id);
          if (index < 0)
            return (
              <Image
                key={i}
                src={"/styles/" + id + ".png"}
                width={256}
                height={256}
                unoptimized
                alt=""
                onError={() => setBroken(true)}
              />
            );
          return (
            <div
              key={i}
              className={
                "aspect-square shrink-0 overflow-hidden " +
                (compact ? "w-full" : second ? "w-1/2 max-w-48" : "w-56")
              }
            >
              <Image
                src="/portraits.png"
                width={3600}
                height={1440}
                alt={characters[index].name}
                loading="eager"
                unoptimized
                onError={() => setBroken(true)}
                className="w-[500%] max-w-none"
                style={{
                  transform:
                    "translate(" +
                    -(index % 5) * 20 +
                    "%, " +
                    -Math.floor(index / 5) * 50 +
                    "%)",
                }}
              />
            </div>
          );
        })
      )}
    </div>
  );
}
