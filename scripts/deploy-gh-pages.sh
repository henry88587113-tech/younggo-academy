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
# /tmp 가 128MB(tmpfs)뿐인 작업 환경에서는 gh-pages 자산을 풀다가 꽉 찬다 → 작업 공간에 만든다.
TMP="$(mktemp -d "${DEPLOY_TMP_ROOT:-$(pwd)/../.deploy-pyon-tmp}.XXXXXX")"
mkdir -p "$TMP"

npm run build

# 관제탑
#  · public/monitor/ 에는 bmn-monitor v2 사본이 들어 있다 — 이 사본은 그대로 배포한다.
#    (예전에는 dist/monitor 를 지우고 '이사 안내' 페이지로 덮어써서, 배포할 때마다
#     v2 관제탑이 사라졌다. 2026-12-16 수정 — public/monitor/ v2 유지)
#  · 옛 주소를 찾아온 사람을 위한 '이사 안내'는 별도 폴더(/younggo-academy/monitor-moved/)에만 둔다.
rm -rf dist/monitor-moved
mkdir -p dist/monitor-moved
cp scripts/templates/monitor-moved.html dist/monitor-moved/index.html
if [ -f dist/monitor/index.html ]; then
  echo "✅ 관제탑 v2 유지: dist/monitor/index.html ($(grep -o 'bmn-monitor-v[0-9]*' dist/monitor/index.html | head -1))"
else
  echo "⚠️  dist/monitor/index.html 이 없습니다 — public/monitor/ 사본을 확인하세요." >&2
fi

cd "$TMP"
git init -q -b gh-pages
git remote add origin "$REMOTE_URL"
if git fetch -q --depth=1 origin gh-pages 2>/dev/null; then
  git reset -q --hard FETCH_HEAD
fi
# 이전 배포의 옛 안내 페이지(dist/monitor/index.html = 이사 안내)가 남아 있어도
# 이번 빌드의 dist/monitor(v2 사본)가 그대로 덮어쓰므로 v2 가 유지된다.
cp -r "$OLDPWD/dist/." .   # 이전 배포 자산은 유지하고 새 빌드만 덮어쓴다
git add -A
git -c user.name="henry88587113-tech" -c user.email="henry88587113@gmail.com" commit -qm "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push origin gh-pages
echo "deployed -> gh-pages ($REMOTE_URL)"
