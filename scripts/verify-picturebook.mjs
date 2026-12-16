/**
 * verify-picturebook.mjs — 그림책·교재 업로드 → 그림+문제 게임/방탈출 출제 라이브 검증
 *
 *   BASE=http://127.0.0.1:8163/younggo-academy/  (로컬 dist)
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/  (라이브)
 *
 * 흐름: 원장 역할 전환 → 문제 업로드 → 그림책·교재 탭 → 사진 올리기(STEP1) →
 *       유형 5종으로 문제 만들기(STEP2~3) → 저장(STEP3) → GAME-007 그림+문제 정답(STEP4) →
 *       폰 화면(위 그림/아래 문제) → 방탈출 잠긴 문 그림+문제 +100점 → 테스트 세트 삭제
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8163/younggo-academy/').replace(/\/?$/, '/');
const OUT = process.env.OUT || '/workspace/handoffs/🖼️-플레이온-그림책-교재-업로드-그림-문제-게임-출제-구현/captures';
const SAMPLE_IMG = process.env.SAMPLE_IMG || '/workspace/handoffs/🖼️-플레이온-그림책-교재-업로드-그림-문제-게임-출제-구현/assets/picturebook-rainy-day.jpg';
const SAMPLE_PDF = process.env.SAMPLE_PDF || '/workspace/handoffs/🖼️-플레이온-그림책-교재-업로드-그림-문제-게임-출제-구현/assets/picturebook-2pages.pdf';
const PIN = process.env.HQ_PIN || '88587113';
const CB = process.env.CB || ''; // GitHub Pages CDN 캐시를 피하려고 index.html 주소에 붙인다
const appUrl = (hash = '') => `${BASE}${CB ? `?cb=${encodeURIComponent(CB)}` : ''}${hash}`;
const TAG = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
fs.mkdirSync(OUT, { recursive: true });

const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const report = { base: BASE, started: new Date().toISOString(), checks: [], failures: [], consoleErrors: [], shots: {} };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};
const shot = async (page, name, fullPage = false) => {
  const file = path.join(OUT, `picturebook-${name}-${TAG}.png`);
  await page.screenshot({ path: file, fullPage });
  report.shots[name] = file;
  return file;
};

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote', '--renderer-process-limit=1'],
});
const ctx = await browser.newContext({ viewport: { width: 1360, height: 1100 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.setDefaultTimeout(45000);
page.on('pageerror', (e) => report.consoleErrors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|401|403|permission|FirebaseError/i.test(m.text())) {
    report.consoleErrors.push(m.text().slice(0, 240));
  }
});
page.on('dialog', (d) => d.accept().catch(() => {}));

async function switchRole(roleLabel = '학원 원장') {
  // 라이브(Firestore)에서는 첫 화면이 '실서버에 연결하는 중…' 뒤에 뜬다 — 넉넉히 기다린다
  await page.goto(appUrl(''), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const badge = page.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
  if (await badge.count()) {
    await badge.click();
    await page.waitForTimeout(900);
    const pinInput = page.getByTestId('hq-pin-input').last();
    if (await pinInput.count()) {
      await pinInput.fill(PIN);
      await page.getByTestId('hq-pin-submit').last().click();
      await page.waitForTimeout(2500);
    }
    const roleBtn = page.locator('button', { hasText: roleLabel }).first();
    if (await roleBtn.count()) {
      await roleBtn.click();
      await page.waitForTimeout(3000);
    }
  }
  await page.goto(appUrl('#/academy/question-upload'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
}

try {
  /* ───────── 0) 원장 역할 · 문제 업로드 화면 ───────── */
  await switchRole('학원 원장');
  const pageReady = await page.getByTestId('question-upload-page').count();
  check('원장 역할로 문제 업로드 화면 진입', pageReady > 0, page.url());
  if (!pageReady) throw new Error('question-upload-page 없음 — 역할/라우트 확인 필요');

  const tabBtn = page.getByTestId('question-tab-picture');
  check('그림책·교재 탭 버튼 있음', (await tabBtn.count()) > 0);
  await tabBtn.click();
  await page.waitForSelector('[data-testid="picture-wizard"]');
  await page.waitForSelector('[data-testid="picture-dropzone"]');
  const notice = await page.getByTestId('picture-dropzone').innerText();
  check('저작권 안내 1줄 표시', /저작권은 원저작자에게/.test(notice), notice.split('\n').find((l) => l.includes('저작권')) || '');
  check('문제 유형 5종 체크박스', (await page.locator('[data-testid="picture-type-list"] input[type="checkbox"]').count()) === 5);
  const cameraBtn = page.getByTestId('picture-camera-button');
  const cameraInput = page.getByTestId('picture-camera-input');
  const camCapture = await cameraInput.getAttribute('capture').catch(() => null);
  check('📷 카메라로 바로 찍기 버튼 + capture 환경', (await cameraBtn.count()) > 0 && camCapture === 'environment', `capture=${camCapture}`);
  await shot(page, 'step1-dropzone');

  /* ───────── 1) STEP 1 — 사진 올리기 ───────── */
  await page.setInputFiles('[data-testid="picture-file-input"]', SAMPLE_IMG);
  await page.waitForSelector('[data-testid="picture-page-list"]', { timeout: 30000 });
  const pageCount = await page.locator('[data-testid="picture-page-list"] > div').count();
  const firstImg = await page.locator('[data-testid="picture-page-list"] img').first().getAttribute('src');
  check('사진 1장이 그림으로 담김', pageCount === 1 && /^data:image\/(webp|jpeg)/.test(firstImg || ''), (firstImg || '').slice(0, 40));
  const imgBytes = Math.round(((firstImg || '').length * 3) / 4 / 1024);
  check('업로드 그림이 800px·압축으로 저장됨(≤260KB)', imgBytes > 0 && imgBytes <= 260, `${imgBytes}KB`);
  await page.getByTestId('picture-label-0').fill('umbrella');
  await shot(page, 'step1-uploaded');

  /* ───────── 1b) PDF 1~3쪽 렌더 확인 (저장하지 않고 페이지만 확인) ───────── */
  await page.setInputFiles('[data-testid="picture-file-input"]', SAMPLE_PDF);
  await page.waitForTimeout(9000);
  const pagesAfterPdf = await page.locator('[data-testid="picture-page-list"] > div').count();
  check('PDF 2쪽이 그림으로 렌더됨', pagesAfterPdf === 3, `그림 ${pagesAfterPdf}장 (사진 1 + PDF 2)`);
  for (let i = pagesAfterPdf - 1; i >= 1; i -= 1) {
    await page.locator('[data-testid="picture-page-list"] > div').nth(i).locator('button[aria-label="이 그림 빼기"]').click();
    await page.waitForTimeout(300);
  }
  const pagesLeft = await page.locator('[data-testid="picture-page-list"] > div').count();
  check('PDF 임시 페이지 정리(사진 1장만 남김)', pagesLeft === 1, `남은 그림 ${pagesLeft}장`);

  /* ───────── 2) STEP 2~3 — 유형 5종으로 문제 만들기 ───────── */
  const typeCount = await page.locator('[data-testid^="picture-type-"] input[type="checkbox"]:checked').count();
  check('유형 5종 기본 선택', typeCount === 5, `${typeCount}종 선택`);
  await page.getByTestId('picture-generate').click();
  await page.waitForSelector('[data-testid="picture-ai-info"]', { timeout: 120000 });
  await page.waitForTimeout(1200);
  const aiInfo = await page.getByTestId('picture-ai-info').innerText();
  const itemCount = await page.locator('[data-testid="picture-item-list"] > div').count();
  check('선택한 유형으로 문항 생성', itemCount >= 3, `${itemCount}문항 · ${aiInfo.replace(/\s+/g, ' ').slice(0, 120)}`);
  report.aiInfo = aiInfo.replace(/\s+/g, ' ');
  await shot(page, 'step2-generated', true);

  /* 빈 정답(AI 폴백 틀)은 검증을 위해 채운다 — 실제 선생님은 화면에서 직접 고친다 */
  const fillPlan = { picture_word: 'umbrella', choice: 'umbrella', blank: 'umbrella', order: 'The girl has an umbrella', speak: 'It is raining outside' };
  for (let i = 0; i < itemCount; i += 1) {
    const answerBox = page.getByTestId(`picture-answer-${i}`);
    const current = await answerBox.inputValue();
    const typeText = await page.getByTestId(`picture-item-${i}`).innerText();
    const type = /그림 보고 단어/.test(typeText) ? 'picture_word'
      : /4지선다/.test(typeText) ? 'choice'
        : /빈칸/.test(typeText) ? 'blank'
          : /어순|순서 배열/.test(typeText) ? 'order' : 'speak';
    if (!current.trim()) {
      const promptBox = page.getByTestId(`picture-prompt-${i}`);
      if (type === 'blank') {
        const prompt = await promptBox.inputValue();
        if (!prompt.includes('___')) await promptBox.fill('The girl has an ___.');
      }
      await answerBox.fill(fillPlan[type]);
      await page.waitForTimeout(250);
    }
    // 4지선다·그림단어는 보기가 2개 이상 필요 — 검증용 보기를 채운다(실제 화면에서는 선생님이 직접 채움)
    if (type === 'picture_word' || type === 'choice' || type === 'blank') {
      const fillers = ['hat', 'bag', 'boots'];
      const addBtn = page.getByTestId(`picture-item-${i}`).locator('button', { hasText: '보기 추가' });
      for (let guard = 0; guard < 4; guard += 1) {
        if (await page.getByTestId(`picture-option-${i}-3`).count()) break;
        if (!(await addBtn.count())) break;
        await addBtn.click();
        await page.waitForTimeout(180);
      }
      for (let oi = 1; oi <= 3; oi += 1) {
        const opt = page.getByTestId(`picture-option-${i}-${oi}`);
        if (!(await opt.count())) continue;
        if (!(await opt.inputValue()).trim()) { await opt.fill(fillers[oi - 1]); await page.waitForTimeout(120); }
      }
      await page.waitForTimeout(150);
    }
  }
  const invalidLeft = await page.locator('[data-testid="picture-item-list"]').innerText();
  check('모든 문항에 정답·보기 채워짐(저장 조건)', !/보기를 2개 이상|정답이 비어|정답이 보기 안에/.test(invalidLeft), '');

  /* ───────── 3) STEP 3 — 세트 저장 ───────── */
  await page.getByTestId('picture-set-title').fill(`검수용 그림책 세트 ${TAG}`);
  await page.getByTestId('picture-save').click();
  await page.waitForSelector('[data-testid="picture-saved-badge"]', { timeout: 60000 });
  const savedBadge = await page.getByTestId('picture-saved-badge').innerText();
  check('그림 문제 세트 저장', /저장됨/.test(savedBadge), savedBadge);
  const escapeHref = await page.getByTestId('picture-open-escape').getAttribute('href');
  const setId = (escapeHref || '').match(/set=([^&\s]+)/)?.[1] || '';
  check('저장된 세트 id 확보', !!setId, setId);
  await shot(page, 'step3-saved', true);

  /* 세트 내용(정답)은 이 기기 캐시에서 읽는다 — 채점 확인용 */
  const setData = await page.evaluate((id) => {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith('playon_question_sets_v1:')) continue;
      try {
        const rows = JSON.parse(localStorage.getItem(key) || '[]');
        const found = (rows || []).find((row) => String(row.id) === String(id));
        if (found) return found;
      } catch (e) { /* noop */ }
    }
    return null;
  }, setId);
  const packed = !!setData && (setData.images || []).length > 0
    && (setData.items || []).every((i) => !i.imageUrl && !!i.imageRef);
  check('세트가 기기에도 저장(그림은 세트당 1번 · imageRef)', packed, setData ? `${(setData.items || []).length}문항 · 그림 ${(setData.images || []).length}장` : '없음');
  report.setId = setId;

  /* Firestore 실서버에 실제로 저장됐는지 확인 (로컬 모드면 404) */
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/playon-academy/databases/(default)/documents/AcademyQuestionSet/${setId}`);
    if (res.ok) {
      const doc = await res.json();
      const f = doc.fields || {};
      const items = (f.items?.arrayValue?.values || []).length;
      const images = (f.images?.arrayValue?.values || []).length;
      const itemHasInlineImage = (f.items?.arrayValue?.values || []).some((v) => v?.mapValue?.fields?.imageUrl);
      const refs = (f.items?.arrayValue?.values || []).filter((v) => v?.mapValue?.fields?.imageRef).length;
      report.firestore = { exists: true, items, images, itemHasInlineImage, refs };
      check('Firestore 실서버에 세트 저장(그림은 images[] 로 1번)', items > 0 && images > 0 && !itemHasInlineImage && refs === items, `문항 ${items} · 그림 ${images}장 · imageRef ${refs}`);
    } else {
      report.firestore = { exists: false, status: res.status };
      check('Firestore 실서버에 세트 저장', false, `HTTP ${res.status} (로컬 저장 모드일 수 있음)`);
    }
  } catch (e) {
    check('Firestore 실서버에 세트 저장', false, e?.message || 'REST 확인 실패');
  }

  /* ───────── 4) STEP 4 — 게임 화면(그림+문제) ───────── */
  const gameHref = `${BASE}#/academy/games/play/GAME-007?set=${setId}`;
  await page.goto(appUrl(`#/academy/games/play/GAME-007?set=${setId}`), { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="game-question-image"]', { timeout: 40000 });
  const gameImgOk = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="game-question-image"]');
    return img ? { w: img.naturalWidth, h: img.naturalHeight, src: (img.getAttribute('src') || '').slice(0, 30) } : null;
  });
  check('게임 화면에 교재 그림 표시', !!gameImgOk && gameImgOk.w > 100, JSON.stringify(gameImgOk));
  const gamePrompt = await page.locator('[data-testid="game-question-image"]').locator('xpath=../..').innerText();
  check('그림과 문제가 함께 표시', /그림/.test(gamePrompt) && gamePrompt.length > 10, gamePrompt.replace(/\s+/g, ' ').slice(0, 90));
  /* ───────── 4b) 폰 화면 — 위 그림 / 아래 문제 ───────── */
  // 같은 페이지의 화면 크기만 폰으로 바꾼다 — 저장된 세트(브라우저 저장소)를 그대로 유지해야 한다
  await page.setViewportSize({ width: 390, height: 844 });
  // 주소를 살짝 바꿔 새로 열어야 앞 문제의 '정답' 표시가 남지 않는다
  await page.goto(appUrl(`#/academy/games/play/GAME-007?set=${setId}&v=m`), { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="game-question-image"]', { timeout: 40000 });
  await page.waitForTimeout(800);
  const layout = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="game-question-image"]');
    const r = img.getBoundingClientRect();
    const fig = document.querySelector('[data-testid="game-question-figure"]');
    const card = document.querySelector('[data-testid="game-question-image"]').closest('.rounded-xl');
    return {
      imgTop: Math.round(r.top),
      imgWidth: Math.round(r.width),
      figBottom: Math.round(fig.getBoundingClientRect().bottom),
      cardTop: card ? Math.round(card.getBoundingClientRect().top) : 0,
      vw: window.innerWidth,
    };
  });
  check('폰: 그림이 화면 폭에 맞게 위쪽에 표시(위 그림 / 아래 문제)', layout.imgWidth >= 280 && layout.imgTop <= layout.figBottom, JSON.stringify(layout));
  const mShot = path.join(OUT, `picturebook-step4-mobile-${TAG}.png`);
  await page.screenshot({ path: mShot, fullPage: true });
  report.shots['step4-mobile'] = mShot;
  await page.setViewportSize({ width: 1360, height: 1100 });

  const firstPictureItem = (setData?.items || []).find((item) => item.imageUrl || item.imageRef);  // 캐시에는 imageRef 로 들어 있다
  const wantAnswer = String(firstPictureItem?.answer || '').trim();
  check('첫 그림 문항 정답 확인', !!wantAnswer, wantAnswer);
  const optionBtn = page.locator('button', { hasText: new RegExp(`^${wantAnswer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first();
  if (await optionBtn.count()) {
    await optionBtn.click();
  } else {
    await page.getByText(wantAnswer, { exact: true }).first().click();
  }
  await page.waitForSelector('text=정답!', { timeout: 15000 });
  const feedback = await page.locator('text=정답!').first().innerText();
  check('그림 문제 정답 처리(즉시 채점)', /정답/.test(feedback), feedback);
  await shot(page, 'step4-game-correct', true);

  /* ───────── 4c) 학생 포털 화면 — 같은 그림+문제 ───────── */
  await switchRole('학생');
  const studentUrl = appUrl(`#/student/games/GAME-007?set=${setId}`);
  await page.goto(studentUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const studentOk = await page.evaluate(() => ({
    hash: location.hash,
    hasImg: !!document.querySelector('[data-testid="game-question-image"]'),
    text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 120),
  }));
  check('학생 포털에서도 그림+문제 표시', studentOk.hasImg, `${studentOk.hash} · ${studentOk.text.slice(0, 70)}`);
  if (studentOk.hasImg) {
    const sShot = path.join(OUT, `picturebook-step4-student-${TAG}.png`);
    await page.screenshot({ path: sShot, fullPage: true });
    report.shots['step4-student'] = sShot;
  }
  await switchRole('학원 원장');

  /* ───────── 5) 방탈출 — 잠긴 문에 그림+문제 · 정답 +100점 ───────── */
  await page.goto(appUrl(`#/escape?set=${setId}`), { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-set-summary"]', { timeout: 40000 });
  const setSummary = await page.getByTestId('escape-set-summary').innerText();
  check('방탈출 로비에 우리 세트 적용', setSummary.length > 5, setSummary.replace(/\s+/g, ' ').slice(0, 90));
  await page.getByTestId('escape-solo-start').click();
  await page.waitForFunction(() => window.playonEscape && window.playonEscape.state().screen === 'play', null, { timeout: 30000 });
  await page.waitForTimeout(600);

  async function walkToDoor() {
    for (let attempt = 0; attempt < 14; attempt += 1) {
      const moved = await page.evaluate(async () => {
        const st = window.playonEscape;
        const doors = st.level().doors || [];
        const cur = st.state();
        const openIds = cur.open || [];
        const target = doors.find((d) => !openIds.includes(d.id));
        if (!target) return false;
        for (let i = 0; i < 400; i += 1) {
          const now = st.state();
          if (now.quiz) return true;
          const dir = st.nextStep({ x: target.x, y: target.y });
          if (!dir) return false;
          st.move(dir);
          await new Promise((r) => setTimeout(r, 25));
        }
        return false;
      });
      if (moved) return true;
      await page.waitForTimeout(400);
    }
    return false;
  }
  const doorReached = await walkToDoor();
  await page.waitForTimeout(700);
  const quizState = await page.evaluate(() => {
    const q = window.playonEscape.state().quiz;
    if (!q) return null;
    return { answer: q.answer, prompt: q.prompt, hasImage: !!q.image, type: q.type || 'choice', imageLabel: q.imageLabel || '', options: q.options || [] };
  });
  check('방탈출 잠긴 문에서 문제가 열림', doorReached && !!quizState, quizState ? quizState.prompt?.slice(0, 60) : '문 못 찾음');
  if (quizState) {
    const escapeImg = await page.locator('[data-testid="escape-quiz-image"]').count();
    check('방탈출 문 문제에 교재 그림 표시', escapeImg > 0 && quizState.hasImage, `image=${quizState.hasImage} label=${quizState.imageLabel}`);
    await shot(page, 'step5-escape-quiz');
    const before = await page.evaluate(() => window.playonEscape.state().score);
    let answered = false;
    if (quizState.type === 'typing') {
      await page.getByTestId('escape-quiz-typing-input').fill(String(quizState.answer));
      await page.getByTestId('escape-quiz-submit').click();
      answered = true;
    } else if (quizState.type === 'order') {
      const words = String(quizState.answer).split(' ');
      for (const word of words) {
        const chip = page.locator('[data-testid="escape-quiz-order-chip"]', { hasText: new RegExp(`^${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first();
        if (await chip.count()) await chip.click();
        await page.waitForTimeout(120);
      }
      await page.getByTestId('escape-quiz-submit').click();
      answered = true;
    } else {
      const idx = (quizState.options || []).findIndex((o) => String(o) === String(quizState.answer));
      if (idx >= 0) { await page.getByTestId(`escape-quiz-option-${idx}`).click(); answered = true; }
    }
    await page.waitForTimeout(1400);
    const after = await page.evaluate(() => window.playonEscape.state().score);
    const resultText = await page.getByTestId('escape-quiz-feedback').innerText().catch(() => '');
    check('방탈출 정답 → 점수 즉시 +100', answered && after - before === 100, `${quizState.type} · ${before} → ${after} · ${resultText.replace(/\s+/g, ' ').slice(0, 60)}`);
    await shot(page, 'step5-escape-correct');
  }

  /* ───────── 6) 테스트 세트 정리 ───────── */
  await page.goto(appUrl('#/academy/question-upload'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.getByTestId('question-tab-picture').click();
  await page.waitForTimeout(1200);
  const row = page.locator('[data-testid="picture-set-list"] li', { hasText: `검수용 그림책 세트 ${TAG}` }).first();
  if (await row.count()) {
    await row.locator('button', { hasText: '삭제' }).click();
    await page.waitForTimeout(2500);
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.getByTestId('question-tab-picture').click();
  await page.waitForTimeout(1200);
  const stillThere = await page.locator('[data-testid="picture-set-list"] li', { hasText: `검수용 그림책 세트 ${TAG}` }).count();
  check('테스트 세트 삭제 정리', stillThere === 0, `남은 테스트 세트 ${stillThere}건`);
  try {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/playon-academy/databases/(default)/documents/AcademyQuestionSet/${setId}`);
    if (report.firestore?.exists) {
      check('Firestore 문서도 삭제됨', res.status === 404, `HTTP ${res.status}`);
    }
  } catch (e) { /* noop */ }
} catch (e) {
  check('검증 스크립트 완주', false, e?.message || String(e));
  try { await shot(page, 'error', true); } catch (err) { /* noop */ }
} finally {
  report.finished = new Date().toISOString();
  report.consoleErrors = report.consoleErrors.slice(0, 12);
  fs.writeFileSync(path.join(OUT, `verify-picturebook-${TAG}.json`), JSON.stringify(report, null, 2));
  console.log(`\n결과: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} 통과 · 실패 ${report.failures.length}`);
  if (report.failures.length) console.log(report.failures.join('\n'));
  if (report.consoleErrors.length) console.log('콘솔 오류:', report.consoleErrors.slice(0, 5).join(' | '));
  await browser.close();
}
