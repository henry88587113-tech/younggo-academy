import { chromium } from 'playwright';
const BASE = process.env.BASE;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await page.goto(`${BASE}/#/a/ACE-ENG`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
const t = await page.locator('body').innerText();
for (const g of ['카드 뒤집기','시간 제한 퀴즈','동의어 찾기','문맥에 맞는 단어 찾기','문장 패턴 바꾸기','모의고사','따라 말하기','단어 빠르게 맞추기','영어 단어 타이핑']) {
  console.log((t.includes(g)?'OK  ':'MISS'), g);
}
console.log('length', t.length);
await browser.close();
