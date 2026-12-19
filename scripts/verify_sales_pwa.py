#!/usr/bin/env python3
"""통합 영업센터 PWA(폰 앱 설치) 검증

사용:
  python3 scripts/verify_sales_pwa.py                 # 로컬 dist 서빙 후 검증
  python3 scripts/verify_sales_pwa.py <라이브 URL>     # 예) https://henry88587113-tech.github.io/younggo-academy
"""
import functools
import http.server
import os
import socketserver
import sys
import threading
import urllib.request
import json

from playwright.sync_api import sync_playwright

BASE_PATH = "/younggo-academy"
PORT = 4210
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dist")

ANDROID_UA = (
    "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
)
IOS_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
)

results = []


def ok(name, detail=""):
    results.append((True, name, detail))


def ng(name, detail=""):
    results.append((False, name, detail))


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = path.split("?")[0]
        if not p.startswith(BASE_PATH):
            return "/nonexistent"
        return os.path.join(ROOT, os.path.normpath(p[len(BASE_PATH):]).lstrip("/"))

    def log_message(self, *a):
        pass

    def guess_type(self, path):
        ext = os.path.splitext(path)[1]
        return {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".png": "image/png",
        }.get(ext, super().guess_type(path))

    def do_GET(self):
        p = self.translate_path(self.path)
        if os.path.isdir(p):
            p = os.path.join(p, "index.html")
        if not os.path.exists(p):
            if self.path.endswith("/"):
                p = os.path.join(p, "index.html")
        return super().do_GET()


