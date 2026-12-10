/**
 * absenceLink.js — 학부모 1초 결석 사유 응답 링크 (클라이언트용)
 *
 * 링크 형식: {사이트주소}/#/p/absence?code={학원코드}&student={학생id}&date={YYYY-MM-DD}
 * 서버 함수(attendance_issueMakeupMission)가 만드는 링크와 같은 규칙을 쓴다.
 * (src/server/shared/absenceReply.ts 와 동일 로직 — 학부모 안내 문구와 화면 링크가 어긋나지 않게 유지)
 */

const FALLBACK_BASE = 'https://henry88587113-tech.github.io/younggo-academy/';

export function publicSiteBase() {
  try {
    if (typeof window === 'undefined' || !window.location) return FALLBACK_BASE;
    const origin = window.location.origin;
    if (!origin || origin === 'null') return FALLBACK_BASE;
    let base = window.location.pathname || '/';
    base = base.replace(/index\.html$/, '');
    if (!base.endsWith('/')) base += '/';
    return `${origin}${base}`;
  } catch (e) {
    return FALLBACK_BASE;
  }
}

export function buildAbsenceReplyLink({ academyCode, studentId, date }) {
  const params = new URLSearchParams({
    code: String(academyCode || ''),
    student: String(studentId || ''),
    date: String(date || ''),
  });
  return `${publicSiteBase()}#/p/absence?${params.toString()}`;
}

export const ABSENCE_REASON_OPTIONS = [
  { code: 'SICK', label: '아픔/병원', emoji: '🤒', hint: '몸이 아프거나 병원에 다녀왔어요' },
  { code: 'FAMILY', label: '가족 일정', emoji: '🚗', hint: '가족 일정·여행이 있었어요' },
  { code: 'OTHER', label: '타 일정/기타', emoji: '📚', hint: '학원 외 다른 일정이 있었어요' },
];

export function absenceReasonLabel(code) {
  const found = ABSENCE_REASON_OPTIONS.find((r) => r.code === code);
  return found ? `${found.emoji} ${found.label}` : code || '';
}
