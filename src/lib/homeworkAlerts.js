import { base44 } from '@/api/base44Client';

/**
 * homeworkAlerts.js — 게임 숙제 이력/미완료 알림 클라이언트 헬퍼.
 *
 * - 학생: 알림창 데이터(homework_getStudentAlerts) · 읽음 처리
 * - 원장/관리자: 학원 미완료 현황(homework_listAcademyIncomplete) · 앱 알림 등록
 * - 안내 문구(카톡·문자 복사용)는 학부모/학생에게 바로 보낼 수 있는 문장으로 만든다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

export const getStudentHomeworkAlerts = () => invoke('homework_getStudentAlerts', {});
export const ackHomeworkReminders = () => invoke('homework_ackReminders', {});
export const listAcademyHomeworkIncomplete = (payload) =>
  invoke('homework_listAcademyIncomplete', payload || {});
export const sendHomeworkReminder = (payload) => invoke('homework_sendReminder', payload);

export const HOMEWORK_STATUS = {
  OVERDUE: { label: '지연', tone: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
  DUE_SOON: { label: '오늘 마감', tone: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  IN_PROGRESS: { label: '진행중', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  NOT_STARTED: { label: '시작 전', tone: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  COMPLETE: { label: '완료', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
};

export function statusMeta(status) {
  return HOMEWORK_STATUS[status] || HOMEWORK_STATUS.NOT_STARTED;
}

/** 마감 시각을 "오늘 23:59" / "12/11 23:59" 형태로 */
export function formatDueAt(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '-';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `오늘 ${hh}:${mm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

export function formatOverdue(days) {
  if (!days || days <= 0) return '';
  return `${days}일 지연`;
}

/**
 * 학부모/학생에게 보낼 게임 숙제 안내 문구 (복사 → 카톡·문자).
 * row: homework_listAcademyIncomplete 의 학생 row
 */
export function buildReminderMessage({ academyName, studentName, className, row, dateLabel }) {
  const lines = [];
  lines.push(`[${academyName || '학원'}] 게임 숙제 안내 · ${dateLabel || '오늘'}`);
  lines.push('');
  lines.push(`${studentName || row?.student_name || '학생'}${className || row?.class_name ? ` (${className || row?.class_name})` : ''}`);
  const missing = row?.missing || [];
  if (missing.length === 0) {
    lines.push('· 미완료 게임 숙제가 없습니다. 오늘 학습을 모두 마쳤어요!');
  } else {
    lines.push(`· 미완료 게임 숙제 ${missing.length}건`);
    for (const m of missing.slice(0, 3)) {
      const games = (m.missing_game_names || m.items?.filter((i) => !i.completed).map((i) => i.game_name || i.game_code) || []).slice(0, 3);
      const tag = m.status === 'OVERDUE' ? `지연 ${m.overdue_days}일` : m.status === 'DUE_SOON' ? '오늘 마감' : '진행중';
      lines.push(`  - ${m.title}(${tag}) : ${games.join(', ') || '게임 학습'}`);
    }
    if (missing.length > 3) lines.push(`  - 외 ${missing.length - 3}건`);
  }
  lines.push('');
  lines.push('학생 앱 > 게임 숙제에서 남은 게임을 바로 시작할 수 있어요.');
  lines.push('10분이면 끝나요. 오늘 안에 마치면 출석도 자동으로 인정됩니다.');
  return lines.join('\n');
}

/** 같은 문구를 여러 학생에게 보낼 때 공통 안내 (전체 알림) */
export function buildClassReminderMessage({ academyName, count, dateLabel }) {
  return [
    `[${academyName || '학원'}] 게임 숙제 안내 · ${dateLabel || '오늘'}`,
    '',
    `미완료 게임 숙제가 있는 학생이 ${count}명 있습니다.`,
    '학생 앱 알림창에서 남은 게임을 확인하고 바로 시작해 주세요.',
    '10분이면 끝나요. 오늘 안에 마치면 출석도 자동으로 인정됩니다.',
  ].join('\n');
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* fallback below */
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch (e) {
    return false;
  }
}
