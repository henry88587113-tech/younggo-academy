#!/usr/bin/env python3
"""verify-recheck3.py — 플레이온 재검수 남은 3건 수정 검증 (로컬 dist)

  1) 게임 08(GAME-009) 듣기: 브라우저 내장 음성(speechSynthesis)이 없는 환경에서도
     성우 MP3 로 재생되고, "음성 재생을 지원하지 않습니다" 오류 문구가 뜨지 않는다.
  2) AI 선생님 대화(#/intro/tutor): "최근 답변 Gemini" 같은 내부 엔진명·"TTS 미지원" 오표시가 없다.
  3) 상단 [앱 설치]: 설치 안 된 브라우저(전체 화면 모드 포함)에서 설치 안내가 열리고,
     정말 설치된 앱(standalone)에서만 "이미 설치" 안내가 나온다.

세 환경으로 나눠 검사한다.
  A. 일반 브라우저
  B. speechSynthesis 가 아예 없는 브라우저 (헤드리스·일부 인앱)
  C. display-mode: fullscreen 이 참인 브라우저(F11 전체 화면) + 진짜 설치된 앱(standalone) 대조

실행: bash scripts/run-verify-py.sh   (dist 서버 4199 자동 기동)
"""
import json
import os
import re
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:4199/younggo-academy/')
OUT = os.environ.get('OUT', '/workspace/handoffs/🔧-플레이온-재검수-남은-3건-수정-및-배포/captures')
SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
DIST_ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist', 'assets')
os.makedirs(OUT, exist_ok=True)

results = []
sleep = lambda ms: time.sleep(ms / 1000.0)


def ok(name, passed, detail=''):
    results.append({'name': name, 'pass': bool(passed), 'detail': detail})
    print(('PASS' if passed else 'FAIL') + f'  {name}' + (f' — {detail}' if detail else ''))


MEDIA_PATCH = """
  window.__mediaPlay = [];
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function patched() {
    window.__mediaPlay.push(this.currentSrc || this.src || 'src-unset');
    return origPlay.apply(this, arguments);
  };
"""

NO_SPEECH_PATCH = """
  try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {}
  try { delete window.SpeechSynthesisUtterance; } catch (e) {}
  try { delete window.webkitSpeechSynthesis; } catch (e) {}
"""

DISPLAY_MODE_PATCH = """
  // 지정한 display-mode 하나만 참으로 보이게 한다 (F11 전체 화면 / 설치된 앱 흉내)
  const WANT = '__MODE__';
  const origMM = window.matchMedia.bind(window);
  window.matchMedia = function (q) {
    const mql = origMM(q);
    if (typeof q === 'string' && q.indexOf('display-mode') >= 0) {
      return new Proxy(mql, {
        get(target, prop) {
          if (prop === 'matches') return q.indexOf(WANT) >= 0;
          const v = target[prop];
          return typeof v === 'function' ? v.bind(target) : v;
        },
      });
    }
    return mql;
  };
"""


class Session:
    def __init__(self, browser, patches, label):
        self.ctx = browser.new_context(viewport={'width': 1280, 'height': 900})
        for script in [MEDIA_PATCH] + patches:
            self.ctx.add_init_script(script)
        self.page = self.ctx.new_page()
        self.page.set_default_timeout(30000)
        self.label = label
        self.console, self.bad, self.audio = [], [], []
        self.page.on('console', lambda m: self.console.append(m.text) if m.type == 'error' else None)
        self.page.on('pageerror', lambda e: self.console.append('pageerror: ' + str(e)))
        self.page.on('response', lambda r: self.bad.append(f'{r.status} {r.url[:110]}') if r.status >= 400 else None)
        self.page.on('request', lambda r: self.audio.append(r.url) if 'younggo-voice-api' in r.url else None)

    def close(self):
        try:
            self.ctx.close()
        except Exception:  # noqa: BLE001
            pass


