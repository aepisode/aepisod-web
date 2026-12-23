import { productsOpen } from "@/server/release";
import { notFound } from "next/navigation";
import { owner, preview } from "@/features/access/service";
import { result } from "@/features/results/service";
import { FlowError } from "@/server/errors";
import { Notice, tint } from "@/blocks/common";
import { Character } from "@/blocks/character";
import { FirstView, Waiting, Sharing, Payment } from "@/blocks/actions";
import { Reading } from "@/layouts/reading";
import Link from "next/link";

export default async function Result({ params }: PageProps<"/result/[id]">) {
  if (!productsOpen) notFound();
  const { id } = await params;
  const hash = await owner(id);
  const data = hash
    ? await result(id, hash).catch((e) => {
        if (e instanceof FlowError) return e;
        throw e;
      })
    : null;
  if (!data || data instanceof FlowError)
    return (
      <Notice
        title={
          data?.status === 410
            ? "보관 기간이 끝났어요"
            : "결과를 만든 브라우저에서 열어 주세요"
        }
      >
        <Link className="minor mt-4" href="/find">
          이메일로 다시 받기
        </Link>
      </Notice>
    );
  const {
    portrait,
    free,
    full,
    generate,
    failed,
    refunded,
    paid,
    price,
    editable,
    locked,
    shareId,
  } = data;
  return (
    <main className="page" style={tint(portrait.tint)}>
      {data.firstView && <FirstView id={id} />}
      <h1 className="mb-6 text-heading">
        {paid ? "전체 이야기" : "무료 이야기"}
      </h1>
      {free.length ? (
        <Reading portrait={portrait} free={free} full={full} />
      ) : (
        <Character name={portrait.character} compact />
      )}
      {data.outdated && !full.length && !refunded ? (
        <p className="mt-8">
          상품 내용이 바뀌었어요.{" "}
          <Link className="minor" href={"/product/" + data.slug}>
            새로 시작하기
          </Link>
        </p>
      ) : generate ? (
        <Waiting id={id} failed={failed} />
      ) : refunded ? (
        <p className="mt-8 text-heading">환불이 끝나 전체 글은 닫혔어요.</p>
      ) : paid ? (
        <Sharing id={id} initial={shareId} mail={preview(id, hash)} />
      ) : (
        <section className="mt-12">
          <h2 className="text-heading">결제하면 열리는 글</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {locked.map((t) => (
              <li className="py-4" key={t}>
                {t}
              </li>
            ))}
          </ul>
          {price ? (
            <Payment id={id} price={price} editable={editable} />
          ) : (
            <p className="mt-6">지금은 판매를 쉬고 있어요.</p>
          )}
        </section>
      )}
    </main>
  );
}
