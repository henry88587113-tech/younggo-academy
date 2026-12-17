/**
 * barcode128.js — 학생증·수료증용 Code 128B 바코드 (외부 라이브러리 0개)
 *
 * 왜 직접 만드나
 *  · 학생증은 인쇄·이미지 저장이 되어야 하고, 학원에 인터넷이 잠깐 끊겨도 그려져야 한다.
 *  · qrEncode.js 와 같은 이유로 npm 의존성을 늘리지 않는다.
 *
 * 방식: Code 128 (ISO/IEC 15417) · 코드셋 B(ASCII 32~126) · 시작 B(104) · 체크섬 mod 103 · 정지(106)
 *  - 각 심볼은 6개 막대/공백 폭(11모듈), 정지 심볼만 7개(13모듈).
 *  - 값 표는 ZXing Code128Reader 의 CODE_PATTERNS 와 같은 표준 표다.
 */

/** 값 0~106 의 폭 패턴 (막대·공백 교대, 첫 요소는 막대) */
export const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export const CODE128_START_B = 104;
export const CODE128_STOP = 106;

/** 문자 → 코드셋 B 값 (32~126). 그 밖의 문자는 지원하지 않는다. */
export function code128Values(text) {
  const chars = String(text || '');
  const values = [];
  for (const ch of chars) {
    const code = ch.codePointAt(0);
    if (code < 32 || code > 126) throw new Error(`Code128B 로 만들 수 없는 문자: ${ch}`);
    values.push(code - 32);
  }
  const checksum = (CODE128_START_B + values.reduce((sum, v, i) => sum + v * (i + 1), 0)) % 103;
  return [CODE128_START_B, ...values, checksum, CODE128_STOP];
}

/** 값 목록 → 모듈 문자열('1'=막대, '0'=공백) */
export function code128Modules(text) {
  const values = code128Values(text);
  let out = '';
  for (const value of values) {
    const pattern = CODE128_PATTERNS[value];
    if (!pattern) throw new Error(`Code128 패턴 없음: ${value}`);
    for (let i = 0; i < pattern.length; i += 1) {
      out += (i % 2 === 0 ? '1' : '0').repeat(Number(pattern[i]));
    }
  }
  return out;
}

/**
 * SVG 바코드 문자열
 * @param {string} text
 * @param {{height?:number, moduleWidth?:number, quiet?:number, color?:string, background?:string, showText?:boolean}} [opts]
 */
export function barcodeSvg(text, opts = {}) {
  const height = Number(opts.height) || 44;
  const quiet = Number(opts.quiet) || 10;
  const modules = code128Modules(text);
  /*
   * 모듈 폭 자동 계산 — 발급번호가 길어지면(KCC-2026-XXXXXXXX-P) 1.6px 로는 400px 를 넘어
   * 학생증 흰 박스 밖으로 삐져나간다. 카드 폭(약 280px) 안에 들어오게 줄이고, 너무 얇아지지 않게 0.9px 하한.
   */
  const autoModule = Math.min(1.6, Math.max(0.9, 280 / (modules.length + quiet * 2)));
  const moduleWidth = Number(opts.moduleWidth) || autoModule;
  const color = opts.color || '#111827';
  const background = opts.background || '#FFFFFF';
  const showText = opts.showText !== false;
  const width = Math.round((modules.length + quiet * 2) * moduleWidth);
  const textHeight = showText ? 13 : 0;
  let bars = '';
  let x = quiet;
  for (let i = 0; i < modules.length; i += 1) {
    if (modules[i] !== '1') { x += 1; continue; }
    let run = 0;
    while (i + run < modules.length && modules[i + run] === '1') run += 1;
    bars += `<rect x="${(x * moduleWidth).toFixed(2)}" y="0" width="${(run * moduleWidth).toFixed(2)}" height="${height}" fill="${color}"/>`;
    x += run;
    i += run - 1;
  }
  const label = showText
    ? `<text x="${width / 2}" y="${height + 11}" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="10" letter-spacing="1.6" fill="${color}">${String(text).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + textHeight}" viewBox="0 0 ${width} ${height + textHeight}" role="img" aria-label="barcode ${text}"><rect width="100%" height="100%" fill="${background}"/>${bars}${label}</svg>`;
}

/** 자체 점검 — 모듈 수가 규격(11×심볼 + 13)과 같은지 */
export function barcodeSelfCheck(text) {
  const values = code128Values(text);
  const modules = code128Modules(text);
  const expected = (values.length - 1) * 11 + 13;
  return { values, modules: modules.length, expected, ok: modules.length === expected };
}
