"use client";
import { useEffect, useState, useRef } from "react";
import { campaign } from "@/products/source";
import { loadProduct, shared } from "@/products/browser";
import {
  fill,
  nickname,
  options,
  ruleVersion,
  validAnswers,
} from "@/products/story";
import type { Answers, Product, Source, ConsentCopy } from "@/products/types";
import type { Offer } from "@/server/types";
import { measure } from "@/features/orders/actions";
import { Character } from "@/blocks/character";
import { tint } from "@/blocks/common";
import { Price, PriceClock } from "@/blocks/price";
import { Reading, Chapters } from "@/layouts/reading";
import { Birth, BirthTime, birthError, minutes, empty, unknown } from "./birth";
import { age, cast, solar, rank, pillars } from "./calendar";
import { Checkout } from "./checkout";

type Props = { source: Source; home: string; price: Offer; copy: ConsentCopy };
type Draft = { step: number; answers: Partial<Answers> };
function persist(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}
function read(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function restored(p: Product, key: string, landing: string): Draft {
  const initial = {
    step: 0,
    answers: {
      ...p.landings[landing].defaults,
      timeKnown: false,
      sajuRuleVersion: ruleVersion,
    },
  };
  try {
    const saved = JSON.parse(read(key) ?? "null") as Draft;
    if (
      !saved ||
      !Number.isInteger(saved.step) ||
      saved.step < 0 ||
      saved.answers.sajuRuleVersion !== ruleVersion
    )
      return initial;
    const end = p.questions.length;
    if (saved.step >= end && validAnswers(p, saved.answers as Answers))
      return { ...saved, step: Math.min(end + 1, saved.step) };
    return {
      ...saved,
      step: Math.min(
        saved.step,
        p.questions.findIndex((q) => q.type === "birth"),
      ),
    };
  } catch {
    return initial;
  }
}
export function Questions(props: Props) {
  const [product, setProduct] = useState<Product>();
  const [error, setError] = useState(false);
  useEffect(() => {
    loadProduct(props.source.product)
      .then(setProduct)
      .catch(() => setError(true));
  }, [props.source.product]);
  if (error)
    return (
      <button className="minor" onClick={() => location.reload()}>
        다시 불러오기
      </button>
    );
  return product ? (
    <Flow {...props} p={product} />
  ) : (
    <p role="status">질문을 불러오고 있어요.</p>
  );
}
function Flow({
  source: initial,
  home,
  price,
  copy,
  p,
}: Props & { p: Product }) {
  const [source] = useState(() => {
    if (Object.keys(initial.source).length) return initial;
    try {
      return {
        ...initial,
        source: campaign(JSON.parse(read("utm:" + home) ?? "{}")),
      };
    } catch {
      return initial;
    }
  });
  const key = "story:" + source.product + ":" + source.landing;
  const [{ step, answers }, setDraft] = useState(() =>
    restored(p, key, source.landing),
  );
  const [child, setChild] = useState(empty),
    [parent, setParent] = useState(empty);
  const [time, setTime] = useState(unknown);
  const [confirmed, setConfirmed] = useState(false);
  const [warn, setWarn] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  const end = p.questions.length;
  const q = p.questions[step];
  const stage = step < end ? "start" : step === end ? "free" : "checkout";
  const final = answers as Answers;
  const portrait =
    step >= end ? p.compose(final).portrait : p.compose(p.sample).portrait;
  const record = useRef(new Set<string>());
  useEffect(() => {
    const safe = { ...answers };
    if (!nickname.test(safe.name ?? "")) delete safe.name;
    persist(key, JSON.stringify({ step, answers: safe }));
  }, [answers, key, step]);
  useEffect(() => {
    const flag = "seen:" + key + ":" + stage;
    if (record.current.has(flag) || read(flag)) return;
    record.current.add(flag);
    persist(flag, "1");
    void measure({ ...source, stage }).catch(() => {});
  }, [key, stage, source]);
  useEffect(() => {
    const pop = (event: PopStateEvent) => {
      setWarn(false);
      setInvalid(false);
      setDraft((s) => {
        const next = event.state?.step ?? 0;
        if (next > s.step) {
          const prev = p.questions[s.step];
          if (
            !prev ||
            prev.type === "birth" ||
            prev.type === "time" ||
            !s.answers[prev.id] ||
            next > s.step + 1
          )
            return s;
          if (next >= end && !validAnswers(p, s.answers as Answers)) return s;
        }
        return { ...s, step: Math.max(0, next) };
      });
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [p, end]);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.querySelector("h1")?.setAttribute("tabindex", "-1");
    main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [step]);
  function go(next: number, a = answers) {
    setInvalid(false);
    setWarn(false);
    if (next < 0) {
      location.assign(home);
      return;
    }
    if (next > step) history.pushState({ step: next }, "", location.href);
    else history.replaceState({ step: next }, "", location.href);
    setDraft({ step: next, answers: a });
  }
  function update(value: string | string[]) {
    const next = { ...answers, [q.id]: value };
    for (const dep of p.questions)
      if (dep.depends === q.id && answers[q.id] !== value) delete next[dep.id];
    setDraft({ step, answers: next });
  }
  function question() {
    const isParent = q.id === "parentCharacter";
    const birth = isParent ? parent : child;
    const text = fill(answers);
    const selected = answers[q.id];
    const message =
      q.type === "name" &&
      (invalid || selected) &&
      !nickname.test(answers.name?.trim() ?? "")
        ? "한글로 1~8자까지 적어 주세요"
        : q.type === "birth" && (invalid || birth.value.length === 8)
          ? birthError(birth, isParent)
          : "";
    const disabled =
      q.type === "name"
        ? !answers.name?.trim() || !!message
        : q.type === "choice"
          ? q.pick
            ? answers.plays?.length !== q.pick
            : !selected
          : q.type === "time"
            ? !time.mode ||
              (time.mode === "정확히 알아요" && !time.clock) ||
              (time.mode === "대략 알아요" && !time.slot)
            : !birth.value || !!message;
    function advance() {
      if (disabled) return;
      const a = { ...answers };
      if (q.type === "name") a.name = a.name!.trim();
      if (q.type === "birth") {
        const date = solar(birth.value, birth.calendar);
        if (!date) {
          setInvalid(true);
          return;
        }
        if (!isParent && !confirmed && (age(date) < 3 || age(date) > 9)) {
          if (!warn) {
            setWarn(true);
            return;
          }
          setConfirmed(true);
        }
        a[isParent ? "parentCharacter" : "character"] = cast(date);
      }
      if (q.type === "time") a.timeKnown = minutes(time) !== undefined;
      if (step === end - 1) {
        if (a.plays) {
          const date = solar(child.value, child.calendar);
          if (!date) {
            go(p.questions.findIndex((s) => s.type === "birth"));
            return;
          }
          const chart = pillars(date, minutes(time));
          a.character = cast(date, minutes(time));
          a.talents = rank(chart, [...a.plays, a.flow!]);
        }
        if (!validAnswers(p, a as Answers)) {
          go(0);
          return;
        }
      }
      go(step + 1, a);
    }
    return (
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          advance();
        }}
      >
        <div className="mb-6 flex items-center gap-4">
          <button type="button" className="minor" onClick={() => go(step - 1)}>
            이전
          </button>
          <div className="h-2 grow overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-primary"
              style={{ width: ((step + 1) * 100) / end + "%" }}
            />
          </div>
          <span className="text-label tabular-nums">
            {step + 1} / {end}
          </span>
        </div>
        <Character name={p.sample.character} compact />
        <h1 id="question" className="title mt-5 text-center">
          {text(q.title)}
        </h1>
        {q.help && (
          <p id="question-help" className="mt-3 text-center text-ink-sub">
            {text(q.help)}
          </p>
        )}
        <fieldset aria-labelledby="question" className="mt-6 space-y-3">
          {q.type === "choice" &&
            options(q, answers).map((o) => {
              const list = answers.plays ?? [];
              const checked = q.pick ? list.includes(o.id) : selected === o.id;
              return (
                <label className="choice" key={o.id}>
                  {text(o.label)}
                  <input
                    name="answer"
                    type={q.pick ? "checkbox" : "radio"}
                    checked={checked}
                    disabled={!!q.pick && !checked && list.length >= q.pick}
                    onChange={() =>
                      update(
                        q.pick
                          ? checked
                            ? list.filter((v) => v !== o.id)
                            : [...list, o.id]
                          : o.id,
                      )
                    }
                  />
                </label>
              );
            })}
          {q.type === "name" && (
            <input
              className="field"
              placeholder={q.placeholder}
              aria-label="아이 이름"
              aria-describedby={
                message ? "question-help error" : "question-help"
              }
              aria-invalid={!!message}
              value={answers.name ?? ""}
              onChange={(e) => update(e.target.value)}
            />
          )}
          {q.type === "birth" && (
            <Birth
              value={birth}
              error={message}
              change={(b) => {
                setInvalid(false);
                setWarn(false);
                if (isParent) setParent(b);
                else {
                  setChild(b);
                  setConfirmed(false);
                }
              }}
            />
          )}
          {q.type === "time" && <BirthTime value={time} change={setTime} />}
        </fieldset>
        {message && (
          <p className="error" role="alert" id="error">
            {message}
          </p>
        )}
        {warn && (
          <p className="mt-4" role="alert">
            4~7세 아이에게 맞춘 글이에요. 그래도 볼까요?
          </p>
        )}
        <button className="action mt-6" disabled={disabled}>
          {warn ? "계속하기" : step === end - 1 ? "무료 결과 보기" : "다음"}
        </button>
      </form>
    );
  }
  function free() {
    const story = p.compose(final);
    return (
      <>
        <header className="mb-4 flex items-center justify-between">
          <h1 className="text-heading">무료 이야기</h1>
          <button className="minor" onClick={() => go(0)}>
            답 고치기
          </button>
        </header>
        <Reading story={story} />
        <section className="mt-12">
          <h2 className="title">{story.heading}</h2>
          <p className="mt-2 text-label text-ink-sub">결제하면 열리는 글</p>
          <Chapters items={story.chapters} />
        </section>
        <div className="mt-8 space-y-4 text-center">
          <Price price={price} place="free" />
          <button className="action" onClick={() => go(end + 1)}>
            {story.unlock}
          </button>
        </div>
        <p className="mt-6 text-caption text-ink-sub">{story.basis}</p>
        <p className="mt-2 text-caption text-ink-sub">{shared.notice}</p>
      </>
    );
  }
  return (
    <div ref={main} style={tint(portrait.tint)}>
      <PriceClock price={price} />
      <div className="arrival" key={step}>
        {q ? (
          question()
        ) : step === end ? (
          free()
        ) : (
          <Checkout
            name={p.name}
            price={price}
            copy={copy}
            source={source}
            answers={final}
            back={() => go(end)}
          />
        )}
      </div>
    </div>
  );
}
