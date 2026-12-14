#!/usr/bin/env bash
# dist/ 를 gh-pages 브랜치로 배포한다. (main = 소스, gh-pages = 빌드 결과)
#
# 주의: 배포는 "덮어쓰기(추가)" 방식이다.
# GitHub Pages CDN 은 index.html 을 잠시 캐시하므로, 이전 빌드의 해시 자산을 지우면
# 캐시된 HTML 이 사라진 청크를 가리켜 흰 화면/모듈 로드 실패가 날 수 있다.
set -euo pipefail
cd "$(dirname "$0")/.."

# ── 배포 전 자동 차단기 (문항·오타·NFC·미로 도달성) ────────────────
# 검사에서 하나라도 걸리면 배포하지 않는다. 일부러 건너뛰려면 SKIP_GATE=1
if [ "${SKIP_GATE:-0}" != "1" ] && [ -f qa-gate/gate.mjs ]; then
  GATE_NODE="$(command -v node || true)"
  if [ -z "$GATE_NODE" ]; then
    for c in /workspace/tools/node-v22.14.0-linux-x64/bin/node /workspace/.local/node-v22.12.0-linux-x64/bin/node; do
      [ -x "$c" ] && GATE_NODE="$c" && break
    done
  fi
  if [ -z "$GATE_NODE" ]; then
    echo "⚠️  node 를 찾지 못해 배포 전 검사를 건너뜁니다." >&2
  else
    echo "🛡️  배포 전 검사(qa-gate/gate.mjs) 실행…"
    if ! "$GATE_NODE" qa-gate/gate.mjs; then
      echo "❌ 배포 전 검사 실패 — 배포를 중단합니다. (건너뛰려면 SKIP_GATE=1)" >&2
      exit 1
    fi
  fi
fi
REMOTE_URL="$(git remote get-url "${REMOTE:-origin}")"
TMP="$(mktemp -d)"

npm run build

# 관제탑은 독립 저장소(bmn-monitor)로 이사했다.
# 옛 주소(/younggo-academy/monitor/)로 들어오면 새 주소로 안내만 한다.
rm -rf dist/monitor
mkdir -p dist/monitor
cp scripts/templates/monitor-moved.html dist/monitor/index.html

cd "$TMP"
git init -q -b gh-pages
git remote add origin "$REMOTE_URL"
if git fetch -q --depth=1 origin gh-pages 2>/dev/null; then
  git reset -q --hard FETCH_HEAD
fi
rm -rf monitor              # 옛 관제탑 파일(앱·SW·아이콘)은 지운다 — 이제 안내 페이지만 남긴다
cp -r "$OLDPWD/dist/." .   # 이전 배포 자산은 유지하고 새 빌드만 덮어쓴다
git add -A
git -c user.name="henry88587113-tech" -c user.email="henry88587113@gmail.com" commit -qm "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push origin gh-pages
echo "deployed -> gh-pages ($REMOTE_URL)"
