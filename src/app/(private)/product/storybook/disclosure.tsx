import Link from "next/link";
import type { storyContext } from "@/features/storybook/service";
type Seller = NonNullable<
  NonNullable<Awaited<ReturnType<typeof storyContext>>>["seller"]
>;
export function Standby() {
  return (
    <main className="page">
      <h1 className="title mt-12">우리 아이 동화를 준비하고 있어요</h1>
      <p className="mt-3 text-ink-sub">아직 신청을 받지 않아요.</p>
    </main>
  );
}
export function SellerInfo({ s }: { s: Seller }) {
  return (
    <footer className="mt-5 border-t border-line py-5 text-caption text-ink-sub">
      <nav className="flex flex-wrap gap-4">
        <a
          className="minor"
          href="/legal/storybook-privacy"
          target="_blank"
          rel="noreferrer"
        >
          개인정보 처리방침
        </a>
        <a
          className="minor"
          href="/legal/storybook-terms"
          target="_blank"
          rel="noreferrer"
        >
          이용약관·환불
        </a>
        <a className="minor" href="/privacy" target="_blank" rel="noreferrer">
          방문 분석 안내
        </a>
        <a className="minor" href={"mailto:" + s.email}>
          문의하기
        </a>
      </nav>
      {s.business && <p>{s.business}</p>}
      {s.representative && <p>대표 {s.representative}</p>}
      {s.businessNumber && <p>사업자등록번호 {s.businessNumber}</p>}
      {s.businessInfoUrl && (
        <p>
          <a
            className="underline"
            href={s.businessInfoUrl}
            target="_blank"
            rel="noreferrer"
          >
            사업자정보 확인
          </a>
        </p>
      )}
      {s.mailOrderRegistration && <p>통신판매 {s.mailOrderRegistration}</p>}
      {s.address && <p>사업장 {s.address}</p>}
      {s.complaintsAddress && <p>불만 처리 {s.complaintsAddress}</p>}
      {s.telephone && (
        <p>
          <a href={"tel:" + s.telephone}>{s.telephone}</a>
        </p>
      )}
      <p>
        {s.privacyOfficer} ·{" "}
        <a className="underline" href={"mailto:" + s.email}>
          {s.email}
        </a>
      </p>
      <p>호스팅 Vercel Inc.</p>
    </footer>
  );
}
function Transfer({ s }: { s: Seller }) {
  if (!s.transfer) return null;
  return (
    <>
      <p>
        가족 그림 제작을 위해 결제와 보호자 동의 확인 후 가족사진과 사진 속 인물
        설명을 암호화된 통신으로 {s.transfer.aiCountries}의{" "}
        {s.transfer.aiCompany}({s.transfer.aiContact}
        )에 보내요.
      </p>
      <p className="mt-2">
        업체 보관 기간은 {s.transfer.aiRetentionDays}일이에요. 처리 후
        저장하거나 AI 학습에 쓰지 않아요.
      </p>
      <p className="mt-2">
        해외 이전 동의를 거부할 수 있어요. 거부하면 가족 그림을 만들 수 없어
        동화를 신청할 수 없어요.
      </p>
    </>
  );
}
export function ConsentDetails({ s }: { s: Seller }) {
  return (
    <div className="mt-3 text-label text-ink-sub">
      <Transfer s={s} />
      <details className="mt-2">
        <summary className="flex min-h-11 items-center underline">
          수집·이용 내용 보기
        </summary>
        <p>
          동화 제작과 전달, 동의 확인을 위해 아이의 이름·나이·말이나 행동, 가족
          구성, 이야기, 사진과 설명, 보호자 전화번호와 이메일을 받아요. 결제하지
          않으면 1시간 안에 삭제해요. 결제한 신청은 사진을 발송 뒤 7일 안에,
          나머지 답은 결제 뒤 1년 안에 삭제해요. 필수 항목은 따로 거부할 수 있고
          거부하면 신청할 수 없어요.
        </p>
        {s.internationalTransfers && <p>{s.internationalTransfers}</p>}
      </details>
      <nav className="flex gap-5">
        <a
          className="minor"
          href="/legal/storybook-privacy"
          target="_blank"
          rel="noreferrer"
        >
          개인정보 처리방침
        </a>
        <a
          className="minor"
          href="/legal/storybook-terms"
          target="_blank"
          rel="noreferrer"
        >
          이용약관·환불 안내
        </a>
      </nav>
    </div>
  );
}
export function LegalStory({
  s,
  privacy,
  pixel,
}: {
  s: Seller;
  privacy: boolean;
  pixel: boolean;
}) {
  return (
    <main className="page space-y-4">
      <h1 className="title">
        {privacy
          ? "우리 아이 동화 개인정보 처리방침"
          : "우리 아이 동화 이용약관과 환불 안내"}
      </h1>
      <p>시행일 {s.effectiveDate}</p>
      {privacy ? (
        <>
          <h2 className="text-heading">신청과 동의 확인</h2>
          <p>
            동화 신청 시 보호자에게 동화 제작과 이메일 전달에 필요한 아이
            이름·나이·말이나 행동, 가족 구성, 선택한 이야기나 직접 적은 내용,
            가족사진·설명과 이메일을 받습니다. 법정대리인의 휴대폰 번호는 동의
            확인 안내에 사용합니다. 동의 내용의 버전, 표시 시각과 문자 발송
            기록을 남깁니다.
          </p>
          <p>
            미결제 신청은 1시간 이내 또는 ‘지금 지우기’를 누르면 삭제합니다.
            결제 건은 원본 사진을 동화 발송 후 7일 안에, 답변을 결제 후 1년
            이내에 지웁니다. 보관 기간이 끝나면 전자 파일과 데이터베이스에서
            삭제합니다. {s.backupPolicy}
          </p>
          <p>
            법령상 별도 보존할 거래 기록은 계약·철회 및 결제·공급 5년, 소비자
            불만·분쟁 3년, 표시·광고 6개월간 분리 보관합니다.
          </p>
          <h2 className="text-heading">처리 위탁과 국외 이전</h2>
          <p>
            Vercel은 웹사이트와 신청 서버를 운영하고, Supabase는 주문·동의
            기록과 암호화한 사진을 저장합니다. Discord에는 보호자 번호나 사진
            없이 접수와 결제 알림을 보냅니다.
          </p>
          {s.processors && <p>{s.processors}</p>}
          <p>
            그로블에서 결제와 환불을 처리합니다. 주문 번호로 결제 결과를
            연결합니다. {s.paymentRoles}
          </p>
          {s.internationalTransfers && <p>{s.internationalTransfers}</p>}
          {s.transfer ? (
            <>
              <p>
                가족 그림 제작은 아래 업체에 위탁하며 법정대리인의 별도 동의를
                받습니다.
              </p>
              <Transfer s={s} />
            </>
          ) : (
            <p>가족사진을 외부 AI 업체로 보내지 않습니다.</p>
          )}
          <h2 className="text-heading">접근 보호와 방문·광고 측정</h2>
          <p>
            사진을 암호화하고 접근 권한과 내려받기 시간을 제한합니다. 신청
            브라우저 확인용 쿠키는 30일, 결제 복귀용 쿠키는 하루 동안
            유지됩니다. 브라우저 설정에서 차단하거나 삭제하면 신청 확인이 어려울
            수 있습니다. 광고 유입 코드와 단계별 일일 합계를 기록합니다. 아이의
            답과 사진을 광고 측정에 사용하지 않습니다.
          </p>
          <p>
            시작 화면을 열면 방문 한 번을 Google Analytics(Google LLC, 미국)에
            알립니다. 페이지 주소와 제목, 브라우저와 기기 정보, 미리 정한 유입
            경로 이름과 쿠키(_ga, _ga_RV7MJF3MGZ, 2년)의 무작위 방문자 번호가
            전달됩니다. 신청, 사진, 결제, 접수 화면에서는 보내지 않고, 아이의
            답과 사진, 연락처, 주문 번호도 보내지 않습니다. 자세한 내용과 끄는
            방법은{" "}
            <Link prefetch={false} className="underline" href="/privacy">
              방문 분석 안내
            </Link>
            에 있습니다.
          </p>
          {pixel && (
            <p>
              선택 동의 시 시작 화면 방문과 결제 완료를 Meta에 알립니다.
              브라우저의 IP 주소와 기기 정보가 전달될 수 있습니다. 동의하지
              않아도 주문할 수 있습니다.
            </p>
          )}
          <h2 className="text-heading">문의와 권리 행사</h2>
          <p>
            본인 또는 법정대리인은 아래 연락처로 열람, 정정, 삭제, 처리정지,
            동의 철회나 이의를 요청할 수 있습니다. 본인과 권한을 확인한 뒤
            처리합니다. 개인정보 문의와 사진 삭제 요청은 {s.privacyOfficer}(
            {s.email})에게 신청한 이메일로 신청일을 적어 보내 주세요.
            개인정보침해 신고는 118, 분쟁조정은 1833-6972로 문의할 수 있습니다.
          </p>
        </>
      ) : (
        <>
          <p>
            맞춤 동화 영상 한 편의 총액은 4,900원입니다. 사진을 사용할 권한이
            있는 법정대리인이 신청해야 합니다. 다른 사람의 사진은 허락을 받고
            올려 주세요.
          </p>
          <p>
            결제 전 신청 내용을 확인하고 뒤로 이동하거나 삭제할 수 있습니다.
            그로블에서 결제한 뒤 결제 확인과 보호자 동의 확인을 거쳐 동화 영상을
            만듭니다. 결제한 뒤 24시간 안에 입력한 이메일로 보내 드립니다.
            이름이나 가족 모습이 다르면 한 번 무료로 고쳐 드립니다.
          </p>
          <p>
            그로블에서 결제와 환불을 처리합니다. 주문 번호로 결제 결과를
            연결합니다. {s.paymentRoles}
          </p>
          <h2 className="text-heading">취소와 환불</h2>
          <p>
            계약 안내를 받은 날부터 7일 안에 취소할 수 있습니다. 영상이 늦게
            제공되면 받은 날부터 7일 안에 취소할 수 있습니다. 결제 후 24시간
            안에 보내 드리지 못하면 전액 환불합니다. 표시·광고나 계약과 다르면
            공급일부터 3개월 이내이면서 그 사실을 안 날 또는 알 수 있었던 날부터
            30일 이내에 취소할 수 있습니다.
          </p>
          <p>
            주문 이메일과 결제일을 적어{" "}
            <a className="underline" href={"mailto:" + s.email}>
              {s.email}
            </a>
            로 취소·수정 또는 거래 기록 사본을 요청할 수 있습니다. 취소 접수 후
            3영업일 안에 결제 수단으로 환불 조치를 합니다. 관계 법령에 따른
            권리를 제한하지 않습니다.
          </p>
        </>
      )}
      <p>변경 사항은 이 페이지에 미리 안내합니다.</p>
      <p className="mt-6">
        환불이나 사진 삭제는 신청한 이메일에서 {s.email}로 신청일과 요청 내용을
        보내 주세요. 사진은 첨부하지 마세요.
      </p>
      <SellerInfo s={s} />
    </main>
  );
}
