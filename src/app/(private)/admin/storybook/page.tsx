import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { adminQueue, storyContext } from "@/features/storybook/service";
import { seasons } from "@/products/storybook/product";
import { Controls } from "./controls";

const time = (date: Date) =>
  date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
export default async function Admin() {
  const context = await storyContext();
  if (!context?.enabled) notFound();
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
            한국 시각 기준 ·{" "}
            {context.display.local
              ? "로컬 시험용 주문"
              : "휴대폰으로 문자를 발송한 다음 보냄을 누르세요."}
          </p>
          {queue.alert && (
            <details className="mt-4">
              <summary className="flex min-h-11 items-center underline">
                최근 디스코드 알림 미리보기
              </summary>
              <p className="whitespace-pre-line">{queue.alert}</p>
            </details>
          )}
          <details className="my-6">
            <summary className="min-h-11 py-2 underline">
              유입 경로별 하루 합계
            </summary>
            {queue.totals.map(({ day, landing, source, counts }) => (
              <div
                key={day + landing + JSON.stringify(source)}
                className="border-b border-line py-3 text-label"
              >
                <p>
                  {day} · {seasons[landing].title}
                </p>
                <p>
                  {Object.entries(source)
                    .map(([k, v]) => k + "=" + v)
                    .join(" · ") || "직접 방문"}
                </p>
                <p>
                  방문 {counts.free ?? 0} · 시작 {counts.start ?? 0} · 사진{" "}
                  {counts.uploaded ?? 0} · 50% {counts.preview ?? 0} · 결제 클릭{" "}
                  {counts.checkout ?? 0} · 완료 {counts.paid ?? 0}
                </p>
              </div>
            ))}
          </details>
          {!queue.orders.length && <p>신청 내역이 없어요.</p>}
          {queue.orders.map(
            ({
              id,
              orderId,
              season,
              phone,
              message,
              consented_at,
              paid_at,
              verified_at,
              email,
              answers,
              photos,
              delivered_at,
            }) => (
              <section
                key={id}
                data-order-id={orderId}
                className="space-y-2 border-t border-line py-6"
              >
                <h2 className="text-heading">
                  {seasons[season].title} · {paid_at ? "결제 완료" : "결제 전"}
                </h2>
                <p className="break-all text-caption text-ink-sub">
                  주문 {orderId}
                </p>
                <p>동의 {time(consented_at)}</p>
                {paid_at && (
                  <p>
                    결제 {time(paid_at)} · {email}
                  </p>
                )}
                {verified_at ? (
                  <p>동의 안내 문자 발송 · {time(verified_at)}</p>
                ) : (
                  <>
                    <p className="text-heading">
                      {phone.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3")}
                    </p>
                    <Controls kind="sent" id={id} message={message} />
                  </>
                )}
                {answers && (
                  <>
                    <p>
                      {seasons[season].choices[answers.story].title}{" "}
                      {answers.idea} · {answers.name} ({answers.age}살) ·{" "}
                      {answers.family.join(", ")}
                    </p>
                    <p>{answers.memory}</p>
                    {photos.map(({ path, description }) => (
                      <Controls
                        key={path}
                        kind="photo"
                        id={id}
                        path={path}
                        label={description}
                      />
                    ))}
                    {delivered_at ? (
                      <p>
                        발송 기록 · {time(delivered_at)} ·{" "}
                        {photos.length ? "7일 안에 사진 삭제" : "사진 삭제됨"}
                      </p>
                    ) : (
                      <Controls kind="deliver" id={id} />
                    )}
                  </>
                )}
              </section>
            ),
          )}
        </>
      )}
    </main>
  );
}
