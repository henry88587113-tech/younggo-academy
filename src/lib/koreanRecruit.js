/**
 * koreanRecruit.js (lib) — 2027년 1년 과정 모집 신청의 화면 쪽 도우미
 *
 *  · 서버 함수(korean_apply · korean_applications) 호출
 *  · 신청자 표를 CSV 로 (원장이 엑셀에서 바로 열 수 있게 BOM 포함)
 *  · 반·성별·상태 라벨
 *
 * 저장은 서버(Firestore KoreanApplication)가 원본이다. 이 파일은 화면 문구와 CSV 만 만든다.
 */
import { base44 } from '@/api/base44Client';
import { KOREAN_RECRUIT, recruitStatusMeta } from '@/data/koreanRecruit2027.js';
import {
  CSV_COLUMNS, applicationsToCsv, formatAppliedAt, genderLabel, statusLabel,
} from '@/lib/koreanApplicationsCsv.js';

export {
  CSV_COLUMNS, applicationsToCsv, formatAppliedAt, genderLabel, statusLabel,
};

async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return { success: false, error_code: 'INVOKE-FAILED', error_message: e?.message || '요청에 실패했습니다.' };
  }
}

/** 반별 신청 인원 (공개) */
export const korean_recruitCounts = (academyCode = 'koreanclick') =>
  invoke('korean_apply', { action: 'counts', academy_code: academyCode });

/** 수강 신청서 제출 */
export const korean_applySubmit = (payload) => invoke('korean_apply', { action: 'submit', ...payload });

/** 신청자 목록 — scope 'academy' (원장) | 'hq' (본사) */
export const korean_listApplications = ({ scope = 'academy', academyCode = 'koreanclick' } = {}) =>
  invoke('korean_applications', { action: 'list', scope, academy_code: academyCode });

/** 신청 상태 바꾸기 — received | approved | waiting */
export const korean_setApplicationStatus = ({ id, status, scope = 'academy', academyCode = 'koreanclick' }) =>
  invoke('korean_applications', { action: 'status', id, status, scope, academy_code: academyCode });

/** 신청서 삭제 (원장·본사) */
export const korean_deleteApplication = ({ id, scope = 'academy', academyCode = 'koreanclick' }) =>
  invoke('korean_applications', { action: 'delete', id, scope, academy_code: academyCode });

/* ------------------------------------------------------------------ */
/* 표시 도우미                                                         */
/* ------------------------------------------------------------------ */

export function classLabel(classId) {
  return (KOREAN_RECRUIT.classes[String(classId || '')] || KOREAN_RECRUIT.classes.beginner).label;
}

export function classTimeLabel(classId) {
  return (KOREAN_RECRUIT.classes[String(classId || '')] || KOREAN_RECRUIT.classes.beginner).time_label;
}

export function statusMeta(statusId) {
  return recruitStatusMeta(statusId);
}

/** 5영역 점수 요약 — "시제 80 · 의문문 60 …" (표시용) */
export function domainsSummary(domains, labels = {}) {
  if (!domains || typeof domains !== 'object') return '';
  return Object.entries(domains)
    .map(([id, value]) => `${labels[id] || id} ${Math.round(Number(value) || 0)}`)
    .join(' · ');
}

/** CSV 파일 내려받기 (브라우저) */
export function downloadCsv(filename, csv) {
  if (typeof document === 'undefined') return false;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
