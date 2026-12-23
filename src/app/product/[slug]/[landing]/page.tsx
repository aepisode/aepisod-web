import { notFound } from "next/navigation";
import { sale } from "@/server/sale";
import { Landing } from "@/layouts/landing";
type Props = PageProps<"/product/[slug]/[landing]">;
export async function generateMetadata({ params, searchParams }: Props) {
  const { slug, landing } = await params;
  if (landing === "main") notFound();
  const { p, base, home, copy } = await sale(slug, landing, await searchParams);
  return {
    title: p.name,
    alternates: { canonical: copy.canonical ? base : home },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const { slug, landing } = await params;
  if (landing === "main") notFound();
  return <Landing slug={slug} landing={landing} query={await searchParams} />;
}
