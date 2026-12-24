import { redirect } from "next/navigation";
import { seasonRoute, storyContext } from "@/features/storybook/service";
import { attribution } from "@/products/storybook/product";
import { suffix } from "@/products/source";
import { Standby } from "./disclosure";
export default async function Page({
  searchParams,
}: PageProps<"/product/storybook">) {
  const context = await storyContext();
  const season = seasonRoute();
  if (!context?.enabled || !season) return <Standby />;
  redirect(
    "/product/storybook/" + season + suffix(attribution(await searchParams)),
  );
}
