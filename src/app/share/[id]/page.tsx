import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { shared } from "@/server/flow";
import { Card } from "@/blocks/common";
import { FlowError } from "@/server/errors";
import { connection } from "next/server";

export default async function Share({ params }: PageProps<"/share/[id]">) {
  if (process.env.NODE_ENV === "production") notFound();
  await connection();
  const data = await shared(await getDb(), (await params).id).catch((e) => {
    if (e instanceof FlowError) return;
    throw e;
  });
  if (!data) notFound();
  return (
    <main className="page">
      <h1 className="mb-6 text-heading">{data.title}</h1>
      <Card portrait={data.portrait} title={data.body} />
    </main>
  );
}
