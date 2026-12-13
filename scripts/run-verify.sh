#!/usr/bin/env bash
# 로컬 dist 서버를 띄우고 넘겨받은 검증 스크립트를 돌린다.
set -uo pipefail
cd "$(dirname "$0")/.."
SCRIPT="${1:-scripts/verify-crossfix.mjs}"
shift || true
python3 scripts/serve-dist-local.py 4199 >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1.5
node "$SCRIPT" "$@"
