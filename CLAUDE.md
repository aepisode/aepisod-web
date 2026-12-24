# aepisod-web

4~7세 아이를 둔 보호자에게 「우리 아이」 상품을 파는 웹. 휴대폰 화면이 먼저다.
구조와 주소, DB는 [docs/architecture.md](docs/architecture.md)를 따른다. 화면을 만들기 전에 [docs/design-references.md](docs/design-references.md)를 읽는다.

## 디자인 스킬을 쓰는 순서
한 번에 하나만 쓴다. 서로 다르게 말하면 위에 있는 것이 이긴다.

0. 이 파일과 [DESIGN.md](DESIGN.md). 색, 글자, 간격은 DESIGN.md의 값만 쓴다
1. 새 화면의 방향과 전체 정리: `unslop`. 한국어 화면이므로 `references/cjk.md`를 먼저 읽는다. 방향 다섯 줄을 보여 주고 답을 받은 뒤 고친다
2. 일부만 고치기: `impeccable`의 `typeset`, `layout`, `quieter`, `clarify` 같은 명령 하나
3. 누르기, 저장, 글자 흔들림, 움직임 같은 작은 어색함: `make-interfaces-feel-better`
4. 끝내기 전 검사: `impeccable`의 `audit`(접근성, 화면 폭)와 `harden`(긴 이름, 빈 값, 오류)

랜딩 페이지를 만들 때만 `design-taste-frontend`(테이스트 스킬)를 1번 대신 쓸 수 있다. 용량이 커서 레포에 없다. `sh scripts/setup-taste-skill.sh`로 받는다. 섹션 8개 이상이라는 규칙은 따르지 않는다.

## 화면 규칙
- `<html lang="ko">`, Pretendard, `word-break: keep-all`, 본문 16px 이상, 줄 간격 1.6 안팎. 기울임 글자 없음
- 가짜 숫자, 가짜 후기, 가짜 주문 알림, 마감 압박을 만들지 않는다
- 아이를 점수나 순위로 매기지 않는다. 병, 사고, 입시 결과를 말하지 않는다
- 고객 화면에 실험, 파일럿, 베타라고 쓰지 않는다
- 고객에게 보이는 문구에서 대상을 「것」이나 「것들」로 뭉뚱그리지 않는다. 구체적인 명사를 쓰거나 동사로 풀어 쓴다. 예를 들어 「자주 묻는 것들」은 「자주 묻는 질문」으로 쓴다
- 결제 전에는 잠긴 글을 흐리게 깔지 않는다. 제목만 보여 주고 내용은 서버에서 보내지 않는다
- 아이 이름, 생일, 답은 주소와 분석 도구에 넣지 않는다

## 스킬을 고칠 때
`.claude/skills`의 원본은 [docs/design-skills.md](docs/design-skills.md)에 적힌 버전이다. 내용을 직접 고치지 말고 우리 규칙은 이 파일에 적는다.

## 코드 층
- 화면은 서버 컴포넌트로 시작한다. 조회는 등록한 `service.ts` 함수만, 변경은 `src/features/{기능}/actions.ts`의 서버 액션으로 한다.
- 액션은 입력과 쿠키를 검사한다. `service.ts`는 같은 트랜잭션에서 주인을 확인하고 규칙을 적용한다. 다른 기능은 그 기능의 로직을 통해 부른다.
- SQL은 같은 기능의 `repository.ts`와 DB 준비 파일 `src/server/db.ts`에만 둔다. 결제·메일·생성 연결은 `src/integrations/`에 둔다.
- [기능 추가와 트랜잭션 규칙](docs/architecture.md#10-기능별-코드-구조)을 따르고 `npm run lint`로 검사한다.

## DB 변경 순서
1. `supabase/migrations/`에 다음 번호의 SQL 파일을 쓴다. 기존 파일은 그대로 둔다.
2. PGlite 초기화와 필요한 권한을 맞추고 로컬에서 `npm test`와 `npm run build`를 실행한다.
3. 승인된 원격 프로젝트에 미적용 SQL만 번호 순으로 적용한다(MCP 사용 가능).
4. `npm run db:verify`로 원격 권한과 저장·조회·취소를 확인한다. [접속 준비](README.md#supabase-연결)를 참고한다.
