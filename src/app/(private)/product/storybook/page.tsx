import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { seasonRoute } from "@/features/storybook/service";

export default async function Page() {
  await connection();
  const season = seasonRoute();
  if (!season) notFound();
  redirect("/product/storybook/" + season);
}
