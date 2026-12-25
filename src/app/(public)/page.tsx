import { productsOpen } from "@/server/release";
import { redirect } from "next/navigation";
import Link from "next/link";
import { available } from "@/features/orders/service";
import { campaign, suffix } from "@/products/source";
import { Character } from "@/blocks/character";
import { Notice, tint } from "@/blocks/common";
import { Visit } from "@/app/visit";

export const metadata = { robots: { index: false, follow: false } };

export default async function Home({ searchParams }: PageProps<"/">) {
  if (!productsOpen)
    return (
      <main
        className="mx-auto flex min-h-svh max-w-page flex-col items-center justify-center px-5 py-12 text-center"
        style={tint("butter")}
      >
        <Character name="sun" compact />
        <h1 className="mt-6 font-title text-display">애피소드</h1>
        <p className="mt-2 text-ink-sub">준비 중이에요.</p>
        <Link prefetch={false} className="minor mt-12" href="/privacy">
          개인정보 처리방침
        </Link>
        <Visit path="/" />
      </main>
    );
  const query = campaign(await searchParams);
  const first = (await available())[0];
  if (!first) return <Notice title="지금은 판매를 쉬고 있어요" />;
  redirect("/product/" + first.product.slug + suffix(query));
}
