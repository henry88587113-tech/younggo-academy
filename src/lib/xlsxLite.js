/**
 * xlsxLite.js — 엑셀(.xlsx) 파일을 표(string[][])로 읽는 작은 해석기
 *
 * 성헌님 지시(2026-12-16): "교사가 엑셀 파일을 그대로 올리면 되게."
 * 외부 라이브러리(SheetJS 등)를 더 넣지 않으려고 .xlsx 의 속만 직접 읽는다.
 *  · .xlsx = ZIP(압축) + XML  → ZIP 중앙 디렉터리를 읽고, 브라우저의 DecompressionStream 으로 푼다.
 *  · 첫 번째 시트만 읽는다. (문제 목록은 보통 한 시트에 있다 — 화면에도 그렇게 안내)
 *  · 서식·수식 계산은 하지 않는다. 화면에 보이는 글자(공유 문자열·인라인 문자열·숫자)만 읽는다.
 */

const SIG_EOCD = 0x06054b50;
const SIG_CD = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

function u16(view, offset) {
  return view.getUint16(offset, true);
}
function u32(view, offset) {
  return view.getUint32(offset, true);
}

function decodeName(bytes) {
  try {
    return new TextDecoder('utf-8').decode(bytes);
  } catch (e) {
    return '';
  }
}

/** ZIP 중앙 디렉터리 → [{ name, method, offset, compressedSize }] */
export function readZipEntries(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minStart = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= minStart; i -= 1) {
    if (u32(view, i) === SIG_EOCD) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('엑셀(ZIP) 파일이 아니에요.');
  const count = u16(view, eocd + 10);
  let offset = u32(view, eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n += 1) {
    if (offset + 46 > bytes.length || u32(view, offset) !== SIG_CD) break;
    const method = u16(view, offset + 10);
    const compressedSize = u32(view, offset + 20);
    const nameLength = u16(view, offset + 28);
    const extraLength = u16(view, offset + 30);
    const commentLength = u16(view, offset + 32);
    const localOffset = u32(view, offset + 42);
    const name = decodeName(bytes.subarray(offset + 46, offset + 46 + nameLength));
    entries.push({ name, method, compressedSize, offset: localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('이 브라우저에서는 엑셀 파일을 읽을 수 없어요. CSV로 저장해서 올려 주세요.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const out = await new Response(stream).arrayBuffer();
  return new Uint8Array(out);
}

/** ZIP 항목 하나의 압축을 풀어 문자열로 */
export async function readZipText(buffer, entry) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = entry.offset;
  if (u32(view, offset) !== SIG_LOCAL) throw new Error('엑셀 파일 안쪽 구조를 읽지 못했어요.');
  const nameLength = u16(view, offset + 26);
  const extraLength = u16(view, offset + 28);
  const start = offset + 30 + nameLength + extraLength;
  const raw = bytes.subarray(start, start + entry.compressedSize);
  let data;
  if (entry.method === 0) data = raw;
  else if (entry.method === 8) data = await inflateRaw(raw);
  else throw new Error('지원하지 않는 압축 방식이에요. CSV로 저장해서 올려 주세요.');
  return new TextDecoder('utf-8').decode(data);
}

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXmlText(text) {
  return String(text == null ? '' : text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch (e) { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(Number(dec)); } catch (e) { return ''; }
    })
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => XML_ENTITIES[name] || '')
    .replace(/_x([0-9A-F]{4})_/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/** sharedStrings.xml → 문자열 배열 (<si> 안의 <t> 를 이어 붙인다) */
export function parseSharedStrings(xml) {
  const out = [];
  const items = String(xml || '').match(/<si\b[^>]*>[\s\S]*?<\/si>|<si\b[^>]*\/>/g) || [];
  for (const si of items) {
    const texts = si.match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || [];
    out.push(texts.map((t) => decodeXmlText(t.replace(/^<t\b[^>]*>/, '').replace(/<\/t>$/, ''))).join(''));
  }
  return out;
}

function columnIndex(ref) {
  const letters = String(ref || '').match(/^[A-Z]+/i);
  if (!letters) return -1;
  let index = 0;
  for (const ch of letters[0].toUpperCase()) {
    index = index * 26 + (ch.charCodeAt(0) - 64);
  }
  return index - 1;
}

/** sheet1.xml → 표 */
export function parseSheetXml(xml, shared = []) {
  const table = [];
  const rows = String(xml || '').match(/<row\b[^>]*>[\s\S]*?<\/row>/g) || [];
  for (const rowXml of rows) {
    const row = [];
    const cells = rowXml.match(/<c\b[^>]*>[\s\S]*?<\/c>|<c\b[^>]*\/>/g) || [];
    for (const cell of cells) {
      const attr = (cell.match(/^<c\b([^>]*)>/) || [])[1] || '';
      const refMatch = attr.match(/\br="([A-Z]+\d+)"/i);
      const typeMatch = attr.match(/\bt="([^"]+)"/);
      const target = refMatch ? columnIndex(refMatch[1]) : row.length;
      const type = typeMatch ? typeMatch[1] : '';
      let value = '';
      if (type === 's') {
        const v = (cell.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = shared[Number(v)] || '';
      } else if (type === 'inlineStr') {
        const is = (cell.match(/<is>([\s\S]*?)<\/is>/) || [])[1] || '';
        const texts = is.match(/<t\b[^>]*>[\s\S]*?<\/t>/g) || [];
        value = texts.map((t) => decodeXmlText(t.replace(/^<t\b[^>]*>/, '').replace(/<\/t>$/, ''))).join('');
      } else {
        const v = (cell.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = v == null ? '' : decodeXmlText(v);
      }
      const index = target >= 0 ? target : row.length;
      while (row.length < index) row.push('');
      row[index] = String(value == null ? '' : value).trim();
    }
    table.push(row);
  }
  return table;
}

/**
 * .xlsx 파일(ArrayBuffer/Uint8Array) → 표(string[][])
 * @returns {Promise<{table: string[][], sheetName: string}>}
 */
export async function readXlsxTable(buffer) {
  const entries = readZipEntries(buffer);
  const sharedEntry = entries.find((e) => /(^|\/)sharedStrings\.xml$/i.test(e.name));
  const shared = sharedEntry ? parseSharedStrings(await readZipText(buffer, sharedEntry)) : [];
  const sheets = entries.filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name));
  if (!sheets.length) throw new Error('엑셀에서 시트를 찾지 못했어요. CSV로 저장해서 올려 주세요.');
  sheets.sort((a, b) => {
    const na = Number((a.name.match(/sheet(\d+)\.xml$/i) || [])[1] || 0);
    const nb = Number((b.name.match(/sheet(\d+)\.xml$/i) || [])[1] || 0);
    return na - nb;
  });
  const first = sheets[0];
  const table = parseSheetXml(await readZipText(buffer, first), shared);
  return { table, sheetName: first.name };
}

/** 표에 실제로 값이 있는 행이 몇 개인지 (빈 파일 안내용) */
export function countFilledRows(table) {
  return (table || []).filter((row) => (row || []).some((c) => String(c == null ? '' : c).trim())).length;
}
