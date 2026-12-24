import { entries } from "@/library/catalog";
import { Detail, findArticle } from "@/library/pages";
import { metadataFor } from "@/library/metadata";

export const dynamicParams = false;
export function generateStaticParams() {
  return entries("print").map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: PageProps<"/print/[slug]">) {
  return metadataFor("print", findArticle("print", (await params).slug));
}
export default async function Page({ params }: PageProps<"/print/[slug]">) {
  return (
    <Detail
      section="print"
      article={findArticle("print", (await params).slug)}
    />
  );
}
