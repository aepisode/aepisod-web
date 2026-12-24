---
type: infra-status
last-updated: 2026-12-24
version: 2
---

# 검색 공개 범위

기본값은 비공개다. 서버 환경 변수 `AEPISOD_SEARCH_OPEN=1`로 공개한다. 설정을 지우거나 0으로 바꾸면 닫힌다. 설정을 적용한 서버를 새로 시작해야 한다. 상품 공개 설정은 별도다.

- 로컬의 127.0.0.1과 localhost에서는 꺼져 있어도 볼 수 있다. 색인은 켜진 상태의 aepisod.com에서만 허용한다. 다른 호스트에는 X-Robots-Tag로 noindex를 보낸다.
- robots.txt는 검색과 학습용 크롤러를 구분한다. sitemap.xml에는 공개한 글과 모음만, llms.txt에는 공개한 모음 링크만 싣는다.
- 2027년 1월 1일 한국 시각부터 초등 입학 나이 글은 마감 안내로 전환하고 사이트맵에서 뺀다. 원고 갱신 시 작성일은 유지하고 modified와 src/library/publication.ts의 만료 기준, 경계일 시험을 함께 갱신한다.

## 로컬 검증

`npm run build` 후 `npx playwright test -c playwright.library.config.ts`로 비공개, 공개, 기한 경과를 같은 빌드에서 확인한다. Chrome이 필요하다. `CHECK_PDF=1`을 붙이면 .local/pdfs에 도안별 A4 출력본을 저장한다.

2026-12-24 로컬 공개 모의 응답으로 geo-kit 3.0.0 Content 기준 41개를 점검했다. 도안 15개 평균 98.47점, 육아 글 24개 평균 95.13점, 모음 2개 평균 89.00점으로 전체 평균은 96.05점이다. 실제 검색 노출이나 인용률의 측정값은 아니다.
