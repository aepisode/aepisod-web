# 애피소드 웹

보호자가 질문에 답하고, 첫 글을 무료로 읽고, 모의 결제 후 전체 글과 공유 카드를 여는 로컬 웹이다. [세 상품 검증과 출시 준비](docs/first-products.md)를 참고한다.

운영 첫 화면은 애피소드 준비 안내다. 상품과 모의 결제는 닫혀 있다. [Aside 배포 절차, 측정 설정과 DB 확인](docs/deployment.md)을 참고한다.

[우리 아이 크리스마스·새해 동화](docs/storybook.md)의 공개 설정, 결제 검증과 다른 컴퓨터에서의 제작·전달 절차를 참고한다.

## 내 컴퓨터에서 열기

```sh
npm ci
node scripts/import-editorial.mjs "/path/to/준비물"
npm run dev
```

- [대표 상품](http://127.0.0.1:3000/)과 [상품 목록](http://127.0.0.1:3000/product), [스타일 견본](http://127.0.0.1:3000/styles)을 연다. 비공개 견본·법무 초안·지시문은 처음 한 번만 가져온다. 이미 `.local/editorial`이 있으면 가져오기 명령은 생략한다. 디자인 스킬은 필요할 때 `sh scripts/setup-design-skills.sh`로 설치한다.
- 실제 아이 정보는 입력하지 않는다. 예를 들어 별명은 구름콩, 생일은 임의의 양력 날짜, 이메일은 `sample@example.com`으로 적는다. 태어난 시각은 재능 상품에서만 묻는다. 모르면 낮 12시로 연월을 정하고 시주는 제외한다. 날짜와 시각은 저장하지 않는다.
- 외부 연결과 비밀값은 필요 없다. Next.js 개발 서버가 PGlite의 `.local/db`에 [마이그레이션](supabase/migrations/)과 [임시 데이터](supabase/seed.local.sql)를 적용한다. 같은 폴더를 개발 서버 두 개에서 동시에 열지 않는다. 접속 주소와 포트를 고정하고 `npm run dev`를 사용한다. 이 명령은 개발 서버의 요청 경로 추적을 끈다.
- 결제 후 ‘로컬 메일에서 다시 열기’ 링크를 복사해 다른 브라우저에서 열 수 있다. 링크는 15분 동안 한 번 쓴다. `/find`로 다시 요청하면 원래 결과를 새로 열어 링크를 확인한다. 서버를 끄면 로컬 메일함은 사라진다. 링크와 결과별 접근 권한은 DB에 해시로 남는다.
- 공유에는 캐릭터, 한마디와 별명만 넣는다. 끈 링크는 다시 켜도 열리지 않는다.
- 운영 빌드에서는 임시 상품과 로컬 서버 액션, 메일과 스타일 견본을 닫는다.

## Supabase 연결

일반 개발 명령 `npm run dev`와 개발 브라우저 시험은 접속 정보가 있어도 PGlite를 쓴다. 원격 개발은 `npm run dev:remote`로만 켠다. 원격에는 초기화 SQL이나 임시 상품을 넣지 않는다. 원격 모드에서는 모의 상품을 열지 않는다. 운영에서는 서버의 `AEPISOD_DATABASE_URL`을 사용하며 상품·결제 잠금은 유지한다.

### 최초 준비 (Aside)

1. 서울 프로젝트 `cppnefvbqlfubvjraimt`에서 `0001` 적용 여부를 확인한다. 이미 적용됐다면 `postgres`로 [0002_app_server.sql](supabase/migrations/0002_app_server.sql)만 한 트랜잭션으로 실행한다. 역할을 새로 만들기 때문에 한 번만 실행한다. 다음으로 [0003_checkout.sql](supabase/migrations/0003_checkout.sql)을 적용하고 정리 작업을 등록한다.
2. 프로젝트 Connect에서 **Transaction pooler** 호스트를 복사한다. 아래의 `HOST`를 호스트 이름만으로 바꾼다. 서울의 `aws-숫자-ap-northeast-2.pooler.supabase.com` 형태이며 번호는 프로젝트마다 다를 수 있다. Node.js 22 이상을 사용한다.

   ```sh
   npm run --silent db:prepare -- HOST
   ```

3. 출력된 `alter role app_server login password 'SCRAM-SHA-256…';` 한 줄을 그대로 같은 프로젝트에서 `postgres`로 실행한다. 검증값도 공유하거나 기록하지 않는다. 원래 비밀번호는 Git에서 무시하는 `.env.local`(600)의 접속 주소에만 들어간다. 기존 접속 정보가 있으면 준비 명령이 중단된다.
4. `npm run db:verify`로 확인한다. 전용 계정의 속성과 다른 스키마 접근, public 전체의 RLS·정책·외부 권한을 검사한다. 무작위 키로 시험 이벤트 하나를 쓰고 읽은 뒤 취소하고, 다음 트랜잭션에서 사라졌는지 확인한다. 실패하면 표시된 단계와 오류 코드를 확인한다. 확인할 수 없는 코드는 `UNKNOWN`으로 표시한다. 일반 개발에 이 명령은 필요 없다.

[Supabase 트랜잭션 풀러](https://supabase.com/docs/guides/database/connecting-to-postgres#transaction-mode-limitations)의 6543 포트로 TLS 인증서를 확인하며 접속한다. [node-postgres 설정](https://supabase.com/kb/troubleshooting/disabling-prepared-statements-qL8lEL)에 따라 쿼리에 이름을 붙이지 않는다. 세션별 설정과 쿼리 파이프라이닝을 사용하지 않는다. 앱과 원격 확인 명령은 [Supabase Root 2021 CA](src/server/supabase-prod-ca-2021.crt)로 인증서 체인과 풀러 호스트 이름을 확인한다. 이 인증서는 2031년 4월 26일에 만료된다. 교체할 때는 대시보드에서 새 인증서를 받아 지문을 대조하고 `tests/db-security.test.ts`의 지문도 갱신한다. 인증서 검증을 끄지 않는다.

## 상품 추가

1. `src/products/why/`를 참고해 질문, 버전, 조합 규칙과 공개 원고를 채운다. 유료 견본과 지시문은 비공개로 둔다.
2. `src/products/registry.ts`와 `src/products/browser.ts`에 등록한다. 첫 번째 판매 가능 상품이 대표가 된다. 주소를 바꾸면 이전 slug를 aliases에 남긴다.
3. `supabase/seed.local.sql`의 상품과 판매 조건을 갱신하고 개발 서버를 다시 켠다. 가격과 할인 종료 시각은 `src/integrations/pricing.ts`에서 정한다.

자세한 기준은 [구조](docs/architecture.md), [디자인](DESIGN.md), [스킬 출처와 설치](docs/design-skills.md)를 참고한다.

## 검증

개발 서버와 같은 작업 폴더를 동시에 쓰지 않도록 별도 복사본에서 실행하거나 개발 서버를 종료한다. 브라우저 시험은 로컬 Chrome과 별도의 로컬 시험 DB를 사용한다. 빌드 전후에 공개 환경 변수와 브라우저로 전달되는 파일의 비밀값을 검사한다. 화면 캡처는 Git에서 제외한 `.local/screenshots/`에 저장한다.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm run test:production
```
