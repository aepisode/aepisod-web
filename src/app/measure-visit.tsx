"use client";

import { campaign } from "@/products/source";
import { useEffect } from "react";
import {
  measurementId,
  onVisitsOff,
  stopGoogle,
  visitsOff,
} from "./visit-preference";

const clarityId = "zxkrlb9syu";
let started = false;

// 자유 입력은 UTM 이름으로 들어와도 전달하지 않는다. 캠페인 등록 시 추가한다.
const campaigns = {
  source: ["google", "naver", "kakao", "instagram", "facebook", "meta"],
  medium: ["cpc", "social", "paid_social", "email", "referral", "paid"],
  campaign: ["launch", "prelaunch", "xmas_storybook_2612"],
};
// Report only which known service sent a reader, never the referring address.
const referrers: [RegExp, string, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "google", "organic"],
  [/(^|\.)naver\.com$/, "naver", "organic"],
  [/(^|\.)daum\.net$/, "daum", "organic"],
  [/(^|\.)bing\.com$/, "bing", "organic"],
  [/(^|\.)(chatgpt|openai)\.com$/, "chatgpt", "referral"],
  [/(^|\.)perplexity\.ai$/, "perplexity", "referral"],
  [/(^|\.)(threads\.(net|com))$/, "threads", "social"],
  [/(^|\.)instagram\.com$/, "instagram", "social"],
  [/(^|\.)facebook\.com$/, "facebook", "social"],
  [/(^|\.)kakao\.com$/, "kakao", "social"],
];
function referral(): Record<string, string> {
  if (!URL.canParse(document.referrer)) return {};
  const { hostname } = new URL(document.referrer);
  const known = referrers.find(([host]) => host.test(hostname));
  return known ? { utm_source: known[1], utm_medium: known[2] } : {};
}

function attribution(params: URLSearchParams) {
  const result: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(campaigns)) {
    const values = params.getAll("utm_" + key);
    if (values.length === 1 && allowed.includes(values[0]))
      result["utm_" + key] = values[0];
  }
  return result;
}

function load(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = src;
  document.head.append(script);
}

let viewSent = false;
let leaving = false;

function start(url: string, tags: Record<string, string>, replay = true) {
  const w = window as Window & {
    dataLayer?: IArguments[];
    clarity?: { (...args: unknown[]): void; q: unknown[][] };
  };
  const queue = (w.dataLayer ??= []);
  const gtag: (...args: unknown[]) => void = function () {
    // gtag.js distinguishes arguments objects from arrays.
    // eslint-disable-next-line prefer-rest-params
    queue.push(arguments);
  };
  // 방문 수를 세는 분석 쿠키만 허용한다. 광고 저장과 광고 활용은 거부한다.
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  // The tag can initialize a destination on "js", before "config".
  const options = {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: url,
    page_referrer: "",
    page_title: document.title,
    campaign_source: tags.utm_source,
    campaign_medium: tags.utm_medium,
    campaign_name: tags.utm_campaign,
  };
  gtag("set", options);
  gtag("js", new Date());
  gtag("config", measurementId, options);
  gtag("event", "page_view", {
    event_callback: () => {
      viewSent = true;
      if (leaving) stopGoogle();
    },
  });
  // 다른 탭에서 끄면 GA4는 바로 멈춘다. Clarity는 다음 화면부터 실행하지 않는다.
  onVisitsOff(stopGoogle);
  load("https://www.googletagmanager.com/gtag/js?id=" + measurementId);

  if (!replay) return;
  const q: unknown[][] = [];
  w.clarity = Object.assign(
    (...args: unknown[]) => {
      q.push(args);
    },
    { q },
  );
  w.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
  for (const [key, value] of Object.entries(tags)) w.clarity("set", key, value);
  load("https://www.clarity.ms/tag/" + clarityId);
}

// A tag can keep history listeners after React unmounts. Never put a
// different URL in this document, even on a raw History API navigation.
function isolateHistory(url: string) {
  for (const key of ["pushState", "replaceState"] as const) {
    const write = history[key].bind(history);
    history[key] = (data, unused, target) => {
      const next = new URL(target ?? url, url);
      if (next.origin !== location.origin) return write(data, unused, target);
      if (next.origin + next.pathname === url && !next.search)
        return write(data, unused, url);
      if (key === "pushState") location.assign(next.href);
      else location.replace(next.href);
    };
  }
}

// Search pages are static, so the browser decides whether this is the public
// site. Readers arriving from a search stay on the same document.
export function MeasureReading({
  url,
  replay,
}: {
  url: string;
  replay: boolean;
}) {
  useEffect(() => {
    if (
      started ||
      visitsOff() ||
      location.origin + location.pathname !== url ||
      window.top !== window
    )
      return;
    // A fresh document clears free-form values from navigation timing too.
    if (location.search) {
      const tags = attribution(new URLSearchParams(location.search));
      location.replace(url + "#visit:" + new URLSearchParams(tags));
      return;
    }
    const arrived = location.hash.startsWith("#visit:");
    const tags = arrived
      ? attribution(new URLSearchParams(location.hash.slice(7)))
      : referral();
    if (arrived) history.replaceState(history.state, "", url);
    // Tags read this themselves. The previous page can be a private address.
    Object.defineProperty(document, "referrer", {
      value: "",
      configurable: true,
    });
    started = true;
    isolateHistory(url);
    start(url, tags, replay);
  }, [url, replay]);
  return null;
}

export function MeasureVisit({ url }: { url: string }) {
  useEffect(() => {
    if (
      started ||
      visitsOff() ||
      location.origin + location.pathname !== url ||
      window.top !== window
    )
      return;

    // A fresh document also clears the initial URL in navigation timing, the
    // referrer and server-rendered links. Carry only known codes for one hop.
    if (location.search) {
      const params = new URLSearchParams(location.search);
      if (location.pathname.startsWith("/product/")) {
        try {
          sessionStorage.setItem(
            "utm:" + location.pathname,
            JSON.stringify(campaign(Object.fromEntries(params))),
          );
        } catch {}
      }
      const tags = attribution(params);
      location.replace(url + "#visit:" + new URLSearchParams(tags));
      return;
    }
    if (document.referrer) {
      location.replace(url + "?visit");
      return;
    }
    const tags = location.hash.startsWith("#visit:")
      ? attribution(new URLSearchParams(location.hash.slice(7)))
      : {};
    if (location.href !== url) history.replaceState(history.state, "", url);
    started = true;
    isolateHistory(url);
    start(url, tags);
  }, [url]);
  return null;
}

// 동화는 시작 화면에서 방문 한 번만 GA4에 보낸다. 신청 단계가 시작되면
// 공식 끄기 값을 켜서 이 문서가 닫힐 때까지 아무것도 보내지 않는다.
export function MeasureStart({
  url,
  source,
}: {
  url: string;
  source: Record<string, string>;
}) {
  useEffect(() => {
    if (
      started ||
      leaving ||
      visitsOff() ||
      location.origin + location.pathname !== url ||
      window.top !== window
    )
      return;
    started = true;
    // 신청 유입 코드는 서버가 이미 받았다. 태그가 읽는 주소에는 남기지 않는다.
    if (location.href !== url) history.replaceState(history.state, "", url);
    Object.defineProperty(document, "referrer", {
      value: "",
      configurable: true,
    });
    start(url, attribution(new URLSearchParams(source)), false);
  }, [url, source]);
  return null;
}

// 아직 방문을 보내지 못했으면 그 한 번을 보낸 직후에 끈다.
export function leaveStart() {
  leaving = true;
  if (viewSent || !started) stopGoogle();
}
