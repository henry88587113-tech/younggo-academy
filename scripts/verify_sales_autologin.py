#!/usr/bin/env python3
"""통합 영업센터 — 자동 로그인 유지(localStorage 세션) 검증

확인 항목
  1) 본사 PIN 로그인 → sessionStorage를 비운 새 탭(같은 context)으로 재접속해도 PIN 없이 본사 화면 진입
  2) 브라우저(앱)를 완전히 껐다 켜도(영구 프로필 재실행) PIN 없이 본사 화면 진입
  3) '나가기' 후 재접속하면 로그인 화면 유지 + PIN 재입력 필요(localStorage 세션 삭제 확인)
  4) 콘솔 에러 0건

사용:
  python3 scripts/verify_sales_autologin.py [라이브 URL]
  (기본값 https://henry88587113-tech.github.io/younggo-academy)
"""
import json
import os
import shutil
import sys

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://henry88587113-tech.github.io/younggo-academy").rstrip("/")
URL = BASE + "/sales/"
HQ_PIN = os.environ.get('HQ_PIN', '')
PROFILE = "/workspace/tmp/sales-autologin-profile"
SHOTS = "/workspace/downloads"

ANDROID_UA = (
    "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
)
VIEWPORT = {"width": 412, "height": 860}

results = []


def check(cond, name, detail=""):
    results.append((bool(cond), name, detail))
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"  — {detail}" if detail else ""))


def screen(page):
    """지금 화면 상태(로그인/앱) 읽기"""
    return page.evaluate(
        """() => {
            const login = document.getElementById('login');
            const app = document.getElementById('app');
            return {
                loginShown: !!login && !login.classList.contains('hidden'),
                appShown: !!app && !app.classList.contains('hidden'),
                modeLabel: (document.getElementById('modeLabel')?.textContent || '').trim(),
                whoami: (document.getElementById('whoami')?.innerText || '').replace(/\\s+/g, ' ').trim(),
                version: document.querySelector('meta[name=sales-center-version]')?.content || '',
                lsSession: (() => { try { return localStorage.getItem('yg_sales_session_v1'); } catch (e) { return 'ERR'; } })(),
                ssSession: (() => { try { return sessionStorage.getItem('yg_sales_session_v1'); } catch (e) { return 'ERR'; } })(),
            };
        }"""
    )


def hook_errors(page, sink):
    page.on("console", lambda m: sink.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: sink.append("pageerror: " + str(e)))


def wait_app(page, timeout=15000):
    try:
        page.wait_for_function(
            """() => { const a = document.getElementById('app'); const l = document.getElementById('login');
                return !!a && !!l && !a.classList.contains('hidden') && l.classList.contains('hidden'); }""",
            timeout=timeout,
        )
        return True
    except Exception:
        return False


