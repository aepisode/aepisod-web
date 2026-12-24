import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { productsOpen } from "@/server/release";
import { bySlug } from "@/products/registry";
import { owner } from "@/features/access/service";
import { returnToOrder } from "@/features/orders/service";
import { ReturnWait } from "@/blocks/actions";
import { Unavailable } from "@/blocks/status";
export default async function Return({ params }: PageProps<"/return/[slug]">) {
  if (!productsOpen) notFound();
  const { slug } = await params;
  const p = bySlug(slug);
  if (!p) notFound();
  const id = (await cookies()).get("ae-return-" + p.id)?.value;
  if (!id) return <Unavailable />;
  const state = await returnToOrder(id, await owner(id), slug).catch(
    () => null,
  );
  if (!state) return <Unavailable />;
  if (state !== "pending") redirect("/result/" + id);
  return (
    <main className="page">
      <ReturnWait id={id} />
    </main>
  );
}
