import { redirect } from "next/navigation";
import { available } from "@/features/orders/service";
import { campaign, suffix } from "@/products/source";
import { Notice } from "@/blocks/common";
export default async function Home({ searchParams }: PageProps<"/">) {
  const query = campaign(await searchParams);
  const first = process.env.NODE_ENV !== "production" && (await available())[0];
  if (!first) return <Notice title="지금은 판매를 쉬고 있어요" />;
  redirect("/product/" + first.product.slug + suffix(query));
}
