import { notFound } from "next/navigation";
import { owner } from "@/features/access/service";
import { storyHome } from "@/features/storybook/service";
import { tint } from "@/blocks/common";
import { Storybook } from "./storybook";

export const metadata = {
  title: "우리 아이 새해 동화 | 애피소드",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const home = await storyHome(await owner());
  if (!home) notFound();
  return (
    <main className="page" style={tint("butter")}>
      {home.open || home.draft ? (
        <Storybook initial={home.draft} />
      ) : (
        <h1 className="title mt-12">지금은 새해 동화 접수를 쉬고 있어요</h1>
      )}
    </main>
  );
}