def check_game08(s, shot):
    tag = s.label
    s.page.goto(BASE, wait_until='domcontentloaded')
    s.page.wait_for_selector('[data-testid="public-demo-level-중등"]', timeout=30000)
    sleep(600)
    s.page.click('[data-testid="public-demo-level-중등"]')
    sleep(400)
    s.page.click('[data-testid="public-demo-card-GAME-009"]')
    s.page.wait_for_selector('[data-testid="demo-start"]')
    sleep(300)
    s.page.click('[data-testid="demo-start"]')
    sleep(1200)
    btn = s.page.locator('[data-testid="listening-play"]')
    if btn.count():
        btn.first.click()
    sleep(2500)
    listen = s.page.evaluate("""() => {
      const d = document.querySelector('[role="dialog"]');
      return {
        text: d ? d.innerText : '',
        plays: window.__mediaPlay || [],
        hint: d?.querySelector('[data-testid="listening-hint"]')?.textContent?.trim() || '',
      };
    }""")
    ok(f'{tag} 게임 08 듣기: 오류 문구 없음',
       '음성 재생을 지원하지 않습니다' not in listen['text'] and '소리를 재생하지 못했어요' not in listen['text'],
       listen['hint'])
    ok(f'{tag} 게임 08 듣기: 성우 음성(MP3) 요청', len(s.audio) > 0, f'{len(s.audio)}건')
    ok(f'{tag} 게임 08 듣기: 실제 재생(play)', len(listen['plays']) > 0, f"{len(listen['plays'])}회")
    if s.audio:
        try:
            req = urllib.request.Request(s.audio[0], headers={'Accept': 'audio/mpeg'})
            with urllib.request.urlopen(req, timeout=25) as r:
                ok(f'{tag} 게임 08 듣기: MP3 응답 정상',
                   r.status == 200 and 'audio' in (r.headers.get('content-type') or ''),
                   f"{r.status} {r.headers.get('content-type')}")
        except Exception as e:  # noqa: BLE001
            ok(f'{tag} 게임 08 듣기: MP3 응답 정상', False, str(e)[:100])
    s.page.screenshot(path=shot)


def check_tutor(s, shot, with_test=False):
    tag = s.label
    audio_before = len(s.audio)
    s.page.goto(BASE + '#/intro/tutor', wait_until='domcontentloaded')
    s.page.wait_for_selector('[data-testid="tutor-thread"]', timeout=35000)
    sleep(3000)
    info = s.page.evaluate("""() => {
      const text = document.body.innerText;
      return {
        text,
        chips: [...document.querySelectorAll('span')].map((x) => x.innerText.trim())
          .filter((t) => /음성|발음|TTS|자막/.test(t) && t.length < 40),
        engine: document.querySelector('[data-testid="tutor-engine-status"]')?.innerText?.trim() || '',
        gemini: (text.match(/Gemini|TTS/g) || []),
        voiceTest: !!document.querySelector('[data-testid="tutor-voice-test"]'),
      };
    }""")
    ok(f'{tag} AI 대화: 화면에 엔진명 Gemini 없음', not info['gemini'], ','.join(info['gemini']))
    ok(f'{tag} AI 대화: "TTS 미지원" 오표시 없음', 'TTS 미지원' not in info['text'], ' / '.join(info['chips'][:3]))
    ok(f'{tag} AI 대화: 음성 지원으로 표시', info['voiceTest'] or info['chips'], ' / '.join(info['chips'][:3]))
    s.page.screenshot(path=shot)
    if with_test:
        vt = s.page.locator('[data-testid="tutor-voice-test"]')
        if vt.count():
            vt.first.click()
            sleep(5000)
            plays = s.page.evaluate('() => (window.__mediaPlay || [])')
            ok(f'{tag} AI 대화: 소리 테스트가 성우 MP3 로 재생',
               len(s.audio) > audio_before and len(plays) > 0,
               f"MP3 {len(s.audio) - audio_before}건 · play {len(plays)}회")
        else:
            ok(f'{tag} AI 대화: 소리 테스트 버튼 있음', False)


