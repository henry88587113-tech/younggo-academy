/**
 * koreanPrint.js — 학생증 · 수료증을 '인쇄/이미지(SVG) 저장'할 수 있는 문서로 만든다.
 *
 * 화면(React)과 별도로 순수 문자열 SVG 를 만드는 이유
 *  · 인쇄 창은 앱 화면(메뉴·버튼) 없이 서류만 깨끗하게 나와야 한다.
 *  · SVG 파일은 그대로 이미지로 저장·전송할 수 있고, 확대해도 깨지지 않는다.
 *  · 바코드(Code128)·QR 모듈을 직접 그리므로 인터넷이 없어도 서류가 완성된다.
 */
import { code128Modules } from './barcode128.js';
import { qrMatrix } from './qrEncode.js';
import { KOREAN_ISSUER, KOREAN_ISSUER_EN, verifyUrl } from './koreanCredentials.js';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function barcodeRects(value, { x, y, height, moduleWidth = 1.5 }) {
  let modules = '';
  try { modules = code128Modules(String(value || '')); } catch { return ''; }
  let out = '';
  let cursor = 0;
  while (cursor < modules.length) {
    if (modules[cursor] !== '1') { cursor += 1; continue; }
    let run = 0;
    while (cursor + run < modules.length && modules[cursor + run] === '1') run += 1;
    out += `<rect x="${(x + cursor * moduleWidth).toFixed(2)}" y="${y}" width="${(run * moduleWidth).toFixed(2)}" height="${height}" fill="#111827"/>`;
    cursor += run;
  }
  return out;
}

function qrRects(value, { x, y, size, margin = 2 }) {
  let matrix;
  try { matrix = qrMatrix(String(value || ''), { ec: 'M' }); } catch { return ''; }
  const dim = matrix.size + margin * 2;
  const unit = size / dim;
  let out = `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#FFFFFF"/>`;
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!matrix.modules[row][col]) continue;
      out += `<rect x="${(x + (col + margin) * unit).toFixed(2)}" y="${(y + (row + margin) * unit).toFixed(2)}" width="${unit.toFixed(2)}" height="${unit.toFixed(2)}" fill="#111827"/>`;
    }
  }
  return out;
}

function sealSvg({ x, y, size = 120, color = '#C0392B' }) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2 - 4;
  return `
    <g transform="rotate(-7 ${cx} ${cy})" stroke="${color}" fill="${color}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="none" stroke-width="1.3"/>
      <text x="${cx}" y="${cy + size * 0.09}" text-anchor="middle" font-size="${size * 0.2}" font-weight="800" stroke="none" font-family="'Noto Sans KR','Malgun Gothic',sans-serif">직인</text>
      <text x="${cx}" y="${cy + size * 0.28}" text-anchor="middle" font-size="${size * 0.075}" stroke="none" font-family="'Noto Sans KR','Malgun Gothic',sans-serif" letter-spacing="1">KOREANCLICK</text>
    </g>`;
}

const FONT = "'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
const MONO = "ui-monospace, Menlo, monospace";

function dateText(iso) {
  try {
    return new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return String(iso || '');
  }
}

