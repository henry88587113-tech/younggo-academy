import { chromium } from "playwright";
const BASE = "https://henry88587113-tech.github.io/younggo-academy";
const browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.CHROME || "/workspace/tools/pw-chromium/chrome-linux/chrome" });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" })).newPage();
await page.goto(`${BASE}/?v=${Date.now()}#/`, { waitUntil: "commit", timeout: 90000 });
await page.waitForTimeout(12000);
await page.locator('[data-testid="public-demo-card-GAME-003"]').first().click().catch(() => {});
await page.waitForTimeout(1200);
await page.getByRole("button", { name: /문항 체험 시작/ }).first().click().catch(() => {});
await page.waitForTimeout(3000);
const info = await page.evaluate(() => {
  const opt = document.querySelector('[data-testid="game-option-0"]');
  const chain = [];
  let el = opt;
  while (el && chain.length < 8) { chain.push(el.className); el = el.parentElement; }
  const cs = opt ? getComputedStyle(opt) : null;
  const dlg = document.querySelector('[data-testid="demo-trial-dialog"]');
  return {
    hasOption: !!opt,
    chain,
    optBox: opt ? opt.getBoundingClientRect().height : null,
    optStyle: cs ? { minH: cs.minHeight, pad: cs.padding, fs: cs.fontSize } : null,
    gridCols: opt ? getComputedStyle(opt.parentElement).gridTemplateColumns : null,
    dlgScroll: dlg ? { s: dlg.scrollHeight, c: dlg.clientHeight } : null,
    sheet: (document.styleSheets ? [...document.styleSheets].map((s) => s.href).filter(Boolean) : []),
  };
});
console.log(JSON.stringify(info, null, 2));
await page.screenshot({ path: "/workspace/younggo-academy/captures-muse1217/demo-quiz.png" });
await browser.close();
