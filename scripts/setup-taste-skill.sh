#!/bin/sh
# 테이스트 스킬(약 120MB)을 내 컴퓨터에만 받는다. 레포에는 올라가지 않는다.
set -eu
cd "$(dirname "$0")/.."
V=bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb
D=.claude/skills/design-taste-frontend
T=$(mktemp -d)
curl -fsSL "https://codeload.github.com/Leonxlnx/taste-skill/tar.gz/$V" | tar xz -C "$T" --strip-components=1
rm -rf "$D"
cp -R "$T/skills/taste-skill" "$D"
cp "$T/LICENSE" "$D/LICENSE"
rm -rf "$T"
echo "설치 완료: $D"