def main():
    console_errors = []

    if os.path.isdir(PROFILE):
        shutil.rmtree(PROFILE, ignore_errors=True)
    os.makedirs(PROFILE, exist_ok=True)

    with sync_playwright() as pw:
        # ══ 1단계: 영구 프로필로 로그인 (실제 폰 앱과 같은 상태 저장소) ══
        ctx = pw.chromium.launch_persistent_context(
            PROFILE,
            viewport=VIEWPORT,
            is_mobile=True,
            has_touch=True,
            device_scale_factor=2,
            user_agent=ANDROID_UA,
        )
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        hook_errors(page, console_errors)

        resp = page.goto(URL, wait_until="domcontentloaded")
        check(resp and resp.status == 200, "라이브 페이지 로드", f"HTTP {resp.status if resp else '?'} {URL}")

        s0 = screen(page)
        check("autologin" in s0["version"], "새 배포 반영(버전 마커)", s0["version"])
        check(s0["loginShown"] and not s0["appShown"], "처음 방문 = 로그인 화면", json.dumps(s0, ensure_ascii=False)[:160])
        check(s0["lsSession"] in (None, "null"), "처음 방문 = 저장된 세션 없음", str(s0["lsSession"])[:60])

        # 본사 PIN 로그인
        page.fill("#hqPin", HQ_PIN)
        page.click("#hqBtn")
        entered = wait_app(page)
        page.wait_for_timeout(1500)
        s1 = screen(page)
        check(entered and s1["appShown"] and not s1["loginShown"], "본사 PIN 로그인 → 본사 화면 진입",
              json.dumps(s1, ensure_ascii=False)[:200])
        check("본사 관리자" in s1["modeLabel"], "본사 모드 표시", s1["modeLabel"])
        check(bool(s1["lsSession"]) and s1["lsSession"] not in ("null", "ERR"),
              "localStorage 에 세션 저장", str(s1["lsSession"])[:80])
        check(s1["ssSession"] in (None, "null"), "sessionStorage 에는 세션 없음(이전 방식 제거)", str(s1["ssSession"])[:40])
        page.screenshot(path=f"{SHOTS}/sales-autologin-1-loggedin.png")

        # 서비스워커 캐시 버전
        sw = page.evaluate(
            """async () => {
                const keys = await caches.keys();
                const reg = await navigator.serviceWorker.getRegistration();
                return {keys: keys.filter(k => k.startsWith('yg-sales-shell-')),
                        active: reg?.active?.state || ''};
            }"""
        )
        check("yg-sales-shell-yg-sales-v2" in sw["keys"], "서비스워커 캐시 v2 적용", json.dumps(sw, ensure_ascii=False))

        # ══ 2단계: 같은 context 의 새 탭(sessionStorage 비어 있음)으로 재접속 ══
        page2 = ctx.new_page()
        hook_errors(page2, console_errors)
        page2.goto("about:blank")
        page2.goto(URL, wait_until="domcontentloaded")
        ss_before = page2.evaluate("() => { try { return sessionStorage.getItem('yg_sales_session_v1'); } catch (e) { return 'ERR'; } }")
        check(ss_before in (None, "null"), "새 탭 sessionStorage 비어 있음", str(ss_before))
        entered2 = wait_app(page2, timeout=15000)
        s2 = screen(page2)
        check(entered2 and s2["appShown"], "새 탭 재접속 = PIN 없이 본사 화면 자동 진입",
              json.dumps(s2, ensure_ascii=False)[:200])
        page2.screenshot(path=f"{SHOTS}/sales-autologin-2-newtab.png")
        page2.close()

        # ══ 3단계: 브라우저(앱) 완전 종료 → 영구 프로필로 다시 실행 ══
        ctx.close()
        ctx = pw.chromium.launch_persistent_context(
            PROFILE,
            viewport=VIEWPORT,
            is_mobile=True,
            has_touch=True,
            device_scale_factor=2,
            user_agent=ANDROID_UA,
        )
        page3 = ctx.pages[0] if ctx.pages else ctx.new_page()
        hook_errors(page3, console_errors)
        page3.goto(URL, wait_until="domcontentloaded")
        page3.evaluate("() => { try { sessionStorage.clear(); } catch (e) {} }")
        entered3 = wait_app(page3, timeout=15000)
        s3 = screen(page3)
        check(entered3 and s3["appShown"] and not s3["loginShown"],
              "앱(브라우저) 껐다 켜도 PIN 없이 본사 화면", json.dumps(s3, ensure_ascii=False)[:200])
        page3.screenshot(path=f"{SHOTS}/sales-autologin-3-relaunch.png")

        # ══ 4단계: 나가기 → 세션 삭제 → 재접속 시 로그인 화면 ══
        page3.click("#logoutBtn")
        page3.wait_for_timeout(800)
        s4 = screen(page3)
        check(s4["loginShown"] and not s4["appShown"], "'나가기' → 로그인 화면 복귀", json.dumps(s4, ensure_ascii=False)[:160])
        check(s4["lsSession"] in (None, "null"), "'나가기' → localStorage 세션 삭제", str(s4["lsSession"])[:60])
        check(s4["ssSession"] in (None, "null"), "'나가기' → sessionStorage 잔여 키도 정리", str(s4["ssSession"])[:60])

        page3.reload(wait_until="domcontentloaded")
        page3.wait_for_timeout(6000)   # Firestore 응답까지 기다려도 다시 들어가지 않아야 한다
        s5 = screen(page3)
        check(s5["loginShown"] and not s5["appShown"], "나간 뒤 재접속 = 로그인 화면 유지(자동 입장 안 됨)",
              json.dumps(s5, ensure_ascii=False)[:200])
        page3.screenshot(path=f"{SHOTS}/sales-autologin-4-loggedout.png")

        # 다른 PIN 으로 전환 가능한지(로그인 화면이 살아있는지) — 잘못된 PIN 이면 오류 문구가 떠야 한다
        page3.fill("#hqPin", "00000000")
        page3.click("#hqBtn")
        page3.wait_for_timeout(2500)
        err_txt = page3.evaluate("() => (document.querySelector('#loginErr')?.innerText || '').replace(/\\s+/g,' ').trim()")
        still_login = page3.evaluate("() => !document.getElementById('login').classList.contains('hidden')")
        check(still_login, "나간 뒤 잘못된 PIN 은 거부(로그인 화면 유지)", err_txt[:80])

        # 다시 본사 PIN 으로 들어가 두기(앱 사용 상태로 마무리)
        page3.fill("#hqPin", HQ_PIN)
        page3.click("#hqBtn")
        entered6 = wait_app(page3)
        s6 = screen(page3)
        check(entered6 and s6["appShown"], "다시 본사 PIN 로그인 정상", s6["modeLabel"])
        page3.screenshot(path=f"{SHOTS}/sales-autologin-5-relogin.png")

        ctx.close()

    # ══ 5단계: 콘솔 에러 ══
    noise = ("favicon", "net::err_", "failed to load resource", "err_internet_disconnected")
    real = [t for t in console_errors if not any(n in t.lower() for n in noise)]
    check(len(real) == 0, f"콘솔 에러 {len(real)}건", " | ".join(real[:5]))
    if real:
        for t in real[:10]:
            print("   !", t[:200])

    fails = [r for r in results if not r[0]]
    print(f"\n{len(results) - len(fails)}/{len(results)} 통과  ({URL})")
    print("캡처: " + ", ".join(
        f"{SHOTS}/sales-autologin-{n}.png" for n in
        ("1-loggedin", "2-newtab", "3-relaunch", "4-loggedout", "5-relogin")
    ))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
