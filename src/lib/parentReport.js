/**
 * 학부모 안내 문구 + 브라우저 알림(웹 푸시 시뮬레이션) 헬퍼.
 * 실제 문자/카톡 발송은 외부 연동 없이 "복사" 방식으로 처리한다.
 */

export function formatKoreanDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(value);
    return `${Number(m[2])}월 ${Number(m[3])}일`;
  }
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function todayLabel() {
  const d = new Date();
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

const STATUS_TEXT = {
  PRESENT_AUTO: '학습 완료 (자동 출석)',
  PRESENT_MANUAL: '출석 인정',
  EXCUSED: '공결',
  ABSENT: '결석',
  IN_PROGRESS: '학습 중',
  PENDING: '학습 전',
  NO_REQUIREMENT: '오늘 필수 학습 없음',
};

/**
 * 학생 1명 학부모 안심 리포트.
 * attendance / radar row 어느 쪽이 비어 있어도 읽을 수 있는 문장만 만든다.
 */
export function buildStudentReport({
  academyName,
  studentName,
  className,
  status,
  completed,
  required,
  weekSessions,
  weekAccuracy,
  signals,
  dateLabel,
}) {
  const lines = [];
  lines.push(`[${academyName || '학원'}] 학부모 안심 리포트 · ${dateLabel || todayLabel()}`);
  lines.push('');
  lines.push(`${studentName} 학생${className ? ` (${className})` : ''}`);
  lines.push(`· 오늘 출석: ${STATUS_TEXT[status] || status || '확인 중'}`);
  if (typeof completed === 'number' && typeof required === 'number' && required > 0) {
    lines.push(`· 오늘 필수 학습: ${completed} / ${required} 완료`);
  }
  if (typeof weekSessions === 'number' && weekSessions > 0) {
    lines.push(
      `· 최근 7일 학습: ${weekSessions}회${weekAccuracy !== null && weekAccuracy !== undefined ? ` · 평균 정답률 ${Math.round(weekAccuracy)}%` : ''}`
    );
  }
  if (Array.isArray(signals) && signals.length > 0) {
    lines.push(`· 확인 필요: ${signals.join(', ')}`);
  } else if (status === 'PRESENT_AUTO') {
    lines.push('· 오늘 학습을 스스로 완료했습니다. 칭찬해 주세요!');
  } else if (status === 'IN_PROGRESS' || status === 'PENDING') {
    lines.push('· 오늘 학습이 남아 있어요. 앱에서 10분만 이어서 하면 완료됩니다.');
  }
  lines.push('');
  lines.push('자세한 학습 기록은 학원 앱 > 학습 이력에서 확인할 수 있습니다.');
  return lines.join('\n');
}

/** 결석 보강 미션 안내 (서버 parent_message 와 같은 형식의 로컬 fallback) */
export function buildMakeupMessage({ academyName, studentName, dateLabel, gameText, dueLabel }) {
  return [
    `[${academyName || '학원'}] ${dateLabel || '오늘'} 결석한 ${studentName} 학생에게 집에서 10분 복습할 수 있는 보강 게임 미션이 자동 발송되었습니다.`,
    `· 미션: ${gameText || '오늘의 단어·문장 게임'}`,
    dueLabel ? `· 기한: ${dueLabel}` : null,
    '· PLAYON 학생 앱 > 오늘의 학습에서 바로 시작할 수 있습니다.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** 반 전체 요약 리포트 (AI 비서 / 학부모 안내용) */
export function buildClassSummary({ academyName, dateLabel, present, absent, pending, incompleteNames }) {
  const lines = [];
  lines.push(`[${academyName || '학원'}] ${dateLabel || todayLabel()} 반 학습 요약`);
  lines.push('');
  lines.push(`· 출석 완료 ${present}명 · 결석 ${absent}명 · 학습 전/중 ${pending}명`);
  if (incompleteNames && incompleteNames.length > 0) {
    lines.push(`· 오늘 숙제 미완료: ${incompleteNames.slice(0, 5).join(', ')}${incompleteNames.length > 5 ? ` 외 ${incompleteNames.length - 5}명` : ''}`);
  }
  lines.push('');
  lines.push('학생별 상세 리포트는 [출석관리] 또는 [Dashboard > 학부모 알림]에서 한 번에 복사할 수 있습니다.');
  return lines.join('\n');
}

/** 클립보드 복사 — https/구형 브라우저 모두 대응 */
export async function copyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* fallback 으로 진행 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

export function notificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch (e) {
    return 'denied';
  }
}

export function canCreateSystemNotification() {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
}

/**
 * OS 알림 시도. 모바일 Chrome 처럼 생성자가 막힌 환경에서는 false 를 돌려
 * 호출한 쪽이 앱 안 알림 카드로 대체하게 한다.
 */
export function trySystemNotification(title, body) {
  if (!canCreateSystemNotification()) return false;
  try {
    const n = new Notification(title, { body, tag: 'playon-parent-report' });
    n.onclick = () => {
      try {
        window.focus();
      } catch (e) {
        /* noop */
      }
    };
    setTimeout(() => {
      try {
        n.close();
      } catch (e) {
        /* noop */
      }
    }, 6000);
    return true;
  } catch (e) {
    return false;
  }
}
