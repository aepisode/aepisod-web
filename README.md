# 애피소드 웹

보호자가 질문에 답하고, 첫 글을 무료로 읽고, 모의 결제 후 전체 글과 공유 카드를 여는 로컬 웹이다. 상품 문구와 가격은 모두 임시다.

## 내 컴퓨터에서 열기

```sh
npm ci
sh scripts/setup-design-skills.sh
npm run dev
```

- [대표 상품](http://127.0.0.1:3000/)과 [상품 목록](http://127.0.0.1:3000/product), [스타일 견본](http://127.0.0.1:3000/styles)을 연다. 스킬이 이미 설치되어 있으면 설치 명령은 건너뛰어도 된다.
- 실제 아이 정보는 입력하지 않는다. 예를 들어 별명은 구름콩, 생일은 임의의 양력 날짜, 이메일은 `sample@example.com`으로 적는다. 시간을 모르면 낮 12시를 사용한다. 여덟 글자는 브라우저에서 계산하며 임시 글은 운세를 해석하지 않는다.
- 외부 연결과 비밀값은 필요 없다. Next.js 개발 서버가 PGlite의 `.local/db`에 [기존 스키마](supabase/migrations/0001_init.sql)와 [임시 데이터](supabase/seed.local.sql)를 적용한다. 같은 폴더를 개발 서버 두 개에서 동시에 열지 않는다. 접속 주소와 포트를 고정하고 `npm run dev`를 사용한다. 이 명령은 개발 서버의 요청 경로 추적을 끈다.
- 결제 후 ‘로컬 메일에서 다시 열기’ 링크를 복사해 다른 브라우저에서 열 수 있다. 링크는 15분 동안 한 번 쓴다. `/find`로 다시 요청하면 원래 결과를 새로 열어 링크를 확인한다. 모의 메일과 복구 권한은 서버를 끄면 사라진다. 원래 브라우저의 주인 쿠키와 DB는 남는다.
- 공유에는 공개용 한 문장만 넣는다. 끈 링크는 다시 켜도 열리지 않는다.
- 운영 빌드에서는 임시 상품과 로컬 처리 API, 메일과 스타일 견본을 닫는다.

## 상품 추가

1. `src/products/little-mountain/`을 복사해 질문, 단계, 버전, 임시 글 생성기, 공개 카드, 판매 문구와 예시를 채운다. 공개 카드는 답을 참조하지 않는 고정 문구다.
2. `src/products/registry.ts`의 배열에 추가한다. 첫 번째 판매 가능 상품이 대표가 된다. 주소를 바꾸면 이전 slug를 aliases에 남긴다.
3. `supabase/seed.local.sql`에 products와 offers를 한 줄씩 추가하고 개발 서버를 다시 켠다. 가격 변경은 새 offer를 만든다. 기존 결과는 저장된 글을 사용하며 판매를 멈춰도 열 수 있다.

자세한 기준은 [구조](docs/architecture.md), [디자인](DESIGN.md), [스킬 출처와 설치](docs/design-skills.md)를 참고한다.

## 검증

개발 서버를 종료한 뒤 아래 명령을 실행한다. 브라우저 시험은 로컬 Chrome과 별도의 메모리 DB를 사용한다. 화면 캡처는 [검증 폴더](docs/verification/)에 저장한다.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm run test:production
```
