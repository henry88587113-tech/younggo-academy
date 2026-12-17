/**
 * koreanRecruit2027.js — 코리언클릭 국제교육원 '2027년 1년 과정' 모집 조건
 *
 * 성헌님 확정(2026-12-17)
 *  · 모집 기간: 2026년 12월 17일(오늘) ~ 2027년 1월 2일 (KST)
 *  · 수업: 매주 목요일, 주 1회 1시간 (Zoom 라이브 · AI 자동 수업 + 게임)
 *      1타임 초급반 20:00 ~ 21:00 (KST) · 정원 20명
 *      2타임 중급반 21:00 ~ 22:00 (KST) · 정원 20명
 *  · 신청은 3분 입학진단(레벨테스트) 뒤에 이어지고, 진단을 이미 본 학생은 바로 신청할 수 있다.
 *
 * 이 파일은 화면·서버 함수·qa-gate 가 함께 읽는다. (모집 조건은 여기 한 곳만 고친다)
 * 시각 비교는 모두 KST(+09:00) 기준 ISO 문자열이다 — 방문자가 어느 시간대에 있든 같게 계산된다.
 */

export const KOREAN_RECRUIT = {
  id: '2027',
  cohort: '2027',
  label: '2027년 1년 과정',
  label_en: '2027 one-year course',
  title: '2027년 코리언클릭 국제교육원 1년 과정',
  /** 모집 시작 — 2026년 12월 17일 00:00 (KST) */
  starts_at: '2026-12-17T00:00:00+09:00',
  /** 모집 마감 — 2027년 1월 2일 23:59 (KST) */
  ends_at: '2027-01-02T23:59:59+09:00',
  starts_label: '2026. 12. 17. (목)',
  ends_label: '2027. 1. 2. (토)',
  /** 반별 정원 */
  capacity: 20,
  /** 한 반 정원 (brief: 초급 20명 / 중급 20명) */
  capacity_per_class: 20,
  day: '매주 목요일',
  day_en: 'Every Thursday',
  minutes: 60,
  /** 반(레벨) 정의 — class_id 는 KOREAN_LEVELS 의 키와 같다 */
  classes: {
    beginner: {
      id: 'beginner',
      period: 1,
      period_label: '1타임',
      label: '초급반',
      label_en: 'Beginner',
      time_start: '20:00',
      time_end: '21:00',
      time_label: '20:00 ~ 21:00',
      color: '#0E7490',
      soft: '#ECFEFF',
      emoji: '🌱',
    },
    intermediate: {
      id: 'intermediate',
      period: 2,
      period_label: '2타임',
      label: '중급반',
      label_en: 'Intermediate',
      time_start: '21:00',
      time_end: '22:00',
      time_label: '21:00 ~ 22:00',
      color: '#B4232A',
      soft: '#FFF5F2',
      emoji: '🚀',
    },
  },
  genders: [
    { id: 'female', label: '여성', label_en: 'Female' },
    { id: 'male', label: '남성', label_en: 'Male' },
    { id: 'other', label: '기타', label_en: 'Other' },
  ],
  statuses: [
    { id: 'received', label: '접수', color: '#0F766E', soft: '#ECFDF5' },
    { id: 'approved', label: '승인', color: '#1D4ED8', soft: '#EFF6FF' },
    { id: 'waiting', label: '대기', color: '#B45309', soft: '#FFF7ED' },
  ],
};

export const KOREAN_RECRUIT_CLASS_IDS = ['beginner', 'intermediate'];

/** 지금이 모집 기간 안인가 (KST 기준) */
export function recruitStatus(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const start = new Date(KOREAN_RECRUIT.starts_at).getTime();
  const end = new Date(KOREAN_RECRUIT.ends_at).getTime();
  if (t < start) return 'before';
  if (t > end) return 'closed';
  return 'open';
}

export function isRecruitOpen(now = new Date()) {
  return recruitStatus(now) === 'open';
}

/**
 * 마감까지 남은 시간 — { open, days, hours, minutes, urgent }
 * urgent: 마지막 48시간 안 (빨간 배지)
 */
