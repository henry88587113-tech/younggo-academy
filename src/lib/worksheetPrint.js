/**
 * worksheetPrint.js — A4 인쇄용 시험지 + 정답·해설지 HTML 만들기.
 *
 * · 브라우저 인쇄(@page A4)로 그대로 PDF 저장이 된다. 라이브러리(jspdf 등) 없이 0원.
 * · 미리보기(iframe)와 실제 인쇄가 '같은 HTML'을 쓰므로 화면과 종이가 어긋나지 않는다.
 * · QR 코드는 시험지 오른쪽 위 구석에 들어가고, 스캔하면 학생 복습게임이 열린다.
 */
import { qrSvg } from './qrEncode.js';

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** [[①:is]] → 밑줄 + 번호, 줄바꿈 → <br> */
function richText(text) {
  const escaped = esc(text);
  return escaped
    .replace(/\[\[([^\]:]{1,6}):([^\]]+)\]\]/g, (_m, label, word) => `<u><b>${label}</b>${word}</u>`)
    .replace(/\n/g, '<br>');
}

function optionsBlock(item) {
  const opts = item.options || [];
  const labels = ['①', '②', '③', '④', '⑤'];
  if (item.typeId === 'grammar' || item.typeId === 'insert') {
    // 어법·삽입은 보기가 ①②③… 기호 자체라 한 줄로 붙여 쓴다
    return `<div class="opts inline">${opts.map((o, i) => `<span>${esc(o)}</span>`).join('')}</div>`;
  }
  return `<div class="opts">${opts
    .map((o, i) => `<div class="opt"><span class="ol">${labels[i] || i + 1}</span><span>${esc(o)}</span></div>`)
    .join('')}</div>`;
}

function matchBlock(item) {
  const pairs = item.pairs || [];
  const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
  const rightRaw = item.right || pairs.map((p, i) => ({ letter: letters[i], ko: p.ko }));
  const right = [...rightRaw].sort((a, b) => String(a.letter).localeCompare(String(b.letter)));
  const leftRows = pairs
    .map((p, i) => `<div class="mrow"><span class="ln">${i + 1}</span><span class="en">${esc(p.en)}</span></div>`)
    .join('');
  const rightRows = right
    .map((r) => `<div class="mrow"><span class="lt">${esc(r.letter)}</span><span>${esc(r.ko)}</span></div>`)
    .join('');
  return `<div class="match2"><div class="mcol">${leftRows}</div><div class="mcol">${rightRows}</div></div>
  <p class="answerline">답: ${pairs.map((_, i) => `${i + 1} - ( )`).join('   ')}</p>`;
}

function orderBlock(item) {
  return `<div class="wordbox">${(item.words || []).map((w) => `<span class="chip">${esc(w)}</span>`).join('')}</div>
  <p class="answerline">정답: ________________________________________________________________</p>`;
}

function spellBlock(item) {
  return `<div class="spellhint">${esc(item.hint || '')}</div>
  <p class="answerline">정답: ______________________</p>`;
}

function itemBlock(item, index) {
  const typeChip = item.typeLabel ? `<span class="chip-type">${esc(item.typeLabel)}</span>` : '';
  const given = item.given ? `<div class="given"><b>[주어진 문장]</b> ${esc(item.given)}</div>` : '';
  const passage = item.passage ? `<div class="passage">${richText(item.passage)}</div>` : '';
  let body = '';
  if (item.kind === 'match') body = matchBlock(item);
  else if (item.kind === 'order') body = orderBlock(item);
  else if (item.kind === 'spell') body = spellBlock(item);
  else body = optionsBlock(item);
  return `<section class="item">
    <div class="q-head"><span class="num">${index + 1}</span>${typeChip}</div>
    <p class="q-prompt">${richText(item.prompt)}</p>
    ${given}
    ${passage}
    ${body}
  </section>`;
}

