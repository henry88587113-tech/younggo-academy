#!/usr/bin/env python3
"""PWA 업데이트 즉시 반영 검증 (같은 브라우저 프로필 = 서비스워커가 이미 설치된 상태)

사용:
  python3 scripts/check_pwa_update.py            # 현재 라이브 버전 읽기
  python3 scripts/check_pwa_update.py <URL>
"""
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else (
    "https://henry88587113-tech.github.io/younggo-academy"
)
URL = BASE + "/sales/"
PROFILE = "/workspace/tmp/pwa-profile"

with sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(
        PROFILE,
        viewport={"width": 412, "height": 860},
        is_mobile=True,
        has_touch=True,
        ignore_https_errors=True,
        user_agent=(
            "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        ),
    )
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_timeout(3000)
    info = page.evaluate(
        """async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            const m = document.querySelector('meta[name=sales-center-version]');
            return {version: m ? m.content : null,
                    sw: reg && reg.active ? reg.active.state + ' ' + reg.active.scriptURL.split('/').pop() : 'none',
                    controlled: !!navigator.serviceWorker.controller};
        }"""
    )
    print(info)
    print("console errors:", len(errs))
    ctx.close()
