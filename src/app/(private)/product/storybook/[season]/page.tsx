import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { owner } from "@/features/access/service";
import {
  seasonRoute,
  storyHome,
  storyContext,
} from "@/features/storybook/service";
import { Standby, ConsentDetails, SellerInfo } from "../disclosure";
import { suffix } from "@/products/source";
import { seasons, seasonIds, attribution } from "@/products/storybook/product";
import { tint } from "@/blocks/common";
import { Storybook } from "../storybook";
import { startVisit } from "@/app/visit";

type Props = PageProps<"/product/storybook/[season]">;
export async function generateMetadata({ params }: Props) {
  const season = seasonRoute((await params).season);
  return {
    title: (season ? seasons[season].name : "동화") + " | 애피소드",
    robots: { index: false, follow: false },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const hash = await owner();
  const requested = (await params).season;
  if (!seasonIds.some((id) => id === requested)) notFound();
  const source = attribution(await searchParams);
  const context = await storyContext();
  if (!context?.enabled) return <Standby />;
  const { seller, display } = context;
  const season = seasonRoute(requested);
  if (!season) return <Standby />;
  if (requested !== season)
    redirect("/product/storybook/" + season + suffix(source));
  const home = await storyHome(hash, season);
  if (!home) notFound();
  return (
    <main className="mx-auto max-w-page" style={tint("butter")}>
      {display.rehearsal && (
        <p className="bg-tint p-2 text-center text-label">
          미리보기 · 예시 그림만 올려 주세요. 실제 결제는 열리지 않아요.
        </p>
      )}
      {home.open || home.draft ? (
        <Storybook
          key={season}
          source={source}
          display={display}
          legal={seller && <SellerInfo s={seller} />}
          consent={seller && <ConsentDetails s={seller} />}
          season={season}
          visit={startVisit("/product/storybook/" + season)}
          arrived={(await cookies()).get("ae-book-arrived")?.value}
          initial={home.draft}
          remaining={home.remaining}
        />
      ) : (
        <h1 className="page title">이번 동화 접수가 끝났어요</h1>
      )}
    </main>
  );
}