function answerText(item) {
  if (item.kind === 'match') return item.answer || (item.pairs || []).map((p, i) => `${i + 1}-${(item.right || [])[i]?.letter || ''}`).join(', ');
  if (item.kind === 'order' || item.kind === 'spell') return item.answer || '';
  const labels = ['①', '②', '③', '④', '⑤'];
  return `${labels[item.answerIndex] || item.answerIndex + 1} ${item.options?.[item.answerIndex] || ''}`;
}

function answersBlock(items) {
  return items
    .map((item, i) => `<li><span class="anum">${i + 1}</span><span class="ans">${esc(answerText(item))}</span>
      ${item.explanation ? `<span class="expl">${esc(item.explanation)}</span>` : ''}</li>`)
    .join('');
}

/**
 * @param {{
 *   academyName?: string, title?: string, dateLabel?: string, className?: string,
 *   items: Array, qrUrl?: string, qrCaption?: string, showAnswers?: boolean, headerNote?: string,
 * }} config
 */
export function buildWorksheetHtml(config) {
  const {
    academyName = '플레이온 영어학원',
    title = '영어 시험지',
    dateLabel = '',
    className = '',
    items = [],
    qrUrl = '',
    qrCaption = '폰으로 찍으면 복습 게임',
    showAnswers = true,
    headerNote = '',
  } = config;

  const qr = qrUrl ? qrSvg(qrUrl, { ec: 'M', margin: 1 }) : '';
  const total = items.length;

  const style = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, -apple-system, sans-serif;
    color: #0f172a; background: #e2e8f0; -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .sheet {
    width: 210mm; min-height: 297mm; padding: 14mm 13mm 16mm; margin: 0 auto 12px; background: #fff;
    box-shadow: 0 6px 24px rgba(15, 23, 42, .18); position: relative; font-size: 10.4pt; line-height: 1.55;
  }
  .head { display: flex; justify-content: space-between; gap: 8mm; border-bottom: 2px solid #0f172a; padding-bottom: 3mm; }
  .head-left { flex: 1; min-width: 0; }
  .academy { font-size: 12pt; font-weight: 800; letter-spacing: -.2px; }
  .title { font-size: 16pt; font-weight: 800; margin: 1.5mm 0 1mm; letter-spacing: -.4px; }
  .meta { font-size: 8.6pt; color: #475569; display: flex; gap: 3mm; flex-wrap: wrap; }
  .qr-box { text-align: center; width: 46mm; flex: 0 0 46mm; }
  .qr-box svg { width: 44mm; height: 44mm; display: block; margin: 0 auto; }
  .qr-cap { font-size: 7.2pt; color: #334155; margin-top: 1mm; line-height: 1.3; font-weight: 600; }
  .idline { display: flex; gap: 5mm; font-size: 9.6pt; margin: 3mm 0 2mm; }
  .idline span { flex: 1; border-bottom: 1px solid #94a3b8; padding-bottom: .5mm; }
  .idline .score { flex: 0 0 34mm; }
  .item { margin: 0 0 5.2mm; page-break-inside: avoid; break-inside: avoid; }
  .q-head { display: flex; align-items: center; gap: 1.6mm; }
  .num { display: inline-flex; align-items: center; justify-content: center; width: 6.2mm; height: 6.2mm; border-radius: 2mm; background: #0f172a; color: #fff; font-size: 9pt; font-weight: 800; }
  .chip-type { font-size: 7.4pt; color: #475569; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 99px; padding: .3mm 2mm; }
  .q-prompt { margin: 1.4mm 0 1.6mm; font-weight: 600; }
  .passage { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #94a3b8; border-radius: 1.5mm; padding: 2.6mm 3mm; margin: 0 0 2mm; font-size: 10pt; line-height: 1.62; text-align: justify; }
  .given { background: #fff7ed; border: 1px dashed #fdba74; border-radius: 1.5mm; padding: 2mm 3mm; margin: 0 0 2mm; font-size: 9.8pt; }
  .opts { display: grid; gap: 1mm; }
  .opts.inline { display: flex; gap: 6mm; font-size: 11pt; }
  .opt { display: flex; gap: 2mm; }
  .ol { color: #334155; font-weight: 700; flex: 0 0 5mm; }
  .wordbox { display: flex; flex-wrap: wrap; gap: 1.6mm; margin: 1mm 0 2mm; }
  .chip { border: 1px solid #cbd5e1; border-radius: 1.2mm; padding: .8mm 2.2mm; font-size: 9.6pt; background: #fff; }
  .answerline { margin: 1mm 0 0; font-size: 9pt; color: #64748b; }
  .spellhint { font-family: "Courier New", monospace; font-size: 14pt; letter-spacing: 2px; margin: 1mm 0; }
  .match2 { display: flex; gap: 10mm; font-size: 10pt; }
  .mcol { flex: 1; min-width: 0; }
  .mrow { display: flex; align-items: center; gap: 2.4mm; min-height: 6.4mm; padding: .5mm 0; border-bottom: 1px dotted #e2e8f0; }
  .mrow .ln, .mrow .lt { flex: 0 0 5mm; color: #64748b; font-weight: 700; }
  .mrow .en { font-weight: 600; }
  .answers { page-break-before: always; break-before: page; }
  .answers h2 { font-size: 14pt; margin: 0 0 3mm; border-bottom: 2px solid #0f172a; padding-bottom: 2mm; }
  .answers ol { list-style: none; padding: 0; margin: 0; }
  .answers li { display: flex; gap: 2.5mm; padding: 1.6mm 0; border-bottom: 1px dashed #e2e8f0; font-size: 9.8pt; }
  .answers .anum { flex: 0 0 6mm; font-weight: 800; color: #0f172a; }
  .answers .ans { flex: 0 0 46mm; font-weight: 700; }
  .answers .expl { color: #475569; }
  .foot { position: absolute; bottom: 7mm; left: 13mm; right: 13mm; display: flex; justify-content: space-between; font-size: 7.4pt; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 1.5mm; }
  ${headerNote ? '.note { font-size: 8.4pt; color: #b45309; margin-top: 1mm; }' : ''}
  @page { size: A4; margin: 12mm 10mm; }
  @media print {
    body { background: #fff; }
    .sheet { width: auto; min-height: 0; padding: 0; margin: 0; box-shadow: none; }
    .foot { position: static; margin-top: 6mm; }
    .qr-box svg { width: 42mm; height: 42mm; }
  }
  `;

  const head = `
  <div class="head">
    <div class="head-left">
      <div class="academy">${esc(academyName || '플레이온 영어학원')}</div>
      <div class="title">${esc(title)}</div>
      <div class="meta">
        ${dateLabel ? `<span>${esc(dateLabel)}</span>` : ''}
        ${className ? `<span>${esc(className)}</span>` : ''}
        <span>문항 ${total}개 · 100점</span>
      </div>
      ${headerNote ? `<div class="note">${esc(headerNote)}</div>` : ''}
    </div>
    ${qr ? `<div class="qr-box">${qr}<div class="qr-cap">${esc(qrCaption)}</div></div>` : ''}
  </div>
  <div class="idline">
    <span>학년/반</span><span>이름</span><span class="score">점수 &nbsp;/&nbsp; 100</span>
  </div>`;

  const itemsHtml = items.map((item, i) => itemBlock(item, i)).join('');

  const answerHtml = showAnswers
    ? `<div class="answers"><h2>정답 및 해설</h2><ol>${answersBlock(items)}</ol></div>`
    : '';

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8" />
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>${style}</style></head>
<body>
  <div class="sheet">
    ${head}
    ${itemsHtml}
    <div class="foot"><span>${esc(academyName || '')} · ${esc(title)}</span><span>PLAYON 시험지 생성기</span></div>
  </div>
  ${answerHtml ? `<div class="sheet">${answerHtml}</div>` : ''}
</body></html>`;
}
