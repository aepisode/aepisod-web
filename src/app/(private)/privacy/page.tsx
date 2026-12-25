import type { Metadata } from "next";
import Link from "next/link";
import { privacyContact } from "@/features/storybook/service";
import { measurementId } from "@/app/visit-preference";
import { VisitSwitch } from "./switch";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | 애피소드",
  robots: { index: false, follow: false },
};

const h2 = "mt-12 text-heading";
const list = "mt-3 list-disc space-y-2 pl-5";
const link = "underline underline-offset-4";

function Out({ href, children }: { href: string; children: string }) {
  return (
    <a className={link} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

// 운영 코드와 공식 문서로 확인한 사실만 적는다. 근거는 docs/deployment.md에 있다.
export default function Privacy() {
  const { email, officer } = privacyContact();
  return (
    <main className="page">
      <h1 className="title">애피소드 개인정보 처리방침</h1>
      <p className="mt-2 text-label text-ink-sub">시행일 2026년 12월 26일</p>
      <p className="mt-6">
        aepisod.com은 방문자 수와 화면이 쓰기 편한지 알아보려고 방문 분석 도구
        두 가지를 씁니다. 이 페이지는 방문 분석을 설명합니다. 동화 신청에서 받는
        정보는{" "}
        <Link prefetch={false} className={link} href="/legal/storybook-privacy">
          우리 아이 동화 개인정보 처리방침
        </Link>
        에 따로 적었습니다.
      </p>

      <section id="off" className="scroll-mt-6">
        <h2 className={h2}>방문 분석 끄기</h2>
        <p className="mt-3">
          끄면 이 브라우저에서 Google Analytics와 Microsoft Clarity를 실행하지
          않고, 이미 만든 분석 쿠키를 지웁니다. 설정은 이 브라우저에만 남고
          언제든 다시 켤 수 있습니다. 브라우저의 사이트 데이터를 지우면 다시
          켜집니다.
        </p>
        <VisitSwitch />
      </section>

      <h2 className={h2}>쓰는 곳과 하는 일</h2>
      <ul className={list}>
        <li>
          Google Analytics: 첫 화면, 인쇄 자료와 육아 가이드 페이지, 우리 아이
          동화 시작 화면에서 방문 수와 들어온 경로를 셉니다. 동화는 시작 화면을
          연 기록 한 번만 보내고 신청, 사진, 결제, 접수 화면에서는 보내지
          않습니다.
        </li>
        <li>
          Microsoft Clarity: 첫 화면, 인쇄 자료와 육아 가이드 목록, 육아 가이드
          글에서 누르고 내리는 움직임을 기록해 화면을 고치는 데 씁니다. 화면의
          글자는 가린 채 기록합니다. 이름을 적는 칸이 있는 인쇄 자료와 동화
          화면에서는 실행하지 않습니다.
        </li>
      </ul>

      <h2 className={h2}>보내는 정보</h2>
      <ul className={list}>
        <li>
          보는 페이지 주소와 제목, 방문 시각, 브라우저와 기기 종류, 화면 크기,
          언어, IP 주소로 짐작한 대략의 지역
        </li>
        <li>미리 정한 유입 경로 이름(예: naver, instagram)</li>
        <li>Google Analytics: 쿠키에 저장한 무작위 방문자 번호</li>
        <li>
          Microsoft Clarity: 클릭, 스크롤, 마우스 움직임, 화면 크기 변화와
          글자를 가린 화면 구조
        </li>
      </ul>
      <p className="mt-3">
        아이 이름, 나이, 아이의 말, 사진, 이메일, 휴대폰 번호, 주문 번호와
        이전에 보던 사이트 주소는 보내지 않습니다. 페이지 주소에 붙은 다른 값도
        지우고 보냅니다. 구글은 IP 주소를 지역 확인과 스팸 차단에만 쓰고 방문자
        번호와 묶지 않으며 쓴 뒤 버린다고 밝힙니다.
      </p>

      <h2 className={h2}>받는 회사와 나라</h2>
      <ul className={list}>
        <li>
          Google LLC, 미국(1600 Amphitheatre Parkway, Mountain View, CA 94043).
          구글이 시설을 둔 여러 나라에서 처리될 수 있습니다.{" "}
          <Out href="https://policies.google.com/technologies/partner-sites">
            구글의 데이터 사용 안내
          </Out>
        </li>
        <li>
          Microsoft Corporation, 미국(One Microsoft Way, Redmond, WA 98052).
          Microsoft Azure에 저장합니다.{" "}
          <Out href="https://www.microsoft.com/en-us/privacy/privacystatement">
            마이크로소프트 개인정보처리방침
          </Out>
        </li>
      </ul>
      <p className="mt-3">
        화면을 열 때 암호화된 인터넷 통신으로 보냅니다. 광고 기능은 쓰지
        않습니다. 광고 쿠키와 맞춤 광고는 거부로 두었고 구글 신호와 광고 개인
        최적화를 껐습니다.
      </p>

      <h2 className={h2}>쿠키와 보관 기간</h2>
      <ul className={list}>
        <li>_ga: 방문자를 구분합니다. 2년 동안 남습니다.</li>
        <li>
          _ga_{measurementId.slice(2)}: 한 번의 방문을 이어 셉니다. 2년 동안
          남습니다.
        </li>
        <li>
          Microsoft Clarity는 쿠키를 만들지 않게 설정했습니다. 그래서 화면마다
          다른 방문으로 셉니다.
        </li>
        <li>
          Google Analytics는 방문 기록을 2개월, 방문자별 자료를 14개월
          보관합니다. 다시 방문하면 14개월을 새로 셉니다.
        </li>
        <li>
          Microsoft Clarity는 기록을 30일 보관합니다. 즐겨찾기한 기록, 임의로
          고른 일부 기록과 히트맵은 최대 9개월 보관합니다.
        </li>
      </ul>
      <p className="mt-3">브라우저에 따라 쿠키가 더 일찍 지워질 수 있습니다.</p>

      <h2 className={h2}>거부하는 방법</h2>
      <ul className={list}>
        <li>
          위의{" "}
          <a className={link} href="#off">
            방문 분석 끄기
          </a>
          를 누르세요.
        </li>
        <li>
          브라우저 설정에서 쿠키를 차단하거나 지우면 분석 쿠키가 남지 않습니다.
          이때도 쿠키 없는 방문 기록은 보내질 수 있어 보내지 않으려면 끄기를
          누르세요.
        </li>
        <li>거부해도 모든 화면을 똑같이 쓸 수 있습니다.</li>
      </ul>

      <h2 className={h2}>문의</h2>
      <p className="mt-3">
        {officer} ·{" "}
        <a className={link} href={"mailto:" + email}>
          {email}
        </a>
      </p>
      <p className="mt-3">
        개인정보침해 신고는 118, 분쟁조정은 1833-6972로 문의할 수 있습니다.
        바뀌는 내용은 이 페이지에 미리 안내합니다.
      </p>
    </main>
  );
}
