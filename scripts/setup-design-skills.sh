#!/bin/sh
# Claude Code 원본과 Codex 프로젝트 스킬 경로를 연결한다. 전역 설정은 건드리지 않는다.
set -eu
cd "$(dirname "$0")/.."
sh scripts/setup-taste-skill.sh
mkdir -p .agents/skills
for NAME in unslop design-taste-frontend impeccable make-interfaces-feel-better; do
  SOURCE=".claude/skills/$NAME"
  LINK=".agents/skills/$NAME"
  TARGET="../../.claude/skills/$NAME"
  test -r "$SOURCE/SKILL.md"
  test -r "$SOURCE/LICENSE"
  if [ -L "$LINK" ]; then
    [ "$(readlink "$LINK")" = "$TARGET" ] || { echo "다른 링크가 있습니다: $LINK" >&2; exit 1; }
  elif [ -e "$LINK" ]; then
    echo "기존 파일을 덮어쓰지 않습니다: $LINK" >&2
    exit 1
  else
    ln -s "$TARGET" "$LINK"
  fi
  test -r "$LINK/SKILL.md"
  echo "확인 완료: $SOURCE ↔ $LINK"
done
