import { sale } from "@/app/sale";
import { consent } from "@/server/editorial";
import { Notice } from "@/blocks/common";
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
  if (!price)
    return (
      <Notice title="지금은 판매를 쉬고 있어요">
        이미 사신 이야기는 계속 볼 수 있어요
      </Notice>
    );
  return (
    <main className="page">
      <Questions
        source={{ product: p.id, landing, source }}
        home={home + suffix(source)}
        price={price}
        copy={consent}
      />
    </main>
  );
}
