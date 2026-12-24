import { notFound, redirect } from "next/navigation";
import { owner } from "@/features/access/service";
import { seasonRoute, storyHome } from "@/features/storybook/service";
import { seasons } from "@/products/storybook/product";
import { tint } from "@/blocks/common";
import { Storybook } from "../storybook";

type Props = { params: Promise<{ season: string }> };
export async function generateMetadata({ params }: Props) {
  const season = seasonRoute((await params).season);
  return {
    title: (season ? seasons[season].name : "동화") + " | 애피소드",
    robots: { index: false, follow: false },
  };
}
export default async function Page({ params }: Props) {
  const hash = await owner();
  const requested = (await params).season;
  const season = seasonRoute(requested);
  if (!season) notFound();
  if (requested !== season) redirect("/product/storybook/" + season);
  const home = await storyHome(hash, season);
  if (!home) notFound();
  return (
    <main className="mx-auto max-w-page" style={tint("butter")}>
      {home.open || home.draft ? (
        <Storybook
          key={season}
          season={season}
          initial={home.draft}
          remaining={home.remaining}
        />
      ) : (
        <h1 className="page title">이번 동화 접수가 끝났어요</h1>
      )}
    </main>
  );
}
