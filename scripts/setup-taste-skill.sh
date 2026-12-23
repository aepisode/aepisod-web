#!/bin/sh
# 고정된 테이스트 원본을 이 레포 안에만 설치한다. 자동 검사나 hook은 실행하지 않는다.
set -eu
cd "$(dirname "$0")/.."
V=bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb
D=.claude/skills/design-taste-frontend
SHA256=fb58ff3c84739e8438184e15917023d93fe3a87eb3eeb98a003f8b3bb79d5411
if [ -d "$D" ]; then
  if [ -r "$D/SKILL.md" ] && [ -r "$D/LICENSE" ] && [ "$(cat "$D/.upstream-revision" 2>/dev/null || true)" = "$V" ]; then
    echo "이미 설치됨: $D ($V)"
    exit 0
  fi
  echo "기존 설치를 덮어쓰지 않습니다. 먼저 $D 내용을 확인하세요." >&2
  exit 1
fi
mkdir -p .claude/skills
T=$(mktemp -d .claude/skills/.taste-install.XXXXXX)
trap 'rm -rf "$T"' EXIT HUP INT TERM
curl --fail --silent --show-error --location --proto '=https' \
  "https://codeload.github.com/Leonxlnx/taste-skill/tar.gz/$V" -o "$T/source.tar.gz"
if command -v shasum >/dev/null 2>&1; then
  ACTUAL=$(shasum -a 256 "$T/source.tar.gz" | cut -d ' ' -f 1)
else
  ACTUAL=$(sha256sum "$T/source.tar.gz" | cut -d ' ' -f 1)
fi
[ "$ACTUAL" = "$SHA256" ] || { echo '다운로드 파일 검증 실패' >&2; exit 1; }
mkdir "$T/source"
tar xzf "$T/source.tar.gz" -C "$T/source" --strip-components=1
test -r "$T/source/skills/taste-skill/SKILL.md"
test -r "$T/source/LICENSE"
cp "$T/source/LICENSE" "$T/source/skills/taste-skill/LICENSE"
printf '%s\n' "$V" > "$T/source/skills/taste-skill/.upstream-revision"
mv "$T/source/skills/taste-skill" "$D"
echo "설치 완료: $D"
