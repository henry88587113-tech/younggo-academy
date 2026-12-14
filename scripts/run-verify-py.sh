#!/usr/bin/env bash
# 로컬 dist 서버를 띄우고 넘겨받은 검증 스크립트를 돌린다 (python playwright + 받아 둔 시스템 라이브러리).
set -uo pipefail
cd "$(dirname "$0")/.."
SCRIPT="${1:-scripts/verify-recheck3.py}"
shift || true
python3 scripts/serve-dist-local.py 4199 >/tmp/serve-dist.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 2
export PLAYWRIGHT_BROWSERS_PATH=/workspace/.cache/ms-playwright
export LD_LIBRARY_PATH=/workspace/tmp/deblibs/root/usr/lib/x86_64-linux-gnu:/workspace/tmp/deblibs/root/lib/x86_64-linux-gnu
python3 "$SCRIPT" "$@"
