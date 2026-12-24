import { entries } from "@/library/catalog";
import { Detail, findArticle } from "@/library/pages";
import { metadataFor } from "@/library/metadata";

export const dynamicParams = false;
export function generateStaticParams() {
  return entries("guide").map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: PageProps<"/guide/[slug]">) {
  return metadataFor("guide", findArticle("guide", (await params).slug));
}
export default async function Page({ params }: PageProps<"/guide/[slug]">) {
  return (
    <Detail
      section="guide"
      article={findArticle("guide", (await params).slug)}
    />
  );
}
