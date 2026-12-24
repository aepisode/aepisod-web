import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { adminQueue } from "@/features/storybook/service";
import { seasons } from "@/products/storybook/product";
import { Controls } from "./controls";

const time = (date: Date) =>
  date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
export default async function Admin() {
  const queue = await adminQueue(
    (await cookies()).get("ae-story-admin")?.value ?? "",
  );
  if (!queue) notFound();
  return (
    <main className="page">
      <h1 className="title mb-6">동화 접수 관리</h1>
      {!queue.authenticated ? (
        <Controls kind="login" />
      ) : (
        <>
          <p className="text-label">
            한국 시각 기준 · 모의 주문만 표시해요. 문자는 모의 발송이에요.
          </p>
          {queue.alert && (
            <details className="mt-4">
              <summary className="flex min-h-11 items-center underline">
                최근 디스코드 알림 미리보기
              </summary>
              <p className="whitespace-pre-line">{queue.alert}</p>
            </details>
          )}
          {!queue.orders.length && (
            <p className="mt-6">접수된 주문이 없어요.</p>
          )}
          {queue.orders.map(
            ({
              id,
              email,
              paid_at,
              verified_at,
              delivered_at,
              answers,
              photos,
            }) => (
              <section
                className="mt-6 space-y-2 border-t border-line pt-6"
                key={id}
              >
                <h2 className="text-heading">{email}</h2>
                <p>결제 {time(paid_at)}</p>
                <p>동의 안내 문자 발송 (모의) · {time(verified_at)}</p>
                <p>
                  {seasons[answers.season].title} ·{" "}
                  {seasons[answers.season].choices[answers.story].title}{" "}
                  {answers.idea} · {answers.name} ({answers.age}살) ·{" "}
                  {answers.family.join(", ")}
                </p>
                <p className="whitespace-pre-wrap">{answers.memory}</p>
                {photos.map(({ path, description }) => (
                  <Controls
                    key={path}
                    id={id}
                    kind="photo"
                    path={path}
                    label={description}
                  />
                ))}
                {delivered_at ? (
                  <p>
                    발송 기록 · {time(delivered_at)} ·{" "}
                    {photos.length ? "발송 7일 뒤 사진 삭제" : "사진 삭제됨"}
                  </p>
                ) : (
                  <Controls kind="deliver" id={id} />
                )}
              </section>
            ),
          )}
        </>
      )}
    </main>
  );
}
