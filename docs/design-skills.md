# 디자인 스킬 출처

2026-12-23에 받은 버전. 출발점: https://www.instagram.com/reel/DhNAWiSBGuq/ (8개 추천)

| 스킬 | 원본과 버전 | 라이선스 |
|---|---|---|
| unslop | heydamir/unslop@7b01aa9 | CC BY 4.0, Damir Sokolovsky |
| impeccable | pbakaus/impeccable@bf2be0d | Apache 2.0 |
| make-interfaces-feel-better | jakubkrehel/make-interfaces-feel-better@e692f3a | MIT |
| design-taste-frontend | Leonxlnx/taste-skill@bada7b7. 120MB라 레포에 넣지 않음 | MIT |

넣지 않은 것: 릴스에서 S, A 등급을 받은 4개만 쓴다(2026-12-24, 김동윤). B 등급 Vercel, Emil Kowalski와 C 등급 UI UX Pro Max, Uizze는 뺐다

알아 둘 것
- impeccable은 처음 실행할 때 검사 프로그램을 GitHub에서 내려받는다(체크섬 확인). 막히면 문서만 읽고 진행한다. 파일을 고칠 때마다 자동으로 도는 설정은 넣지 않았다
- design-taste-frontend는 이 스킬을 쓴 작업이 끝날 때 자기 검사를 한 번 돌린다

## 이 레포에서 설치하기

`sh scripts/setup-design-skills.sh`를 실행한다. Claude Code는 `.claude/skills/<스킬>/SKILL.md`, Codex는 같은 폴더로 연결한 `.agents/skills/<스킬>/SKILL.md`를 읽는다. 각 폴더에 LICENSE가 있다. 전역 설치나 자동 실행 설정은 없다.

세 스킬은 이 레포에 들어 있다. Taste는 위 버전의 압축 파일을 받아 SHA-256을 대조하고 그중 taste-skill과 라이선스만 로컬에 둔다. 이전 설치에 버전 표시가 없다면 해당 폴더를 따로 보관하고 다시 실행한다. 스킬에 딸린 외부 스크립트는 실행 전 내용을 확인한다.
