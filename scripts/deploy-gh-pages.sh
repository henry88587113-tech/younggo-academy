#!/usr/bin/env bash
# dist/ 를 gh-pages 브랜치로 배포한다. (main = 소스, gh-pages = 빌드 결과)
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE_URL="$(git remote get-url "${REMOTE:-origin}")"
TMP="$(mktemp -d)"
npm run build
cp -r dist/. "$TMP/"
cd "$TMP"
git init -q -b gh-pages
git remote add origin "$REMOTE_URL"
git add -A
git -c user.name="henry88587113-tech" -c user.email="henry88587113@gmail.com" commit -qm "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push -f origin gh-pages
echo "deployed -> gh-pages ($REMOTE_URL)"
