import type { Portrait } from "@/products/types";
import { Character } from "./character";
import Link from "next/link";
export function tint(color: Portrait["tint"]) {
  return {
    "--product-tint": "var(--color-tint-" + color + ")",
  } as React.CSSProperties;
}
export function won(value: number) {
  return value.toLocaleString("ko-KR") + "원";
}
export function Notice({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="page">
      <h1 className="title mt-12">{title}</h1>
      {children}
      <Link className="minor mt-6" href="/product">
        상품 둘러보기
      </Link>
    </main>
  );
}
export function Card({
  portrait,
  title,
  body,
  label,
}: {
  portrait: Portrait;
  title: string;
  body?: string;
  label?: string;
}) {
  return (
    <article
      style={tint(portrait.tint)}
      className="overflow-hidden rounded-card bg-paper text-center shadow-raised"
    >
      <Character name={portrait.character} second={portrait.parentCharacter} />
      <div className="px-5 py-6">
        <p className="text-label text-ink-sub">{label ?? portrait.name}</p>
        <h2 className="title mt-2">“{title}”</h2>
        {body && <p className="mt-3 text-reading">{body}</p>}
      </div>
    </article>
  );
}
