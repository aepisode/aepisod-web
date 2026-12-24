import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { owner } from "@/features/access/service";
import { returned, storyContext } from "@/features/storybook/service";
import { Received } from "../../product/storybook/preparation";
import { Wait } from "./wait";
export default async function Page() {
  const context = await storyContext();
  if (!context?.enabled) notFound();
  const id = (await cookies()).get("ae-book-return")?.value;
  const draft =
    id && (await returned(await owner(), id).catch(() => undefined));
  return (
    <main className="mx-auto max-w-page">
      {draft && draft.paid ? (
        <Received draft={draft} display={context.display} />
      ) : (
        <div className="page">
          <h1 className="title">결제 내역을 확인하고 있어요</h1>
          <p className="mt-3">
            이미 결제했다면 다시 결제하지 마세요. 신청한 브라우저에서 확인해
            주세요.
          </p>
          {draft && <Wait id={draft.id} />}
          {context.seller && (
            <a className="minor mt-6" href={"mailto:" + context.seller.email}>
              결제 문의하기
            </a>
          )}
        </div>
      )}
    </main>
  );
}