def check_install(browser, mode, label, shot):
    s = Session(browser, [DISPLAY_MODE_PATCH.replace('__MODE__', mode)], label)
    s.page.goto(BASE, wait_until='domcontentloaded')
    s.page.wait_for_selector('[data-testid="playon-app-install-header"]', timeout=30000)
    sleep(900)
    s.page.click('[data-testid="playon-app-install-header"]')
    sleep(1400)
    info = s.page.evaluate("""() => {
      const root = document.getElementById('installux-root');
      const dlg = document.querySelector('[role="dialog"]');
      return {
        text: (root?.innerText || '') + '\\n' + (dlg?.innerText || ''),
        opened: !!(root || dlg),
        fullscreen: matchMedia('(display-mode: fullscreen)').matches,
        standalone: matchMedia('(display-mode: standalone)').matches,
        console: [],
      };
    }""")
    s.page.screenshot(path=shot)
    return s, info


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=SHELL if os.path.exists(SHELL) else None,
        args=['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
              '--autoplay-policy=no-user-gesture-required'],
    )

    # ───────── A. 일반 브라우저 ─────────
    s = Session(browser, [], 'A(일반)')
    env_a = s.page.evaluate("""() => ({
      speech: typeof window.speechSynthesis,
      utterance: typeof window.SpeechSynthesisUtterance,
      standalone: matchMedia('(display-mode: standalone)').matches,
      minimal: matchMedia('(display-mode: minimal-ui)').matches,
      fullscreen: matchMedia('(display-mode: fullscreen)').matches,
    })""") if (s.page.goto(BASE, wait_until='domcontentloaded') or True) else {}
    print('[A env]', json.dumps(env_a, ensure_ascii=False))
    check_game08(s, f'{OUT}/01-game08-listening.png')
    check_tutor(s, f'{OUT}/02-tutor.png')
    ok('A 콘솔 에러 0건', len(s.console) == 0, ' | '.join(s.console[:3]))
    s.close()

    # ───────── B. speechSynthesis 없는 브라우저 ─────────
    s = Session(browser, [NO_SPEECH_PATCH], 'B(내장음성없음)')
    s.page.goto(BASE, wait_until='domcontentloaded')
    env_b = s.page.evaluate("""() => ({
      speech: typeof window.speechSynthesis,
      utterance: typeof window.SpeechSynthesisUtterance,
      audio: typeof window.Audio,
    })""")
    print('[B env]', json.dumps(env_b, ensure_ascii=False))
    ok('B 환경: speechSynthesis 없음 확인',
       env_b['speech'] == 'undefined' and env_b['utterance'] == 'undefined', json.dumps(env_b, ensure_ascii=False))
    check_game08(s, f'{OUT}/03-game08-no-speech.png')
    check_tutor(s, f'{OUT}/04-tutor-no-speech.png', with_test=True)
    ok('B 콘솔 에러 0건', len(s.console) == 0, ' | '.join(s.console[:3]))
    s.close()

    # ───────── C. 앱 설치 ─────────
    s, info_c = check_install(browser, 'fullscreen', 'C(전체화면)', f'{OUT}/05-install-fullscreen.png')
    ok('C 전체 화면 브라우저: 설치 안내가 열린다', info_c['opened'] and info_c['fullscreen'])
    ok('C 전체 화면 브라우저: "이미 설치" 오표시 없음', '이미 앱으로 설치되어 있어요' not in info_c['text'],
       re.sub(r'\s+', ' ', info_c['text'])[:110])
    ok('C 전체 화면 브라우저: 설치 단계 안내',
       bool(re.search(r'앱 설치하는 방법|홈 화면에 추가|설치 아이콘', info_c['text'])),
       re.sub(r'\s+', ' ', info_c['text'])[:110])
    ok('C 콘솔 에러 0건(전체화면)', len(s.console) == 0, ' | '.join(s.console[:3]))
    s.close()

    s2, info_d = check_install(browser, 'standalone', 'C(설치된앱)', f'{OUT}/06-install-standalone.png')
    ok('C 대조(설치된 앱): "이미 설치" 안내 유지', '이미 앱으로 설치되어 있어요' in info_d['text'],
       re.sub(r'\s+', ' ', info_d['text'])[:90])
    ok('C 콘솔 에러 0건(설치된앱)', len(s2.console) == 0, ' | '.join(s2.console[:3]))
    s2.close()

    # ───────── D. 빌드 산출물 문구 검사 ─────────
    hits = []
    for root, _dirs, files in os.walk(DIST_ASSETS):
        for f in files:
            if not f.endswith('.js'):
                continue
            with open(os.path.join(root, f), 'r', encoding='utf-8', errors='ignore') as fh:
                body = fh.read()
            for needle in ['최근 답변 Gemini', 'TTS 미지원', '음성 재생을 지원하지 않습니다']:
                if needle in body:
                    hits.append(f'{needle} @ {f}')
    ok('D 빌드 산출물에 내부 문구·오표시 문구 없음', not hits, ' | '.join(hits[:4]))

    with open(f'{OUT}/results.json', 'w', encoding='utf-8') as f:
        json.dump({'env': {'A': env_a, 'B': env_b}, 'results': results}, f, ensure_ascii=False, indent=2)
    passed = sum(1 for r in results if r['pass'])
    print(f'\n{passed}/{len(results)} 통과')
    browser.close()

sys.exit(0 if all(r['pass'] for r in results) else 1)
