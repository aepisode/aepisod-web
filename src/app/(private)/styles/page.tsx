import { Closed, Failed, Refunded, Unavailable } from "@/blocks/status";
import { Confirming, MailError, Writing } from "@/blocks/actions";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import drop from "../../../../public/styles/drop.png";
import mountain from "../../../../public/styles/mountain.png";
import sun from "../../../../public/styles/sun.png";

// 공용 스타일 견본. 내 컴퓨터에서만 열린다. 값의 뜻은 DESIGN.md
export const metadata: Metadata = { robots: { index: false } };

const button =
  "h-14 w-full rounded-control text-heading transition-[background-color,scale] duration-150 active:scale-[0.98] disabled:bg-surface disabled:text-ink-sub disabled:active:scale-100";
const primary = `${button} bg-primary text-on-primary active:bg-primary-pressed`;
const secondary = `${button} bg-tint text-ink`;
const tint = (name: string) =>
  ({ "--product-tint": `var(--color-tint-${name})` }) as React.CSSProperties;
const characters = [
  {
    key: "mountain",
    image: mountain,
    color: "sky",
    say: "“먼저 보고 있다가, 다 알면 그때 할래요.”",
  },
  { key: "sun", image: sun, color: "butter", say: "“내가 먼저 해 볼래요!”" },
  {
    key: "drop",
    image: drop,
    color: "lilac",
    say: "“친구가 울면 나도 마음이 쓰여요.”",
  },
];

export default async function Styles({ searchParams }: PageProps<"/styles">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { state } = await searchParams;
  if (state === "expired") return <Unavailable expired />;
  const examples = {
    late: <Confirming late />,
    checking: <Confirming />,
    writing: <Writing name="콩이" retrying={false} />,
    retry: <Writing name="콩이" retrying />,
    failed: <Failed />,
    refund: <Refunded />,
    closed: <Closed />,
    mail: <MailError id="" />,
  };
  if (typeof state === "string" && Object.hasOwn(examples, state))
    return (
      <main className="page">{examples[state as keyof typeof examples]}</main>
    );
  return (
    <main className="mx-auto flex max-w-page flex-col gap-12 px-5 py-6">
      {characters.map((ch) => (
        <section
          key={ch.key}
          data-part={`question-${ch.key}`}
          style={tint(ch.color)}
        >
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 rounded-full bg-line">
              <div className="h-2 w-2/5 rounded-full bg-primary" />
            </div>
            <p className="text-label text-ink-sub tabular-nums">2 / 5</p>
          </div>
          <fieldset className="mt-6">
            <div className="mx-auto size-36 overflow-hidden rounded-full bg-tint">
              <Image src={ch.image} alt="" className="size-full" priority />
            </div>
            <legend className="contents">
              <span className="mt-5 block text-center font-title text-title text-balance">
                처음 가는 놀이터에서 콩이는 어떻게 해요?
              </span>
            </legend>
            <div className="mt-8 flex flex-col gap-3">
              {[
                "한참 보다가 들어가요",
                "바로 뛰어가요",
                "제 손을 잡고 같이 가요",
              ].map((t, i) => (
                <label
                  key={t}
                  className="flex min-h-15 items-center justify-between gap-3 rounded-control bg-surface px-5 py-3 font-medium transition-colors duration-150 has-checked:bg-tint has-checked:inset-ring-2 has-checked:inset-ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                >
                  {t}
                  <input
                    type="radio"
                    name={`q-${ch.key}`}
                    defaultChecked={i === 0}
                    className="size-5 shrink-0 accent-primary"
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <button className={`${primary} mt-8`}>다음</button>
        </section>
      ))}

      {characters.map((ch) => (
        <section
          key={ch.key}
          data-part={`result-${ch.key}`}
          style={tint(ch.color)}
        >
          <div className="overflow-hidden rounded-card bg-paper shadow-raised">
            <div className="flex h-64 items-end justify-center overflow-hidden bg-tint">
              <Image
                src={ch.image}
                alt=""
                className="size-76 max-w-none translate-y-4"
              />
            </div>
            <div className="px-5 py-6 text-center">
              <p className="text-label text-ink-sub">일곱 살 콩이</p>
              <h2 className="mt-1 font-title text-title">{ch.say}</h2>
            </div>
          </div>
          <h3 className="mt-8 text-heading">읽는 글의 작은 제목</h3>
          <p className="mt-2 text-reading">
            길게 읽는 글은 본문보다 조금 크게, 줄 사이를 넓게 둬요.
          </p>
          <button className={`${primary} mt-8`}>전체 보기</button>
          <button className={`${secondary} mt-3`}>공유하기</button>
        </section>
      ))}

      <section data-part="form">
        <h2 className="font-title text-title">받을 이메일을 적어 주세요</h2>
        <label className="mt-6 block text-label" htmlFor="mail">
          이메일
        </label>
        <input
          id="mail"
          type="email"
          aria-invalid="true"
          aria-describedby="mail-error"
          defaultValue="name@"
          className="mt-2 h-14 w-full rounded-control border border-line-strong px-4 aria-invalid:border-danger"
        />
        <p id="mail-error" className="mt-2 text-label text-danger">
          이메일 주소를 끝까지 적어 주세요.
        </p>
        <ul className="mt-8 border-t border-line">
          {["콩이가 잘 배우는 방법", "학교에서 만날 첫 친구"].map((t) => (
            <li
              key={t}
              className="flex items-center justify-between gap-4 border-b border-line py-4"
            >
              <span>{t}</span>
              <span className="shrink-0 text-label text-ink-sub">
                결제하면 열려요
              </span>
            </li>
          ))}
        </ul>
        <button className={`${primary} mt-8`} disabled>
          결제하기
        </button>
      </section>
    </main>
  );
}