/** 학생증 SVG (640 × 400) */
export function buildCardSvg(row, origin) {
  const previewTag = row.preview
    ? `<g opacity="0.9"><rect x="200" y="150" width="240" height="52" rx="8" fill="#FFF1F2" stroke="#F43F5E"/><text x="320" y="184" text-anchor="middle" font-size="22" font-weight="800" fill="#E11D48" font-family="${FONT}">미리보기 · PREVIEW</text></g>`
    : '';
  const qrValue = verifyUrl(row, origin);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400" font-family="${FONT}">
    <rect width="640" height="400" rx="18" fill="#FFFFFF" stroke="#E5E7EB"/>
    <rect width="640" height="86" rx="18" fill="#B4232A"/>
    <rect y="68" width="640" height="18" fill="#B4232A"/>
    <text x="28" y="38" font-size="22" font-weight="800" fill="#FFFFFF">코리언클릭 국제교육원</text>
    <text x="28" y="60" font-size="10.5" fill="#FFFFFFCC" letter-spacing="1.6">KOREANCLICK INTERNATIONAL EDUCATION CENTER</text>
    <text x="612" y="40" text-anchor="end" font-size="16" font-weight="800" fill="#FFFFFF">학생증</text>
    <text x="612" y="58" text-anchor="end" font-size="9" fill="#FFFFFFCC" letter-spacing="1.4">STUDENT ID</text>

    <text x="28" y="134" font-size="10" fill="#94A3B8" letter-spacing="1.4">NAME</text>
    <text x="28" y="164" font-size="30" font-weight="800" fill="#0F172A">${esc(row.name)}</text>
    <text x="28" y="192" font-size="11" fill="#64748B">${esc(row.nationality || '-')} · ${esc(row.level === 'intermediate' ? '중급반 Intermediate' : '초급반 Beginner')}</text>

    <text x="340" y="134" font-size="10" fill="#94A3B8" letter-spacing="1.4">SCORE</text>
    <text x="340" y="172" font-size="34" font-weight="800" fill="#B4232A">${esc(row.score)}<tspan font-size="14" fill="#64748B"> 점</tspan></text>
    <text x="340" y="192" font-size="10" fill="#64748B">레벨테스트 ${esc(row.levelScore)}점 · 게임 최고 ${esc(row.gameBest)}점</text>

    <text x="28" y="238" font-size="10" fill="#94A3B8" letter-spacing="1.4">ISSUE NO.</text>
    <text x="28" y="258" font-size="14" font-weight="700" fill="#0F172A" font-family="${MONO}">${esc(row.number)}</text>
    <text x="340" y="238" font-size="10" fill="#94A3B8" letter-spacing="1.4">ISSUED BY</text>
    <text x="340" y="258" font-size="13" font-weight="700" fill="#0F172A">${esc(KOREAN_ISSUER)}</text>
    <text x="340" y="274" font-size="9" fill="#94A3B8">${esc(KOREAN_ISSUER_EN)} · ${esc(dateText(row.issuedAt))}</text>

    <g>${barcodeRects(row.number, { x: 28, y: 292, height: 44, moduleWidth: 1.45 })}</g>
    <text x="28" y="352" font-size="9.5" fill="#475569" font-family="${MONO}" letter-spacing="1.2">${esc(row.number)}</text>
    <text x="28" y="372" font-size="9" fill="#94A3B8">QR을 스캔하면 발급 진위를 확인할 수 있습니다.</text>

    <g>${qrRects(qrValue, { x: 500, y: 286, size: 92 })}</g>
    <text x="500" y="392" font-size="8" fill="#94A3B8">VERIFY</text>
    ${sealSvg({ x: 518, y: 116, size: 96 })}
    ${previewTag}
  </svg>`;
}

/** 수료증 SVG (1123 × 794 · A4 가로 비율) */
export function buildCertificateSvg(row, origin) {
  const previewTag = row.preview
    ? `<rect x="380" y="330" width="360" height="64" rx="10" fill="#FFF1F2" stroke="#F43F5E"/><text x="560" y="372" text-anchor="middle" font-size="26" font-weight="800" fill="#E11D48" font-family="${FONT}">미리보기 · PREVIEW</text>`
    : '';
  const qrValue = verifyUrl(row, origin);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1123" height="794" viewBox="0 0 1123 794" font-family="${FONT}">
    <rect width="1123" height="794" fill="#FFFDFB"/>
    <rect x="24" y="24" width="1075" height="746" fill="none" stroke="#B4232A" stroke-width="3"/>
    <rect x="38" y="38" width="1047" height="718" fill="none" stroke="#B4232A" stroke-width="1"/>
    <text x="561" y="128" text-anchor="middle" font-size="20" font-weight="700" fill="#B4232A" letter-spacing="4">코리언클릭 국제교육원</text>
    <text x="561" y="150" text-anchor="middle" font-size="10" fill="#94A3B8" letter-spacing="2.4">KOREANCLICK INTERNATIONAL EDUCATION CENTER</text>
    <text x="561" y="228" text-anchor="middle" font-size="58" font-weight="800" fill="#0F172A">수 료 증</text>
    <text x="561" y="258" text-anchor="middle" font-size="13" fill="#64748B" letter-spacing="4">CERTIFICATE OF COMPLETION</text>

    <text x="561" y="330" text-anchor="middle" font-size="14" fill="#475569">성명 (Name)</text>
    <text x="561" y="368" text-anchor="middle" font-size="34" font-weight="800" fill="#0F172A">${esc(row.name)}</text>
    <line x1="391" y1="382" x2="731" y2="382" stroke="#CBD5E1"/>
    <text x="561" y="408" text-anchor="middle" font-size="11" fill="#64748B">국적 ${esc(row.nationality || '-')} · ${esc(row.level === 'intermediate' ? '중급반' : '초급반')} · 레벨테스트 ${esc(row.levelScore)}점</text>

    <text x="561" y="470" text-anchor="middle" font-size="16" fill="#334155">위 사람은 코리언클릭 국제교육원 <tspan font-weight="700">1년 과정</tspan>을 성실히 이수하여</text>
    <text x="561" y="500" text-anchor="middle" font-size="16" fill="#334155">이 수료증을 수여합니다.</text>
    <text x="561" y="524" text-anchor="middle" font-size="10" fill="#94A3B8">This certifies that the above student has completed the one-year Korean course.</text>

    <text x="561" y="582" text-anchor="middle" font-size="12" fill="#475569">${esc(dateText(row.completedAt || row.issuedAt))}</text>
    <text x="561" y="606" text-anchor="middle" font-size="11" fill="#94A3B8">발급번호 ${esc(row.number)} · 누적 학습 ${esc(row.studyMinutes)}분 · 수료 단원 ${esc(row.unitsDone)}개</text>

    <text x="150" y="700" text-anchor="middle" font-size="12" font-weight="700" fill="#0F172A">${esc(KOREAN_ISSUER)}</text>
    <text x="150" y="722" text-anchor="middle" font-size="10" fill="#64748B">원장 (Director)</text>
    <line x1="60" y1="736" x2="240" y2="736" stroke="#CBD5E1"/>

    <g>${sealSvg({ x: 836, y: 620, size: 140 })}</g>
    <g>${qrRects(qrValue, { x: 966, y: 62, size: 96 })}</g>
    <text x="1014" y="172" text-anchor="middle" font-size="8" fill="#94A3B8">SCAN TO VERIFY</text>
    <g>${barcodeRects(row.number, { x: 400, y: 646, height: 34, moduleWidth: 1.15 })}</g>
    ${previewTag}
  </svg>`;
}

