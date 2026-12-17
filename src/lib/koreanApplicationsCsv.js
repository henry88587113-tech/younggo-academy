/**
 * koreanApplicationsCsv.js — 2027 신청자 목록 → CSV (순수 함수)
 *
 * 화면(lib/koreanRecruit.js)과 qa-gate 가 같이 쓴다. 브라우저·Firebase 에 기대지 않는다.
 *  · 엑셀에서 한글이 깨지지 않게 BOM 을 붙이고 줄바꿈은 CRLF.
 *  · 쉼표·따옴표·줄바꿈이 든 값은 따옴표로 감싼다.
 *  · =, +, -, @ 로 시작하는 값은 엑셀 수식으로 읽히지 않게 앞에 ' 를 붙인다.
 */
import { KOREAN_RECRUIT, recruitStatusMeta } from '../data/koreanRecruit2027.js';

export const CSV_COLUMNS = [
  { key: 'application_no', label: '신청번호' },
  { key: 'name', label: '이름' },
  { key: 'class_label', label: '반' },
  { key: 'class_time', label: '수업 시간' },
  { key: 'nationality', label: '국적' },
  { key: 'gender', label: '성별' },
  { key: 'phone', label: '전화번호' },
  { key: 'whatsapp', label: '왓츠앱(닉네임/번호)' },
  { key: 'email', label: '이메일' },
  { key: 'level_score', label: '레벨점수' },
  { key: 'status', label: '상태' },
  { key: 'applied_at', label: '신청일시' },
  { key: 'source', label: '경로' },
];

export function genderLabel(genderId) {
  return (KOREAN_RECRUIT.genders.find((g) => g.id === genderId) || {}).label || '-';
}

export function statusLabel(statusId) {
  return recruitStatusMeta(statusId).label;
}

/** 신청 일시 — 한국 시간으로 (예: 2026. 12. 17. 18:40) */
export function formatAppliedAt(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * 신청자 목록 → CSV 문자열 (BOM 포함, CRLF)
 * @param {Array<object>} rows 서버가 준 신청서 목록
 */
export function applicationsToCsv(rows = []) {
  const lines = [];
  lines.push(CSV_COLUMNS.map((c) => csvCell(c.label)).join(','));
  for (const row of rows || []) {
    lines.push(CSV_COLUMNS.map((c) => {
      let value = row[c.key];
      if (c.key === 'gender') value = genderLabel(row.gender);
      if (c.key === 'status') value = statusLabel(row.status);
      if (c.key === 'applied_at') value = formatAppliedAt(row.applied_at);
      if (c.key === 'source') value = row.source === 'direct' ? '바로 신청' : '레벨테스트 후';
      return csvCell(value);
    }).join(','));
  }
  return `\ufeff${lines.join('\r\n')}\r\n`;
}
