# 우리 아이 크리스마스·새해 동화

## 로컬에서 열기

두 시즌은 기본적으로 닫혀 있다. 아래 명령은 로컬 개발 서버에서 두 시즌의 모의 신청을 연다. 실제 아이 정보나 가족사진은 쓰지 않는다. 사진은 `public/storybook/newyear/dad.webp` 같은 예시 그림으로 시험할 수 있다.

```sh
mkdir -p .local
test -f .local/story-admin || node -e 'require("node:fs").writeFileSync(".local/story-admin",require("node:crypto").randomBytes(32).toString("hex"),{mode:0o600,flag:"wx"})'
STORYBOOK_ADMIN_TOKEN="$(cat .local/story-admin)" AEPISOD_STORYBOOK_DEMO=1 AEPISOD_STORYBOOK_SEASONS=christmas,newyear npm run dev -- -p 3875
```

- [기본 주소](http://127.0.0.1:3875/product/storybook)는 열려 있는 시즌 중 [크리스마스](http://127.0.0.1:3875/product/storybook/christmas)를 먼저 보여 준다. 한국 시각 2026년 12월 25일 20시부터 기본 주소와 크리스마스 주소는 [새해](http://127.0.0.1:3875/product/storybook/newyear)로 연결된다. 결제창 진입은 마감 시각에 닫힌다. 늦게 도착한 알림은 그로블 결제 시각을 기준으로 판정한다.
- 한 시즌만 시험할 때는 `AEPISOD_STORYBOOK_SEASONS`에 해당 시즌 이름만 적는다. 목록을 생략하면 둘 다 닫힌다. 두 시즌의 시작은 한국 시각 2026년 12월 24일 0시로 두었고 새해 마감 시각은 미정이다.
- [시즌 설정](../src/products/storybook/product.ts)과 [그림](../public/storybook/)을 공유 화면에서 읽는다. 주문의 `landing`은 시즌, `answers.story`는 0부터 시작하는 해당 시즌 이야기 순번이다. 0~2는 원고 1~3편, 3은 직접 적은 `answers.idea`를 가리킨다. 직접 정한 이야기는 100자까지이며 화면과 서버에서 단어 목록으로 검사한다. 제작 단계의 추가 검사는 별도로 필요하다.

## 운영 공개 전 확인

[기본 주소](https://aepisod.com/product/storybook) · [크리스마스](https://aepisod.com/product/storybook/christmas) · [새해](https://aepisod.com/product/storybook/newyear) · [접수 관리](https://aepisod.com/admin/storybook)

- 운영은 `STORYBOOK_OPEN=0`, `STORYBOOK_AI_TRANSFER=0`으로 배포한다. 준비 중에는 신청과 관리자 로그인이 닫힌다. 검색은 `AEPISOD_SEARCH_OPEN=1`을 유지한다. 사주 상품의 공개 설정과는 독립적이다.
- Vercel Production에 `AEPISOD_DATABASE_URL`, `STORYBOOK_PHOTO_KEY`, `STORYBOOK_ADMIN_TOKEN`, `AEPISOD_STORYBOOK_SEASONS`, `GROBLE_STORYBOOK_URL`, `GROBLE_STORYBOOK_PRICE_KRW`를 사용한다. 사진 키를 바꾸면 기존 사진을 읽을 수 없다. 비밀값을 코드, 로그, 브라우저 번들, 이 문서에 넣지 않는다.
- [그로블 웹훅](https://www.groble.im/help/guides/webhook)에 `https://aepisod.com/api/webhooks/groble`을 등록한다. 결제 완료·취소 요청·환불 알림을 선택한다. 결제 뒤 돌아올 주소는 `https://aepisod.com/return/storybook`이다. Vercel에 `GROBLE_WEBHOOK_SECRET`과 `DISCORD_PAYMENT_WEBHOOK_URL`을 설정한다.
- [판매 설정](../src/integrations/storybook-config.ts)의 `STORYBOOK_BUSINESS`는 선택 JSON이다. AI 전송이 꺼져 있으면 설정이 없어도 지정된 연락처와 Vercel·Supabase·그로블·Discord의 실제 역할을 표시한다. 시행일 `effectiveDate`, 결제 역할 `paymentRoles`, 위탁 `processors`, 다른 국외 이전 `internationalTransfers`, 백업 정책 `backupPolicy`는 필요할 때 채운다.
- 외부 AI 전송은 기본 차단한다. 별도 승인 후에만 `STORYBOOK_AI_TRANSFER`를 검토한다. 업체 `aiCompany`, 연락처 `aiContact`, 국가 `aiCountries`, 보관 일수 `aiRetentionDays`(0), 실제 무보관 승인 `aiZeroRetentionApproved`, 학습·보관 금지 `noTrainingOrRetention`, 검토 완료 `reviewed`가 모두 필요하다. 마지막 세 값은 명시적으로 true여야 한다. [미성년자 관련 지침](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)을 확인한다. 이번 버전에는 실제 외부 AI 호출 코드가 없다.
- 문의 이메일 `email`과 개인정보 담당 `privacyOfficer`에는 지정한 기본값이 있다. 공백은 거부한다. 환불과 사진 삭제는 신청한 이메일에서 신청일과 요청 내용을 적어 문의처에 보내도록 안내한다. 사업자 표시 항목 `business`, `representative`, `businessNumber`, `address`, `complaintsAddress`, `telephone`, `mailOrderRegistration`, `businessInfoUrl`은 빈 줄을 숨긴다. 판매 주체와 법정 표시 의무는 별도로 확인한다.
- 설정 검토 후 승인된 시점에만 `STORYBOOK_OPEN=1`로 재배포한다. 미리보기 전용 `STORYBOOK_PREVIEW_UNTIL`은 운영 도메인에 설정하지 않는다. 비공개 리허설은 만료 시각까지 Vercel 배포 전용 호스트에서만 작동한다. 시험 그림만 사용한다. 결제창 이동, 실제 알림, 판매 집계는 막는다.
- `STORYBOOK_AUTOMATIC`은 제작 시간 안내만 바꾼다. 기본 안내는 결제한 뒤 24시간 안에 이메일로 전달한다는 내용이다. `STORYBOOK_META_PIXEL_ID`가 있고 방문자가 별도로 동의한 경우에만 시작 화면과 결제 완료를 전송한다. 신청 내용과 현재 URL은 보내지 않는다.

## 주문과 결제

1. 사진 1~5장을 기기에서 장당 700,000바이트 이하로 줄인다. 서버가 원본 파일명과 위치 정보 등을 제거하고 재인코딩한다. 약관, 법정대리인 수집·이용, 가족 허락이 필수다. AI 전송이 꺼져 있으면 해외 AI 동의를 묻지 않고 `answers.overseas=false`로 기록한다. 이전을 켜면 별도 체크와 업체·보관 기간 안내가 필수다. 이전에 받은 주문은 새 동의를 받기 전에는 보낼 수 없다.
2. 신청과 사진, 결제 대기 주문을 한 트랜잭션으로 저장한다. 50%는 필요한 정보를 다 받았다는 뜻이다. 결제 전에는 이야기, 표지, 첫 장을 만들지 않는다. 전화번호 없는 디스코드 안내를 받은 운영자가 처음 10건의 보호자 문자를 직접 보낸다. 관리 화면에서 번호와 문장을 확인하고 실제로 보낸 뒤에만 ‘보냄’을 누른다. 인증번호나 답장은 없다. 문자가 대기 중이어도 결제할 수 있다.
3. 결제창 이동 때 자리를 확보한다. 두 시즌 합계 10건이다. 그로블에 `ref=orders.id`만 보낸다. 서버는 원문 서명, 5분 시각 범위, `sellerReference`, 상품 ID, 4,900원, KRW, 결제 시각과 자료 상태를 확인한다. 중복 알림은 한 번만 처리한다. 판매 상품은 `GROBLE_STORYBOOK_URL`로 정한다. 기본은 결제창 `https://www.groble.im/payment/BVfkKG`이고, 이전 상품으로 되돌릴 때만 `https://groble.im/payment/pcum39`를 쓴다. 어느 쪽이든 두 상품의 알림을 모두 처리한다. DB 판매 설정의 상품 ID는 바꾸지 않는다. 결제창을 연 신청에는 결제 버튼 대신 확인 화면을 보여 주고, 그로블에서 돌아온 신청은 다시 결제할 수 없다. 접수하지 못한 결제는 디스코드로 알린다. `pcum39`는 판매페이지라 그로블이 `ref`를 버린다. `sellerReference`가 없으면 그로블이 인증한 구매자 번호와 보호자 번호가 같고 결제창을 연 신청이 하나일 때만 연결한다. 번호는 비교만 하고 저장하지 않는다. 연결하지 못한 결제는 `payment_events`에 `unlinked`로 남기고 디스코드로 알린다. 복귀 화면은 같은 브라우저의 소유권과 DB 상태를 확인한다. URL만으로 결제 완료 처리하지 않는다.
4. 검증한 결제 이벤트는 `payment_events`에 기록한다. DB 커밋 후 디스코드 발송을 시도한다. 알림 실패로 결제를 취소하지 않으므로 주문 상태를 기준으로 작업한다. 취소 요청은 검토할 알림이고, 환불 완료 시 `refunded_krw`에 누적해 전액이면 `status='refunded'`로 바꾼다. 마감·만료 뒤 실제 결제가 생겼거나 알림이 실패한 경우 그로블 내역과 대조하고 환불 필요 여부를 확인한다.
5. 첫 유입의 `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`만 저장한다. 영문자로 시작하는 영문·숫자·밑줄·하이픈 64자 이내 코드만 허용한다. 빈 유입은 ‘직접 방문’이다. `funnel`은 한국 날짜·시즌·유입별로 첫 화면 방문(DB 단계 이름은 `free`, 같은 탭은 한 번, 기록 응답 전에 새로고침하면 두 번 셀 수 있음), 시작, 업로드, 50%, 결제 클릭과 결제 완료 횟수를 센다.

## 다른 컴퓨터에서 제작하고 전달하기

자동화 전용 API의 기준 주소는 `https://aepisod.com/api/storybook/orders`다. 권한 있는 운영자가 Vercel 프로젝트 설정의 Environment Variables에서 Production의 `STORYBOOK_WORKER_TOKEN`을 확인해 별도 컴퓨터의 비밀 저장소에 같은 이름으로 설정한다. 운영자 웹 화면은 별도의 `STORYBOOK_ADMIN_TOKEN`을 쓴다. 모든 요청에 `Authorization: Bearer <STORYBOOK_WORKER_TOKEN의 실제 값>` 헤더를 붙인다. 토큰은 URL·브라우저·로그·소스에 넣지 않는다. 운영 DB 접속 정보나 관리자 키, 사진 복호화 키를 복사할 필요가 없다.

1. **목록** — `GET /api/storybook/orders`는 `{"orders":[]}` 형태로 반환한다. 한 항목에 `id`, `paidAt`, `email`, `season`, `story`, `idea`, `name`, `age`, `family`, `memory`, `photos`, `externalAiAllowed`가 있다. 전화번호와 광고 값은 제외한다. 이번 버전에서 `externalAiAllowed`는 항상 false다. 사진이나 아이 정보를 외부 AI로 보내지 않는다. 자동화가 자체적으로 외부에 보내는 동작은 웹 서버에서 통제할 수 없다.
2. **사진** — 각 `photos[]`에는 `description`과 `url`이 있다. 상대 경로 `/api/storybook/orders/{id}/photos/{photoId}`를 같은 도메인에서 인증 헤더를 붙여 GET한다. 응답은 JPEG다. 목록·사진·완료 모두 결제, 상품·금액, 필수 동의, 보호자 문자 발송, 만료, 취소 요청과 환불 여부를 다시 확인한다. 운영에서 시험 주문은 제외한다. 토큰 오류는 401, 접근할 수 없는 주문·사진은 404다. 서버가 5xx를 반환하면 완료로 간주하지 않는다.
3. **제작과 전달** — 주문 번호를 기준으로 한 작업자만 처리한다. 목록 조회는 작업을 선점하지 않는다. 전달 직전에 다시 확인하고 이미 전송한 주문 번호는 중복 발송하지 않는다. 실제 이메일 전달에 성공한 뒤에만 `POST /api/storybook/orders/{id}/complete`에 같은 인증 헤더와 `Content-Type: application/json`, 본문 `{"delivered":true}`를 보낸다. 이 주소는 메일을 보내지 않는다. 제작만 끝난 단계에서 호출하지 않는다.
4. **완료 확인** — 성공은 204다. `orders.mail_status='sent'`와 `orders.delivered_at`을 기록하고 사진 만료 시각을 지정한다. 완료 주문은 자동화 목록에서 빠지고 사진 다운로드도 닫힌다. 주문이 유효한 동안 같은 완료 요청을 재시도해도 발송 시각은 변하지 않는다. 오류 시 메일을 다시 보내지 말고 완료 기록만 재시도한다. 내려받은 파일·임시 파일은 작업 컴퓨터에서 사용 직후 지운다.

아래는 API가 조회하는 서버 내부 항목이다. 실제 발송 여부를 확인하고 관리 화면에서 ‘보냄’을 눌러야 자동화에 나타난다. 이 토큰에는 보호자 문자 발송을 표시할 권한이 없다.

| 테이블 | 확인할 칸과 용도 |
| --- | --- |
| `orders` | `id`가 주문 번호이자 중복 처리 방지 기준이다. `creation_id`로 신청과 연결한다. `product_id='storybook'`, `status='paid'`, `paid_at` 있음, `delivered_at` 없음이 대상이다. `landing`은 시즌, `email`은 수신 주소다. `groble_payment_id`, `amount_krw`, `refunded_krw`, `refund_due`로 결제를 대조한다. 환불·취소 검토 건은 보류한다. |
| `creations` | `id=orders.creation_id`, `sample=false`, `product_version='v3'`, `purged_at` 없음, `delete_after` 이전을 확인한다. `answers` 안의 `season`, `story`, `idea`, `name`, `age`, `family`, `memory`, `photoCount`가 제작 자료다. `phone`은 문자 전용이다. |
| `creations`의 동의 | `consent_version`, `consented_at`, `answers.terms`, `guardian`, `collection`, `familyPermission`, `overseas`, `recipient`를 확인한다. 뒤 다섯 항목도 `answers` 안에 있다. `recipient`는 동의한 회사·국가·연락처·보관 일수·시행일을 담은 JSON 문자열이다. 문자 발송은 `verified_at`, `verification`, `consent_sms`의 마지막 결과 `sent`로 확인한다. |
| `files` | `creation_id=creations.id`로 연결한다. `description`은 사진 속 인물 설명, `path`는 무작위 내부 식별자, `mime`은 image/jpeg, `delete_after`는 만료 시각이다. `consent_version`이 신청과 일치해야 한다. |
| `storybook_photos` | `path=files.path`에 해당하는 `ciphertext`는 AES-256-GCM 암호문이다. 공개 URL이 없으며 공개 키로 읽거나 쓸 수 없다. |

## 보관과 배포

- 관리자 로그인은 30분간 유효하다. 관리 화면의 사진 링크는 발급한 세션에서만 60초간 유효하다. 자동화용 주소는 매번 토큰과 주문을 다시 검사한다.
- 미결제 사진과 답은 저장 후 58분에 만료한다. 결제 뒤에는 전달 기록 시각부터 7일에서 2분을 뺀 시각에 사진이 만료되고, 답은 결제 후 1년에 만료된다. 전달 기록이 없으면 발송 후 7일 기한도 시작하지 않으므로 미전달 주문을 매일 확인한다. 환불이나 삭제 요청 시 보관 자료를 별도로 확인한다.
- Supabase의 `storybook-expiry-v3`가 매분 `public.clean_storybook()`을 실행한다. `files`가 지워지면 암호문도 연쇄 삭제된다. Cron 실행 이력을 감시한다. 로컬은 PGlite와 `.local/photos/`를 쓴다. `AEPISOD_MOCK_SMS=auto` 또는 `fail`로 문자 업체를 모의 시험할 수 있다.
- 기존 운영 DB는 0002까지 적용돼 있었다. 이번 운영 변경은 `supabase/releases/storybook-from-0002.sql`, `supabase/migrations/0006_storybook_storage.sql`, `supabase/releases/storybook-cron.sql` 순서로 한 트랜잭션에서 적용했다. 기존 0003~0005의 일부만 포함하므로 전체 마이그레이션을 다시 실행하지 않는다. 다음 변경 전 운영 스키마와 대조한다.
- `main`에 머지하면 Vercel이 운영에 자동 배포한다. `vercel deploy --prod`로 직접 올리지 않는다. 직접 올린 코드는 다음 머지 때 사라진다. 머지 전에 PR에서 시험과 빌드를 확인한다. 배포 뒤 사이트맵의 같은 41개 경로가 200인지, 색인이 허용되는지 확인한다. 오류가 생기면 `vercel promote <정상 배포 URL> --scope simforme --yes`로 복구하고, `main`에서도 문제 커밋을 되돌린다. 환경변수를 바꾸면 다시 배포해야 반영된다. DB를 되돌리거나 주문을 삭제하지 않는다.
- `npm run test:e2e`는 로컬 모의 주문과 자동화 API를 시험한다. `TEST_STORY_AI=1`을 추가하면 가상 업체로 별도 동의 흐름을 시험한다. 두 경우 모두 외부 AI를 호출하지 않는다. 375px 화면은 `.local/screenshots/storybook/` 아래에 남는다.