/** 인쇄용 HTML — 서류만 깨끗하게 인쇄/PDF 저장 */
export function credentialHtml(kind, row, origin) {
  const svg = kind === 'certificate' ? buildCertificateSvg(row, origin) : buildCardSvg(row, origin);
  const title = kind === 'certificate' ? `수료증 ${row.number}` : `학생증 ${row.number}`;
  const size = kind === 'certificate' ? 'landscape' : 'portrait';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title>
    <style>
      @page { size: A4 ${size}; margin: 10mm; }
      html,body { margin:0; padding:0; background:#fff; }
      .wrap { display:flex; align-items:center; justify-content:center; padding:12mm; }
      svg { width:100%; height:auto; max-height:100vh; }
    </style></head><body><div class="wrap">${svg}</div>
    <script>window.onload = () => { setTimeout(() => { try { window.print(); } catch (e) {} }, 250); };</script>
    </body></html>`;
}

/** 새 창에서 인쇄 (팝업이 막히면 false) */
export function openPrintDocument(kind, row, origin) {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=980,height=760');
  if (!win) return false;
  win.document.open();
  win.document.write(credentialHtml(kind, row, origin));
  win.document.close();
  return true;
}

/** SVG 파일 내려받기 */
export function downloadCredentialSvg(kind, row, origin) {
  if (typeof window === 'undefined') return false;
  const svg = kind === 'certificate' ? buildCertificateSvg(row, origin) : buildCardSvg(row, origin);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${kind === 'certificate' ? 'koreanclick-certificate' : 'koreanclick-studentcard'}-${row.number}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return true;
}
