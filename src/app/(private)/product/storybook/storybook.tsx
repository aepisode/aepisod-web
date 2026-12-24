"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import {
  book,
  topic,
  type Details,
  type Draft,
} from "@/products/storybook/product";
import { trackBook } from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";
import { Photos } from "./photos";
import { Preparation } from "./preparation";

const empty: Details = {
  name: "",
  age: 0,
  family: "",
  story: 0,
  memory: "",
  email: "",
};
export function Storybook({ initial }: { initial?: Draft }) {
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState(0);
  const [data, setData] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const { name, age, family, memory, email } = data;
  useEffect(() => {
    if (step || draft)
      container.current?.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, draft]);
  function go(next: number) {
    setError("");
    setStep(next);
  }
  async function start(story?: number) {
    setBusy(true);
    try {
      await unwrap(trackBook(story === undefined ? "start" : "selected"));
      if (story !== undefined) setData({ ...data, story });
      go(step + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function validate() {
    if (step === 2 && (!/^[가-힣]{1,8}$/.test(name) || !age))
      return "한글 이름을 1~8자로 적고 나이를 골라 주세요.";
    if (step === 3 && !/^[가-힣]([가-힣 ,·]*[가-힣])?$/.test(family.trim()))
      return "가족을 한글로 적어 주세요. 쉼표로 나눠도 돼요.";
    if (step === 4 && !memory.trim())
      return "기억하고 싶은 말이나 행동을 적어 주세요.";
    if (step === 5 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return "이메일 주소를 다시 확인해 주세요.";
  }
  return (
    <div ref={container}>
      {draft ? (
        <Preparation draft={draft} />
      ) : step === 6 ? (
        <Photos
          details={{ ...data, email: email.trim() }}
          back={() => go(5)}
          onSaved={(saved) => {
            setData(empty);
            setDraft(saved);
          }}
        />
      ) : (
        <div key={step} className="arrival">
          {step === 0 ? (
            <section className="pt-5 text-center">
              <p className="font-title text-heading">애피소드</p>
              <h1 className="mt-8 font-title text-display">
                우리 아이가 주인공인
                <br />
                새해 동화
              </h1>
              <Image
                src={book.choices[0].image}
                alt="눈 덮인 산 너머 잠든 해님과 등불이 밝힌 오솔길"
                width={900}
                height={1350}
                unoptimized
                priority
                className="mt-6 aspect-[5/4] max-h-[36svh] w-full rounded-card object-cover object-[50%_75%]"
              />
              <p className="mt-6 text-reading">
                아이가 한 말과 우리 가족 사진으로
                <br />
                세상에 한 편뿐인 동화와 영상을 만들어요.
              </p>
              <button
                className="action mt-8"
                disabled={busy}
                onClick={() => start()}
              >
                이야기 고르기
              </button>
            </section>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between">
                <button
                  className="minor"
                  onClick={() => go(step - 1)}
                  disabled={busy}
                >
                  이전
                </button>
                <span className="text-label text-ink-sub tabular-nums">
                  {step} / 6
                </span>
              </div>
              {step === 1 ? (
                <section>
                  <h1 className="title" tabIndex={-1}>
                    어떤 이야기로 떠날까요?
                  </h1>
                  <div className="mt-4 divide-y divide-line">
                    {book.choices.map(({ title, description, image }, i) => (
                      <button
                        key={image}
                        disabled={busy}
                        className="flex w-full items-center gap-4 py-4 text-left motion-safe:transition-transform motion-safe:duration-150 motion-safe:enabled:active:scale-[.98]"
                        onClick={() => start(i)}
                      >
                        <Image
                          src={image}
                          width={96}
                          height={144}
                          unoptimized
                          alt=""
                          className="w-24 shrink-0 rounded-control"
                        />
                        <span>
                          <strong className="block text-heading">
                            {title}
                          </strong>
                          <span className="mt-2 block text-ink-sub">
                            {description}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : (
                <form
                  autoComplete="off"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    const message = validate();
                    if (message) setError(message);
                    else go(step + 1);
                  }}
                >
                  <h1 className="title mb-6" tabIndex={-1}>
                    {
                      [
                        "",
                        "",
                        "주인공을 소개해 주세요",
                        "누구와 함께 나올까요?",
                        "어떤 순간을 기억하고 싶나요?",
                        "동화를 어디로 보내 드릴까요?",
                      ][step]
                    }
                  </h1>
                  {step === 2 && (
                    <>
                      <label>
                        아이 이름이나 별명
                        <input
                          className="field mt-2"
                          maxLength={8}
                          placeholder="한글 1~8자"
                          value={name}
                          onChange={(e) =>
                            setData({ ...data, name: e.target.value })
                          }
                        />
                      </label>
                      <label className="mt-6 block">
                        나이
                        <select
                          className="field mt-2"
                          value={age}
                          onChange={(e) =>
                            setData({ ...data, age: Number(e.target.value) })
                          }
                        >
                          <option value={0}>나이를 골라 주세요</option>
                          {Array.from({ length: 13 }, (_, i) => (
                            <option key={i} value={i + 1}>
                              {i + 1}살
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  {step === 3 && (
                    <label>
                      동화에 함께 나올 가족
                      <input
                        className="field mt-2"
                        placeholder="예를 들어 엄마와 아빠"
                        value={family}
                        maxLength={40}
                        onChange={(e) =>
                          setData({ ...data, family: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {step === 4 && (
                    <label>
                      {topic(name)} 어떤 말이나 행동을 했나요?
                      <textarea
                        className="field mt-3"
                        rows={5}
                        placeholder="첫눈이 오자 강아지한테 목도리를 둘러 줬어요."
                        maxLength={200}
                        value={memory}
                        onChange={(e) =>
                          setData({ ...data, memory: e.target.value })
                        }
                      />
                      <span className="block text-right text-label text-ink-sub tabular-nums">
                        {memory.length} / 200
                      </span>
                    </label>
                  )}
                  {step === 5 && (
                    <label>
                      받을 이메일
                      <input
                        className="field mt-2"
                        type="email"
                        maxLength={254}
                        placeholder="family@example.com"
                        value={email}
                        onChange={(e) =>
                          setData({ ...data, email: e.target.value })
                        }
                      />
                    </label>
                  )}
                  <button className="action mt-8">
                    {step === 5 ? "가족사진 고르기" : "다음"}
                  </button>
                </form>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
