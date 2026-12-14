#!/usr/bin/env bash
# 관제탑(monitor)을 독립 저장소 bmn-monitor 로 배포한다.
#
#   bash scripts/deploy-bmn-monitor.sh
#
# 왜 따로 배포하나
#   플레이온 앱(younggo-academy)은 scope "/younggo-academy/" 로 폰에 설치된다.
#   그 안의 하위 경로 /younggo-academy/monitor/ 는 Chrome 이 "이미 설치된 앱의 범위"로 보아
#   새 앱 설치를 막는다(앱은 깔려 있다는데 홈 화면엔 아이콘이 없는 상태).
#   그래서 관제탑만 https://henry88587113-tech.github.io/bmn-monitor/ 라는
#   완전히 독립된 주소로 옮긴다.
#
# 원본(고치는 곳)은 이 저장소의 public/monitor/ 하나뿐이다.
# 이 스크립트가 그 파일들을 bmn-monitor 저장소(main 브랜치 루트)로 복사해 푸시한다.
set -euo pipefail
cd "$(dirname "$0")/.."

REPO="${REPO:-henry88587113-tech/bmn-monitor}"
SRC="public/monitor"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

git clone -q --depth=1 "https://github.com/${REPO}.git" "$TMP/repo" 2>/dev/null \
  || git clone -q --depth=1 "git@github.com:${REPO}.git" "$TMP/repo"

# 저장소에만 있는 파일(README·.nojekyll)은 유지하고, 앱 파일만 새로 덮어쓴다.
rm -rf "$TMP/repo"/icon-*.png "$TMP/repo"/icon.svg \
       "$TMP/repo"/index.html "$TMP/repo"/manifest.json \
       "$TMP/repo"/sw.js "$TMP/repo"/snapshot.json
cp -r "$SRC"/. "$TMP/repo"/
touch "$TMP/repo/.nojekyll"

cd "$TMP/repo"
git add -A
if git diff --cached --quiet; then
  echo "변경 없음 — bmn-monitor 최신 상태"
  exit 0
fi
git -c user.name="henry88587113-tech" -c user.email="henry88587113@gmail.com" \
  commit -qm "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push -q origin HEAD:main
echo "deployed -> https://henry88587113-tech.github.io/bmn-monitor/"
