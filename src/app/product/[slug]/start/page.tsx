import { sale } from "@/server/sale";
import { owner } from "@/server/access";
import { draft } from "@/server/flow";
import { getDb } from "@/server/db";
import { Notice, tint } from "@/blocks/common";
import { Questions } from "@/questions/questions";
import { suffix } from "@/products/source";

export default async function Start({
  params,
  searchParams,
}: PageProps<"/product/[slug]/start">) {
  const query = await searchParams;
  const landing = typeof query.from === "string" ? query.from : "main";
  const { p, price, home, source } = await sale(
    (await params).slug,
    landing,
    query,
    true,
  );
  if (!price) return <Notice title="지금은 판매를 쉬고 있어요" />;
  const saved = await draft(await getDb(), await owner(), p, landing);
  return (
    <main className="page" style={tint(p.tint)}>
      <Questions
        questions={p.questions}
        product={p.id}
        character={p.character}
        landing={landing}
        home={home + suffix(source)}
        source={source}
        saved={saved}
      />
    </main>
  );
}