def start_server():
    class Server(socketserver.TCPServer):
        allow_reuse_address = True

    handler = functools.partial(Handler, directory=ROOT)
    httpd = Server(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def http_status(url):
    try:
        req = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.headers.get("content-type", "")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:  # noqa: BLE001
        return str(e), ""


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    base = arg.rstrip("/") if arg else f"http://127.0.0.1:{PORT}{BASE_PATH}"
    url = base + "/sales/"

    httpd = None if arg else start_server()

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        shots = []
        try:
            ctx = browser.new_context(
                viewport={"width": 412, "height": 860},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
                user_agent=ANDROID_UA,
                ignore_https_errors=bool(arg),
            )
            page = ctx.new_page()
            console_errors, page_errors, firestore_hits = [], [], []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("request", lambda r: firestore_hits.append(r.url) if "firestore.googleapis.com" in r.url else None)

            resp = page.goto(url, wait_until="domcontentloaded")
            ok("페이지 로드", f"HTTP {resp.status if resp else '?'} {url}")

            for f in ("manifest.json", "icon-192.png", "icon-512.png", "sw.js"):
                code, ctype = http_status(url + f)
                (ok if code == 200 else ng)(f"{f} HTTP {code}", ctype)

            mf = page.evaluate("async () => (await fetch('./manifest.json', {cache:'no-store'})).json()")
            want = {
                "name": "영고 통합 영업센터",
                "short_name": "영고 영업센터",
                "start_url": "./",
                "scope": "./",
                "display": "standalone",
                "background_color": "#0f172a",
                "theme_color": "#0f172a",
            }
            bad = {k: mf.get(k) for k, v in want.items() if mf.get(k) != v}
            (ok if not bad else ng)("매니페스트 필수값 일치", json.dumps(bad, ensure_ascii=False))
            sizes = [i.get("sizes") for i in mf.get("icons", [])]
            (ok if "512x512" in sizes and "192x192" in sizes else ng)("매니페스트 아이콘 192·512", str(sizes))
            mf_link = page.evaluate("() => document.querySelector('link[rel=manifest]')?.href || ''")
            (ok if mf_link.endswith("/sales/manifest.json") else ng)("manifest 링크", mf_link)

            sw = page.evaluate(
                """async () => {
                    if (!('serviceWorker' in navigator)) return {supported:false};
                    const reg = await navigator.serviceWorker.ready;
                    for (let i = 0; i < 40 && reg.active && reg.active.state !== 'activated'; i++) {
                        await new Promise(r => setTimeout(r, 250));
                    }
                    return {supported:true, active: !!reg.active, state: reg.active?.state || '',
                            scope: reg.scope, script: reg.active?.scriptURL || ''};
                }"""
            )
            (ok if sw.get("state") == "activated" else ng)("서비스워커 Active", json.dumps(sw, ensure_ascii=False))

            page.wait_for_timeout(1000)
            controlled = page.evaluate("() => !!navigator.serviceWorker.controller")
            (ok if controlled else ng)("서비스워커가 /sales/ 페이지 제어")

            page.wait_for_timeout(6000)
            conn = page.evaluate(
                """() => { const el = document.getElementById('connBanner');
                           return {hidden: el.classList.contains('hidden'), text: (el.textContent||'').trim()}; }"""
            )
            (ok if conn["hidden"] else ng)("Firestore 실시간 연결(오류 배너 없음)", conn["text"])
            (ok if firestore_hits else ng)("Firestore 요청 발생", f"{len(firestore_hits)}건")

            login_btn = page.evaluate(
                """() => { const el = document.getElementById('installBtnLogin');
                    if (!el) return {exists:false};
                    const cs = getComputedStyle(el);
                    return {exists:true,
                            visible: !el.classList.contains('hidden') && cs.display !== 'none'
                                     && el.getBoundingClientRect().height > 0,
                            label: el.innerText.replace(/\\s+/g,' ').trim()}; }"""
            )
            (ok if login_btn.get("visible") else ng)("로그인 화면 📱 앱 설치 버튼 표시", login_btn.get("label", ""))

            # 클릭 → 설치 프롬프트 또는 안내 모달
            page.click("#installBtnLogin")
            page.wait_for_timeout(1200)
            help_open = page.evaluate("() => !document.getElementById('installHelp').classList.contains('hidden')")
            ok("설치 버튼 클릭 동작", "안내 모달" if help_open else "설치 프롬프트 시도")
            if help_open:
                p = "/workspace/downloads/sales-pwa-install-help.png"
                page.screenshot(path=p)
                shots.append(p)
                txt = page.evaluate(
                    "() => document.getElementById('installHelp').innerText.replace(/\\s+/g,' ').trim()"
                )
                ok("설치 안내 문구", txt[:140])
                page.click("#ihOk")

            shot = "/workspace/downloads/sales-pwa-install.png"
            page.screenshot(path=shot, full_page=True)
            shots.append(shot)
            ok("캡처 저장", shot)

            # ── 로그인 후 상단바 설치 버튼 ──
            page.fill("#hqPin", os.environ.get('HQ_PIN', ''))
            page.click("#hqBtn")
            page.wait_for_timeout(2500)
            top_btn = page.evaluate(
                """() => { const el = document.getElementById('installBtnTop');
                    if (!el) return {exists:false};
                    const r = el.getBoundingClientRect();
                    return {exists:true, visible: !el.classList.contains('hidden') && r.width > 0 && r.height > 0,
                            label: el.innerText.replace(/\\s+/g,' ').trim(), w: Math.round(r.width)}; }"""
            )
            (ok if top_btn.get("visible") else ng)("로그인 후 상단바 📱 앱 설치 버튼", json.dumps(top_btn, ensure_ascii=False))
            page.screenshot(path="/workspace/downloads/sales-pwa-install-app.png")
            shots.append("/workspace/downloads/sales-pwa-install-app.png")
            # 좁은 폰(360px)에서도 상단바가 넘치지 않는지
            page.set_viewport_size({"width": 360, "height": 780})
            page.wait_for_timeout(600)
            overflow = page.evaluate(
                """() => { const h = document.querySelector('header.top');
                    return {scrollW: h.scrollWidth, clientW: h.clientWidth,
                            overflow: h.scrollWidth > h.clientWidth + 1}; }"""
            )
            (ok if not overflow["overflow"] else ng)("360px 상단바 가로 넘침 없음", json.dumps(overflow))
            page.screenshot(path="/workspace/downloads/sales-pwa-install-app-360.png")
            shots.append("/workspace/downloads/sales-pwa-install-app-360.png")
            page.set_viewport_size({"width": 412, "height": 860})

            # 설치 프롬프트가 실제로 잡히는지(beforeinstallprompt) — headless Chrome 은 안 띄울 수 있음
            bipp = page.evaluate("() => !!window.__bip")
            ok("beforeinstallprompt 수신 여부(headless 참고값)", str(bipp))

            # ── 캐시·오프라인 동작 (설치는 되면서 새 배포는 바로 반영) ──
            cache_info = page.evaluate(
                """async () => {
                    const keys = await caches.keys();
                    const mine = keys.filter(k => k.startsWith('yg-sales-shell-'));
                    const c = mine.length ? await caches.open(mine[0]) : null;
                    const hit = c ? await c.match('./index.html') : null;
                    const swReqCount = (await c?.keys() || []).length;
                    return {keys, mine, indexCached: !!hit, cachedEntries: swReqCount};
                }"""
            )
            (ok if cache_info["mine"] and cache_info["indexCached"] else ng)(
                "설치용 셸 캐시 저장", json.dumps(cache_info, ensure_ascii=False))

            ctx.set_offline(True)
            console_before_offline = list(console_errors)   # 오프라인 시험이 만드는 Firestore 경고는 제외
            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(1500)
            offline_ok = page.evaluate(
                """() => { const t = document.querySelector('.brand-name');
                    return {title: document.title, brand: t ? t.innerText.replace(/\\s+/g,' ').trim() : '',
                            loginShown: !document.getElementById('login').classList.contains('hidden'),
                            appShown: !document.getElementById('app').classList.contains('hidden')}; }"""
            )
            offline_shell = bool(offline_ok["brand"]) and (offline_ok["loginShown"] or offline_ok["appShown"])
            (ok if offline_shell else ng)("오프라인에서도 화면 뜸(캐시 폴백)",
                                          json.dumps(offline_ok, ensure_ascii=False))
            ctx.set_offline(False)
            page.reload(wait_until="domcontentloaded")
            await_ok = page.evaluate("() => document.getElementById('login') !== null")
            (ok if await_ok else ng)("온라인 복귀 후 정상 로드")

            page.screenshot(path="/workspace/browser/sales-pwa-mobile.png")

            real_console = [
                t for t in console_before_offline
                if not ("favicon" in t.lower() or "net::err_" in t.lower() or "failed to load resource" in t.lower())
            ]
            (ok if not real_console else ng)(f"콘솔 에러 {len(real_console)}건", " | ".join(real_console[:4]))
            (ok if not page_errors else ng)(f"페이지 예외 {len(page_errors)}건", " | ".join(page_errors[:3]))

            ctx.close()

            # ── 이미 설치된 앱(standalone) → 버튼 숨김 ──
            ctx2 = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                                       has_touch=True, user_agent=IOS_UA, ignore_https_errors=bool(arg))
            ctx2.add_init_script(
                """(() => {
                    const orig = window.matchMedia.bind(window);
                    window.matchMedia = (q) => (typeof q === 'string' && q.includes('display-mode: standalone'))
                        ? {matches:true, media:q, onchange:null, addEventListener(){}, removeEventListener(){},
                           addListener(){}, removeListener(){}, dispatchEvent(){return true;}}
                        : orig(q);
                })();"""
            )
            p2 = ctx2.new_page()
            p2.goto(url, wait_until="domcontentloaded")
            p2.wait_for_timeout(2500)
            hidden = p2.evaluate(
                """() => ['installBtnLogin','installBtnTop']
                    .every(id => document.getElementById(id)?.classList.contains('hidden'))"""
            )
            (ok if hidden else ng)("standalone(설치된 앱)에서는 설치 버튼 숨김")

            p2.evaluate(
                """() => { const b = document.getElementById('installBtnLogin');
                    b.classList.remove('hidden'); b.click(); }"""
            )
            p2.wait_for_timeout(500)
            ios_txt = p2.evaluate(
                "() => document.getElementById('installHelp').innerText.replace(/\\s+/g,' ').trim()"
            )
            (ok if "홈 화면에 추가" in ios_txt else ng)("iOS Safari 안내 문구", ios_txt[:120])
            p2.screenshot(path="/workspace/browser/sales-pwa-ios-help.png")

            # ── 카톡 인앱 브라우저 안내 ──
            ctx3 = browser.new_context(
                viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
                           "(KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.5.0",
                ignore_https_errors=bool(arg),
            )
            p3 = ctx3.new_page()
            p3.goto(url, wait_until="domcontentloaded")
            p3.wait_for_timeout(1500)
            p3.click("#installBtnLogin")
            p3.wait_for_timeout(400)
            inapp_txt = p3.evaluate(
                "() => document.getElementById('installHelp').innerText.replace(/\\s+/g,' ').trim()"
            )
            (ok if "앱 안 브라우저" in inapp_txt else ng)("카톡 인앱 브라우저 안내 문구", inapp_txt[:100])
            ctx3.close()
            ctx2.close()
        finally:
            browser.close()

    if httpd:
        httpd.shutdown()

    print(f"\n=== 결과 ({url}) ===")
    for passed, name, detail in results:
        print(f"{'PASS' if passed else 'FAIL'}  {name}" + (f"  — {detail}" if detail else ""))
    fails = [r for r in results if not r[0]]
    print(f"\n{len(results) - len(fails)}/{len(results)} 통과")
    print("캡처: " + ", ".join(shots))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
