/**
 * absenceReply (shared)
 * 학부모 1초 결석 사유 응답 — 공통 상수/검증/링크 생성.
 *
 * 원칙:
 *   - 학부모는 로그인 없이 링크만 눌러 사유를 남긴다 (통신비 0원 · 앱 설치 0).
 *   - 사유는 3가지 버튼으로 고정한다 (자유 입력은 선택 메모로만).
 *   - 학원 코드(academy_code)는 공개 정보이므로 링크에 그대로 넣는다.
 *     학생 id 는 추측 불가능한 24자리 hex 이며, 링크는 원장님이 학부모에게만 보낸다.
 */

export const ABSENCE_MEMO_MAX = 200;

export const ABSENCE_REASON_OPTIONS = [
  { code: 'SICK', label: '아픔/병원', emoji: '🤒', hint: '몸이 아프거나 병원에 다녀왔어요' },
  { code: 'FAMILY', label: '가족 일정', emoji: '🚗', hint: '가족 일정·여행이 있었어요' },
  { code: 'OTHER', label: '타 일정/기타', emoji: '📚', hint: '학원 외 다른 일정이 있었어요' },
];

export function absenceReasonMeta(code) {
  return ABSENCE_REASON_OPTIONS.find((r) => r.code === code) || null;
}

export function todayInSeoul() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = f.formatToParts(new Date());
    let y = '';
    let m = '';
    let d = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') d = p.value;
    }
    return `${y}-${m}-${d}`;
  } catch (e) {
    const n = new Date();
    const pad = (v) => String(v).padStart(2, '0');
    return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
  }
}

export function isValidAbsenceDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === value;
}

export function daysBetween(fromDate, toDate) {
  const a = new Date(`${fromDate}T00:00:00Z`).getTime();
  const b = new Date(`${toDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function koreanDateLabel(date, today) {
  if (!isValidAbsenceDate(date)) return '';
  const todayKey = today || todayInSeoul();
  const diff = daysBetween(date, todayKey);
  if (diff === 0) return '오늘';
  if (diff === 1) return '어제';
  const [, m, d] = date.split('-');
  return `${Number(m)}월 ${Number(d)}일`;
}

/**
 * 공개 사이트 기본 주소.
 * 로컬(브라우저) 실행 환경에서는 현재 위치에서 유도해
 * GitHub Pages 기본 주소와 개인 도메인 모두에서 링크가 맞게 만들어진다.
 */
export function publicSiteBase() {
  const FALLBACK = 'https://henry88587113-tech.github.io/younggo-academy/';
  try {
    if (typeof window === 'undefined' || !window.location) return FALLBACK;
    const origin = window.location.origin;
    if (!origin || origin === 'null') return FALLBACK;
    let base = window.location.pathname || '/';
    base = base.replace(/index\.html$/, '');
    if (!base.endsWith('/')) base += '/';
    return `${origin}${base}`;
  } catch (e) {
    return FALLBACK;
  }
}

/** 학부모 1초 응답 링크 — 예) https://.../#/p/absence?code=ACE-ENG&student=stu_x&date=2026-12-10 */
export function buildAbsenceReplyLink({ academyCode, studentId, date }) {
  const params = new URLSearchParams({
    code: String(academyCode || ''),
    student: String(studentId || ''),
    date: String(date || ''),
  });
  return `${publicSiteBase()}#/p/absence?${params.toString()}`;
}
