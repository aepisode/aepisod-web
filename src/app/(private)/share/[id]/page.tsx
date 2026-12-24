import { productsOpen } from "@/server/release";
import { notFound } from "next/navigation";
import { shared } from "@/features/sharing/service";
import { Card } from "@/blocks/common";
import { FlowError } from "@/server/errors";
import { connection } from "next/server";

export default async function Share({ params }: PageProps<"/share/[id]">) {
  if (!productsOpen) notFound();
  await connection();
  const data = await shared((await params).id).catch((e) => {
    if (e instanceof FlowError) return;
    throw e;
  });
  if (!data) notFound();
  return (
    <main className="page">
      <h1 className="mb-6 text-heading">우리 아이 이야기</h1>
      <Card portrait={data.portrait} title={data.line} />
      <a className="action mt-8" href={"/product/" + data.slug}>
        우리 아이도 보기
      </a>
    </main>
  );
}
