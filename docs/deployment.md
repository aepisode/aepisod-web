# 애피소드 준비 화면 배포와 측정

## Aside가 배포 전에 할 일

1. **계정과 요금제**. 애피소드 전용 계정과 프로젝트를 확인한다. 회사 계정이나 연결 대상이 불분명한 CLI는 쓰지 않는다. [Vercel Hobby는 개인·비상업 용도](https://vercel.com/pricing)다. 공개 목적이 이 조건에 맞는지 먼저 확인한다. [Hobby 단일 리전 설정](https://vercel.com/docs/functions/configuring-functions/region)에 따라 `vercel.json`에 [서울 icn1](https://vercel.com/docs/regions)만 지정했다.
2. **GA4**. `G-RV7MJF3MGZ`의 관리 → 데이터 스트림 → 웹 스트림에서 향상된 측정을 끈다. 특히 방문 기록 변경에 따른 조회, 양식 상호작용, 사이트 검색이 꺼져 있는지 확인한다. [자동 측정](https://support.google.com/analytics/answer/9216061?hl=ko)은 현재·이전 주소와 양식 이름·전송 주소 등을 수집한다. [코드의 send_page_view 설정만으로는 방문 기록 이벤트를 끌 수 없다](https://developers.google.com/analytics/devguides/collection/ga4/views). [Google 태그 설정](https://support.google.com/analytics/answer/12131703?hl=ko)에서 사용자 제공 데이터 기능과 자동 감지를 끄고 데이터 수집에서 Google 신호와 광고 개인 최적화를 끈다. 이메일 가리기는 유지한다. 별도 태그를 중복 삽입하지 않는다.
3. **Clarity**. 프로젝트 `zxkrlb9syu`의 [Settings → Setup](https://learn.microsoft.com/en-us/clarity/consent-mode)에서 기본 쿠키 설정을 **OFF**로 바꿔 모든 지역에서 동의 신호를 기다리게 한다. [Settings → Masking](https://learn.microsoft.com/en-us/clarity/clarity-masking)을 Strict로 정하고 마스킹 예외를 두지 않는다. 적용에 최대 한 시간이 걸릴 수 있다. 2026-12-24에 받은 공개 태그로 로컬에서 시험했을 때 동의 거부 명령을 대기열에 넣어도 초기화 때 `_clck`를 쓴 뒤 지웠다. 설정 반영 후 새 브라우저에서 저장이 일어나지 않는지 확인한다.
4. **고지 확인**. [Google 애널리틱스 약관 7조](https://marketingplatform.google.com/about/analytics/terms/kr/)는 개인정보처리방침 게시, 쿠키 등 사용 기술과 Google의 수집·처리 공개, 법에서 요구하는 경우 정보 제공과 동의 확보 노력을 명시한다. [Microsoft](https://learn.microsoft.com/en-us/clarity/consent-management)는 EEA·영국·스위스에서 기본 동의 모드를 적용한다. [Google](https://developers.google.com/tag-platform/security/concepts/consent-mode)과 [Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2)는 쿠키 저장을 거부해도 제한적인 방문 데이터를 보낼 수 있다. 전체를 덮는 동의 배너는 두지 않는다. 사이트 처리방침 [`/privacy`](../src/app/(private)/privacy/page.tsx)에 GA4와 Clarity의 고지와 「방문 분석 끄기」를 두고 첫 화면, 검색 페이지 아래, 동화 시작 화면 아래에서 링크한다. 대상 지역별 동의 필요성은 담당자가 확인한다. 이 문서는 법적 판단을 하지 않는다.

## 환경과 배포

Production 서버 전용 값으로 다음을 등록한다. `NEXT_PUBLIC_`을 붙이지 않는다.

| 이름 | 용도 |
|---|---|
| `AEPISOD_DATABASE_URL` | 기존 app_server의 서울 트랜잭션 풀러 접속 주소. DB 확인과 향후 상품용이다. 준비 화면은 조회하지 않는다. |
| `AEPISOD_HEALTH_TOKEN` | 연결을 확인할 배포에만 등록한다. 생성 후 1시간이 지나면 이전 배포를 포함해 자동으로 닫힌다. |

[Vercel 시스템 환경변수](https://vercel.com/docs/environment-variables/system-environment-variables) 접근을 켜서 Vercel이 `VERCEL_ENV`를 제공하게 한다. 직접 production으로 고정하면 안 된다. `AEPISOD_E2E`, `AEPISOD_DB`는 설정하지 않는다. 측정 ID는 코드에 있다.

배포 직전에 토큰을 만든다. 터미널에 출력하지 말고 전용 프로젝트의 Production 비밀값 칸에 넣는다. 예시는 macOS에서 같은 셸을 계속 사용한다.

```sh
AEPISOD_HEALTH_TOKEN="$(date +%s).$(openssl rand -hex 32)"
printf '%s' "$AEPISOD_HEALTH_TOKEN" | pbcopy
```

입력 후 클립보드를 비운다. 환경변수는 다음 배포부터 적용된다.

`main`에 머지하면 Vercel 프로젝트 `simforme/aepisod-web`이 운영에 자동 배포한다. 다른 브랜치를 올리면 미리보기가 만들어진다. 운영 비밀값은 미리보기에 전달되지 않는다. 복구 방법은 [동화 배포 규칙](storybook.md#보관과-배포)을 따른다.

## 배포 뒤 확인

- `https://aepisod.com/`은 200, 해 그림과 애피소드 준비 안내, noindex가 보여야 한다. `/?utm_source=naver&utm_medium=cpc&utm_campaign=launch&discard=probe`로 들어가도 측정 전에 주소가 깨끗해진다. 새 방문에서 GA4 조회 한 건과 Clarity 방문을 확인한다. GA4 요청은 `gcs=G101`(분석 저장 허용, 광고 저장 거부)이고 `_ga`, `_ga_RV7MJF3MGZ` 쿠키가 생긴다. Clarity는 저장 거부 모드라 쿠키가 없고 세션 연결과 다시 보기에 제약이 있다. `/privacy`에서 끈 브라우저는 요청과 분석 쿠키가 없어야 한다.
- `/product`, `/product/why`, `/product/why/shy`, `/product/talent/start`, `/return/together`, `/find`, `/result/example`, `/share/example`, `/styles`는 404다. 로컬·미리보기와 이 경로들에서 측정 요청이 없어야 한다. 실제 아이나 고객 정보는 시험에 쓰지 않는다.
- 아래 요청은 URL이나 프로세스 인자에 토큰을 넣지 않는다. 리디렉션을 따라가지 않는다. 응답 본문은 없다. 204는 DB에서 읽기 성공, 503은 연결 또는 설정 실패, 404는 토큰 없음·불일치·만료다. 확인 뒤 프로젝트의 임시 변수를 삭제한다. 주기적으로 호출하지 않는다.

```sh
printf 'Authorization: Bearer %s\n' "$AEPISOD_HEALTH_TOKEN" |
  curl -sS -X POST -H @- -o /dev/null -w '%{http_code}\n' https://aepisod.com/api/health/db
unset AEPISOD_HEALTH_TOKEN
```

## 구현과 재검증

- [공개 스위치](../src/server/release.ts)의 `productionSalesReady`는 false다. 실제 결제·메일·복구 권한·생성 처리와 상품 검수가 끝난 뒤 이 값 하나로 공개한다. 모의 결제는 상품을 열어도 운영 가격을 주지 않으며 주문 로직과 결제 어댑터에서도 각각 거절한다. Next의 출처 대조를 그대로 두고 누락된 Origin과 다른 호스트·프로토콜을 추가로 거절한다.
- [허용 목록](../src/app/measurement-paths.ts)과 실제로 렌더된 공개 화면 두 조건을 모두 확인한다. 비공개 화면은 별도 루트 레이아웃을 거친다. 측정 중 주소를 바꾸면 문서를 새로 열어 이전 스크립트가 새 화면을 읽지 못하게 한다. 유입 주소나 이전 페이지가 있으면 측정 전에 새 문서를 여는 비용이 든다.
- 검색 페이지 41개는 [MeasureReading](../src/app/measure-visit.tsx)으로 정식 주소에서만 측정한다. 이름을 적는 칸이 있는 인쇄 상세 페이지는 GA4만, 나머지는 GA4와 Clarity를 쓴다. 이전 페이지 주소 대신 등록한 서비스 이름만 보낸다.
- 동화 두 시즌은 [MeasureStart](../src/app/measure-visit.tsx)로 시작 화면에서만 GA4 page_view 한 번을 보낸다. Clarity는 넣지 않는다. 주소의 유입 코드는 서버가 이미 받았으므로 태그를 부르기 전에 주소를 깨끗하게 하고, 허용 코드만 캠페인 필드로 보낸다. 신청을 시작하면 Google의 공식 끄기 값 `ga-disable-G-RV7MJF3MGZ`를 켜서 그 문서가 닫힐 때까지 아무것도 보내지 않는다. 시작 화면의 방문을 아직 보내지 못했으면 그 한 번을 보낸 직후에 끈다. 사진, 결제, 접수 화면과 새로고침한 문서에서는 태그를 불러오지 않는다.
- 「방문 분석 끄기」는 이 브라우저의 `localStorage`(`ae-visit-off`)에만 남는다. 켜져 있으면 세 측정 함수가 GA4와 Clarity를 불러오지 않는다. 끌 때 `_ga`, `_ga_*`, `_gid`, `_gat*`, `_clck`, `_clsk` 쿠키를 지우고, 열려 있는 다른 탭의 GA4도 바로 멈춘다. Clarity는 공식 중지 명령이 없어 다음 화면부터 실행하지 않는다.
- [허용 코드](../src/app/measure-visit.tsx)는 `utm_source`의 google, naver, kakao, instagram, facebook, meta와 `utm_medium`의 cpc, social, paid_social, email, referral, paid, `utm_campaign`의 launch, prelaunch, xmas_storybook_2612다. 중복 키와 자유 입력은 버린다. 새 광고는 개인정보가 없는 고정 코드를 목록에 등록한다. 승인한 값만 임시 해시로 넘겼다가 지우고 GA4 캠페인 필드와 Clarity 태그로 전달한다. 이 단계에서는 주문별 유입 추적을 보장하지 않는다.
- [검증 순서](../README.md#검증) 중 `npm run test:production`은 정식 주소와 미리보기를 로컬 서버로 연결한다. 외부 요청은 가로채고 기본 시험은 이동 후에도 주소와 입력을 읽는 대체 스크립트를 사용한다. 공식 스크립트 시험은 미리 별도 폴더에 받은 Google 태그(`google.js`), Clarity 프로젝트 태그(`clarity-tag.js`), 그 태그가 지정한 버전의 본체(`clarity.js`)를 사용한다. `AEPISOD_TAG_FIXTURES=/절대/폴더 npm run test:production`으로 실행한다. 동화 시작 화면은 개발 서버 시험(`npm run test:e2e`)에서 같은 방식으로 정식 주소를 가로채 확인한다. 이 시험에서만 `AEPISOD_E2E=1`이 시작 화면 주소를 넘기고 개발 서버가 `aepisod.com` 출처의 갱신 소켓을 받는다. 다른 시험 서버와 포트가 겹치면 `E2E_PORT_OFFSET=700`처럼 모든 시험 포트를 옮긴다. 원본 스크립트는 커밋하지 않는다. 전송 주소와 헤더, 압축 해제한 본문, 인코딩을 풀어 본 내용과 브라우저 쿠키를 확인한다.

## 방문이 GA4 보고서에 잡히지 않던 원인 (2026-12-26)

- 코드가 `consent default`에서 `analytics_storage`를 `denied`로 두고 바꾸지 않아 모든 요청이 `gcs=G100`, 쿠키 없는 핑이었다. [Google](https://support.google.com/analytics/answer/9976101)은 이때 쿠키 없는 핑을 모델링에 쓴다고 하고, [행동 모델링](https://support.google.com/analytics/answer/11161109)은 거부 이벤트 하루 1,000건 이상 7일 등 기준을 넘어야 보고서에 반영된다. 기준에 못 미치면 거부한 방문은 보고되지 않는다.
- 이제 분석 저장만 허용하고 `ad_storage`, `ad_user_data`, `ad_personalization`은 거부로 둔다. 구글 신호와 광고 개인 최적화 끄기는 코드와 관리 화면 양쪽에 유지한다.
- 코드에서 다른 원인은 찾지 못했다. 관리 화면의 내부 트래픽 필터와 데이터 스트림 주소는 코드로 확인할 수 없어 Aside가 실시간 보고서로 확인한다.

처리방침의 근거(2026-12-26 조회)
- GA4 쿠키 `_ga`, `_ga_<컨테이너 ID>` 각 2년: https://support.google.com/analytics/answer/11397207
- 제공사 Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043, USA: https://marketingplatform.google.com/about/analytics/terms/us/
- 처리 국가(Google 또는 하위 처리자가 시설을 둔 국가): https://business.safety.google/adsprocessorterms/
- IP는 기본 서비스와 대략의 위치에 쓰고 사용자 식별자와 묶지 않으며 사용 후 버림: https://support.google.com/analytics/answer/16871531
- 측정 끄기 값 `ga-disable-<측정 ID>`: https://developers.google.com/tag-platform/security/guides/privacy (문서는 gtag 호출 전에 두라고 한다. 시작 화면 뒤에 켜도 멈추는지는 실제 gtag.js로 시험한다)
- 구글 데이터 사용 안내: https://policies.google.com/technologies/partner-sites
- Clarity 동의 거부 시 1·3자 쿠키 없음, 화면마다 새 ID: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2
- Clarity 보관 30일, 즐겨찾기·임의 표본 기록과 히트맵 최대 9개월, Azure 저장, IP 기반 위치: https://learn.microsoft.com/en-us/clarity/faq
- Clarity 수집 항목과 가리기: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data , https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking
- Microsoft Corporation, One Microsoft Way, Redmond, Washington 98052, USA: https://www.microsoft.com/en-us/privacy/privacystatement
- GA4 보관 기간(이벤트 2개월, 사용자 14개월, 새 활동 시 다시 셈)은 관리 화면 설정값이다. 바꾸면 처리방침도 고친다.