export function recruitCountdown(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const end = new Date(KOREAN_RECRUIT.ends_at).getTime();
  const status = recruitStatus(now);
  const left = Math.max(0, end - t);
  const days = Math.floor(left / 86400000);
  const hours = Math.floor((left % 86400000) / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  return {
    status,
    open: status === 'open',
    days,
    hours,
    minutes,
    urgent: status === 'open' && left <= 48 * 3600000,
  };
}

/** 모집 조건 한 줄 — "매주 목요일 · 1시간 · 초급 20명 / 중급 20명" */
export function recruitSummary() {
  return {
    day: KOREAN_RECRUIT.day,
    minutes: KOREAN_RECRUIT.minutes,
    capacity: KOREAN_RECRUIT.capacity_per_class,
    classes: KOREAN_RECRUIT_CLASS_IDS.map((id) => KOREAN_RECRUIT.classes[id]),
  };
}

/** 반 정보 (없는 id 는 초급) */
export function recruitClass(classId) {
  return KOREAN_RECRUIT.classes[String(classId || '')] || KOREAN_RECRUIT.classes.beginner;
}

export function recruitStatusMeta(statusId) {
  return KOREAN_RECRUIT.statuses.find((s) => s.id === String(statusId || '')) || KOREAN_RECRUIT.statuses[0];
}

/* ------------------------------------------------------------------ */
/* 신청서 값 검사 — 화면과 서버 함수가 같은 규칙을 쓴다               */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** 전화번호에서 숫자만 (wa.me 링크·표시용) */
export function digitsOnly(value) {
  return String(value || '').replace(/[^0-9]/g, '');
}

/** 전화번호 표시용 정리 — 숫자·+·하이픈·공백만, 24자 이내 */
export function cleanPhone(value) {
  return String(value || '').replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 24);
}

/**
 * WhatsApp → wa.me 링크. 번호처럼 보이면 숫자만 이어 붙이고,
 * 닉네임만 있으면 null 을 돌려준다(복사해서 쓰라고 화면이 안내한다).
 *  · 국가번호가 없고 010… (한국 휴대폰) 이면 82 를 붙인다.
 */
export function whatsappLink(value) {
  const digits = digitsOnly(value);
  if (digits.length < 8) return null;
  if (digits.length > 15) return `https://wa.me/${digits.slice(-15)}`;
  if (/^0[1-9][0-9]{8,9}$/.test(digits)) return `https://wa.me/82${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

/**
 * 신청서 검사 — { ok, errors: { 필드: 메시지 } }
 * 필드 이름은 Firestore 문서와 같다(name · nationality · phone · whatsapp · email · gender · class_id).
 */
export function validateApplication(input) {
  const errors = {};
  const name = String(input?.name || '').trim();
  const nationality = String(input?.nationality || '').trim();
  const phone = cleanPhone(input?.phone);
  const whatsapp = String(input?.whatsapp || '').trim();
  const email = String(input?.email || '').trim();
  const gender = String(input?.gender || '').trim();
  const classId = String(input?.class_id || '').trim();

  if (name.length < 1 || name.length > 20) errors.name = '이름을 1~20자로 입력해 주세요.';
  if (nationality.length < 1 || nationality.length > 40) errors.nationality = '국적을 입력해 주세요.';
  if (digitsOnly(phone).length < 6) errors.phone = '전화번호를 정확히 입력해 주세요. (숫자 6자리 이상)';
  if (whatsapp.length < 2 || whatsapp.length > 40) errors.whatsapp = '왓츠앱 닉네임 또는 번호를 입력해 주세요.';
  if (!EMAIL_RE.test(email) || email.length > 80) errors.email = '이메일 주소를 정확히 입력해 주세요.';
  if (!['female', 'male', 'other'].includes(gender)) errors.gender = '성별을 선택해 주세요.';
  if (!KOREAN_RECRUIT_CLASS_IDS.includes(classId)) errors.class_id = '반을 선택해 주세요.';

  return { ok: Object.keys(errors).length === 0, errors };
}

/** 5영역 점수표 정리 — { tense: 80, … } (0~100 정수) */
export function cleanDomains(domains) {
  const out = {};
  if (!domains || typeof domains !== 'object') return out;
  for (const [key, row] of Object.entries(domains)) {
    const value = typeof row === 'object' && row !== null ? row.score : row;
    const n = Math.round(Number(value));
    if (Number.isFinite(n)) out[String(key).slice(0, 20)] = Math.max(0, Math.min(100, n));
  }
  return out;
}
