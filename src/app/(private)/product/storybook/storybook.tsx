"use client";
import { useEffect, useState, useRef } from "react";
import { Measurement } from "./pixel";
import { MeasureStart, leaveStart } from "@/app/measure-visit";
import Link from "next/link";
import { regexes } from "zod/v4/core";
import Image from "next/image";
import {
  book,
  attribution,
  seasons,
  ideaError,
  validPhone,
  withChild,
  type Season,
  type StoryDisplay,
  type Details,
  type Draft,
} from "@/products/storybook/product";
import { trackBook } from "@/features/storybook/actions";
import { unwrap } from "@/blocks/action-result";
import { Photos } from "./photos";
import { Preparation } from "./preparation";
import { Screen, Bar, Footer, chip } from "./frame";
import styles from "./storybook.module.css";

function Start({ season }: { season: Season }) {
  const { columns, title, description } = seasons[season];
  return (
    <>
      <div
        className="relative h-[min(400px,51svh)] overflow-hidden bg-tint"
        role="img"
        aria-label="여러 가족의 동화 그림 예시"
      >
        <div className={styles.wall}>
          {columns.map((column) => (
            <div key={column[0]}>
              {[...column, ...column, ...column].map((image, i) => (
                <Image
                  key={i}
                  width={420}
                  height={470}
                  unoptimized
                  loading="eager"
                  src={"/storybook/" + season + "/" + image + ".webp"}
                  alt=""
                  className="mb-2.5 aspect-[1/1.12] h-auto w-full rounded-control object-cover"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="px-5 pt-4 pb-6">
        <h1 className="font-title text-display">
          우리 아이가 주인공인
          <br />
          {title}
        </h1>
        <p className="mt-2 text-ink-sub">{description}</p>
      </div>
    </>
  );
}
function Choices({
  data,
  update,
}: {
  data: Details;
  update: (patch: Partial<Details>) => void;
}) {
  const { choices, ideas } = seasons[data.season];
  const error = data.idea && ideaError(data.idea);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (data.story === 3) panel.current?.scrollIntoView({ block: "nearest" });
  }, [data.story]);
  return (
    <>
      <h1 tabIndex={-1} className="title">
        어떤 이야기로 만들까요?
      </h1>
      {choices.map((choice, i) => (
        <button
          type="button"
          key={choice.title}
          aria-pressed={data.story === i}
          onClick={() => update({ story: i })}
          className="mt-2.5 flex w-full items-center gap-4 rounded-control border-2 border-transparent bg-surface p-2.5 text-left aria-pressed:border-ink aria-pressed:bg-tint"
        >
          <Image
            unoptimized
            width={72}
            height={84}
            alt=""
            src={choice.image}
            className="h-21 w-18 shrink-0 rounded-control object-cover"
          />
          <span className="text-label text-ink-sub">
            <b className="block text-reading leading-normal font-semibold text-ink">
              {choice.title}
            </b>
            {choice.description}
          </span>
        </button>
      ))}
      {data.story === 3 && (
        <div ref={panel} className="scroll-mb-28 pt-4">
          <textarea
            className="field min-h-24 resize-none"
            maxLength={100}
            value={data.idea}
            placeholder={"예) " + ideas[0]}
            aria-label="원하는 이야기"
            aria-invalid={!!error}
            onChange={(e) => update({ idea: e.target.value })}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <button
                key={idea}
                type="button"
                className="min-h-11 rounded-control bg-surface px-3.5 text-label"
                onClick={() => update({ idea })}
              >
                {idea}
              </button>
            ))}
          </div>
          <p className="mt-2 text-caption text-ink-sub">
            만화나 영화 속 캐릭터는 넣을 수 없어요.
          </p>
        </div>
      )}
    </>
  );
}

export function Storybook({
  arrived,
  visit,
  display,
  source,
  legal,
  consent,
  season,
  initial,
  remaining,
}: {
  arrived?: string;
  visit?: string;
  season: Season;
  initial?: Draft;
  display: StoryDisplay;
  source: Record<string, string>;
  legal: React.ReactNode;
  consent: React.ReactNode;
  remaining: number | null;
}) {
  const [draft, setDraft] = useState(initial);
  const firstSource = useRef(source);
  const visited = useRef(false);
  useEffect(() => {
    // A tab remembers only campaign codes until the application is saved.
    const key = "ae-book-source-" + season;
    try {
      if (draft) {
        visited.current = true;
        sessionStorage.removeItem(key);
        return;
      }
      const previous = sessionStorage.getItem(key);
      if (previous !== null)
        firstSource.current = attribution(JSON.parse(previous));
      else sessionStorage.setItem(key, JSON.stringify(source));
      const visit = "ae-book-visit-" + season;
      if (visited.current || sessionStorage.getItem(visit)) return;
      visited.current = true;
      // Remember it only once counted, so a reload that cuts it off retries.
      void trackBook(season, "visit", firstSource.current)
        .then((r) => r.ok && sessionStorage.setItem(visit, "1"))
        .catch(() => {});
    } catch {}
  }, [draft, season, source]);
  const [campaign, setCampaign] = useState(source);
  const [preview, setPreview] = useState<File>();
  const [deleted, setDeleted] = useState(false);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const empty: Details = {
    season,
    name: "",
    age: 0,
    story: -1,
    idea: "",
    family: [],
    memory: "",
    email: "",
    phone: "",
  };
  const [data, setData] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const { name, age, story, idea, family, memory, email, phone } = data;
  const [touched, setTouched] = useState({ email: false, phone: false });
  const validName = /^[가-힣]{1,10}$/.test(name.trim());
  const validEmail = regexes.email.test(email.trim());
  const ready = [
    true,
    story >= 0 && (story !== 3 || !ideaError(idea)),
    validName && age,
    family.length,
    memory.trim(),
    validEmail && validPhone(phone),
  ][step];
  function update(patch: Partial<Details>) {
    setData({ ...data, ...patch });
  }
  function go(next: number) {
    setError("");
    setStep(next);
  }
  async function next() {
    if (!ready || busy) return;
    setBusy(true);
    try {
      if (step === 0) {
        leaveStart();
        setCampaign(firstSource.current);
      }
      if (step < 2)
        await unwrap(
          trackBook(
            season,
            step === 0 ? "start" : "selected",
            firstSource.current,
          ),
        );
      go(step + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (remaining === null) return;
    const timer = setTimeout(() => setClosed(true), remaining);
    return () => clearTimeout(timer);
  }, [remaining]);
  useEffect(() => {
    if (step || draft)
      container.current?.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, draft]);
  if (draft)
    return (
      <Preparation
        arrived={arrived === draft.id}
        display={display}
        draft={draft}
        file={preview}
        closed={closed}
        onChange={(saved) => {
          if (!saved || saved.paid) setPreview(undefined);
          if (!saved) setDeleted(true);
          setDraft(saved);
        }}
      />
    );
  if (deleted)
    return (
      <div className="page">
        <h1 className="title">사진과 답을 지웠어요</h1>
        <button className="action mt-8" onClick={() => location.reload()}>
          처음으로
        </button>
      </div>
    );
  if (closed)
    return (
      <div className="page">
        <h1 className="title">이번 동화 접수가 끝났어요</h1>
        <Link prefetch={false} className="minor" href="/product/storybook">
          지금 신청할 수 있는 동화 보기
        </Link>
      </div>
    );
  return (
    <div ref={container}>
      {step === 6 ? (
        <Photos
          source={campaign}
          consent={consent}
          recipient={display.recipient}
          details={{
            ...data,
            name: name.trim(),
            email: email.trim(),
            idea: story === 3 ? idea.trim() : "",
          }}
          back={() => go(5)}
          onSaved={(saved, file) => {
            setData(empty);
            setDraft(saved);
            setPreview(file);
            go(0);
          }}
        />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void next();
          }}
        >
          <Screen busy={busy}>
            {step === 0 ? (
              <>
                <Start season={season} />
                {visit && <MeasureStart url={visit} source={source} />}
                {display.pixel && <Measurement pixel={display.pixel} />}
              </>
            ) : (
              <>
                <Bar back={() => go(step - 1)} step={step} />
                <div key={step} className="arrival px-5 pt-4 pb-6">
                  {step === 1 && <Choices data={data} update={update} />}
                  {step === 2 && (
                    <>
                      <h1 tabIndex={-1} className="title">
                        주인공을 알려 주세요
                      </h1>
                      <label className="mt-6 block text-label">
                        아이 이름 (별명도 좋아요)
                        <input
                          className="field mt-2"
                          placeholder="지우"
                          maxLength={10}
                          value={name}
                          autoComplete="off"
                          onChange={(e) => update({ name: e.target.value })}
                        />
                      </label>
                      {name && !validName && (
                        <p className="error">한글로 1~10자까지 적어 주세요.</p>
                      )}
                      <p className="mt-6 mb-2 text-label">나이</p>
                      <div className="flex flex-wrap gap-2">
                        {[3, 4, 5, 6, 7, 8].map((a) => (
                          <button
                            type="button"
                            key={a}
                            className={chip}
                            aria-pressed={a === age}
                            onClick={() => update({ age: a })}
                          >
                            {a}살
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <h1 tabIndex={-1} className="title">
                        {withChild(name.trim())} 함께 나올
                        <br />
                        가족을 골라 주세요
                      </h1>
                      <p className="mt-2 text-ink-sub">여러 명 골라도 돼요.</p>
                      <div className="mt-6 flex flex-wrap gap-2">
                        {book.family.map((member) => (
                          <button
                            type="button"
                            key={member}
                            className={chip}
                            aria-pressed={family.includes(member)}
                            onClick={() =>
                              update({
                                family: family.includes(member)
                                  ? family.filter((m) => m !== member)
                                  : [...family, member],
                              })
                            }
                          >
                            {member}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {step === 4 && (
                    <>
                      <h1 tabIndex={-1} className="title">
                        기억하고 싶은
                        <br />
                        아이의 말이 있나요?
                      </h1>
                      <p className="mt-2 text-ink-sub">
                        귀여웠던 행동도 좋아요. 이 말이 동화에 그대로 들어가요.
                      </p>
                      <textarea
                        className="field mt-6 min-h-32 resize-none"
                        maxLength={60}
                        value={memory}
                        aria-label="아이의 말이나 행동"
                        placeholder={"예) " + seasons[season].memory}
                        onChange={(e) => update({ memory: e.target.value })}
                      />
                    </>
                  )}
                  {step === 5 && (
                    <>
                      <h1 tabIndex={-1} className="title">
                        동화를 어디로
                        <br />
                        보내 드릴까요?
                      </h1>
                      <label className="mt-6 block text-label">
                        이메일
                        <input
                          type="email"
                          autoComplete="email"
                          aria-invalid={touched.email && !validEmail}
                          onBlur={() => setTouched({ ...touched, email: true })}
                          className="field mt-2"
                          value={email}
                          placeholder="mom@example.com"
                          maxLength={254}
                          onChange={(e) => update({ email: e.target.value })}
                        />
                      </label>
                      {touched.email && !validEmail && (
                        <p className="error">
                          이메일 주소를 다시 확인해 주세요.
                        </p>
                      )}
                      <label className="mt-6 block text-label">
                        보호자 휴대폰 번호
                        <input
                          type="tel"
                          autoComplete="tel"
                          aria-invalid={touched.phone && !validPhone(phone)}
                          onBlur={() => setTouched({ ...touched, phone: true })}
                          className="field mt-2"
                          value={phone}
                          placeholder="010-0000-0000"
                          maxLength={15}
                          onChange={(e) => update({ phone: e.target.value })}
                        />
                      </label>
                      {touched.phone && !validPhone(phone) && (
                        <p className="error">
                          010으로 시작하는 휴대폰 번호 11자리를 적어 주세요.
                        </p>
                      )}
                      <p className="mt-2 text-caption text-ink-sub">
                        사진 사용에 동의하시면 확인 문자를 보내 드려요.
                      </p>
                    </>
                  )}
                </div>
              </>
            )}
            <Footer error={error}>
              <button
                disabled={!ready || busy}
                className="action"
                type="submit"
              >
                {step ? "다음" : "우리 아이 동화 만들기"}
              </button>
            </Footer>
          </Screen>
          {step === 0 && <div className="px-5">{legal}</div>}
        </form>
      )}
    </div>
  );
}
