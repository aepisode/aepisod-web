import { sale } from "@/server/sale";
import { Landing } from "@/layouts/landing";
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/product/[slug]">) {
  const { p, base } = await sale(
    (await params).slug,
    "main",
    await searchParams,
  );
  return { title: p.name, alternates: { canonical: base } };
}
export default async function Page({
  params,
  searchParams,
}: PageProps<"/product/[slug]">) {
  return (
    <Landing
      slug={(await params).slug}
      landing="main"
      query={await searchParams}
    />
  );
}
