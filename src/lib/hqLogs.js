import { base44 } from '@/api/base44Client';

/**
 * HQ Audit Logs 클라이언트 헬퍼.
 * 모든 조회는 hq_listAuditLogs backend function 경유 (resolveHQ 검증).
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

export const hq_listAuditLogs = (params) => invoke('hq_listAuditLogs', params || {});

// Action labels (Korean)
export const AUDIT_ACTION_LABELS = {
  ACADEMY_CREATED: '학원 생성',
  ACADEMY_UPDATED: '학원 정보 수정',
  ACADEMY_GAME_CONFIG_UPDATED: '게임 설정 변경',
  FRANCHISE_SUBMITTED: '가맹 신청 접수',
  FRANCHISE_APPROVED: '가맹 승인 · 사이트 생성',
  FRANCHISE_REJECTED: '가맹 신청 반려',
  SITE_SLUG_CHANGED: '사이트 주소 변경',
  SITE_DOMAIN_REQUESTED: '개인 도메인 접수',
  SITE_DOMAIN_STATUS_CHANGED: '도메인 연결 상태 변경',
};

// Target type labels (Korean)
export const AUDIT_TARGET_LABELS = {
  ACADEMY: '학원',
  ACADEMY_GAME_CONFIG: '게임 설정',
  ACADEMY_SITE: '학원 홈페이지',
  FRANCHISE_INQUIRY: '가맹 신청',
};

// Action options for filter dropdown
export const AUDIT_ACTION_OPTIONS = [
  { value: 'ACADEMY_CREATED', label: '학원 생성' },
  { value: 'ACADEMY_UPDATED', label: '학원 정보 수정' },
  { value: 'ACADEMY_GAME_CONFIG_UPDATED', label: '게임 설정 변경' },
  { value: 'FRANCHISE_SUBMITTED', label: '가맹 신청 접수' },
  { value: 'FRANCHISE_APPROVED', label: '가맹 승인 · 사이트 생성' },
  { value: 'FRANCHISE_REJECTED', label: '가맹 신청 반려' },
  { value: 'SITE_SLUG_CHANGED', label: '사이트 주소 변경' },
  { value: 'SITE_DOMAIN_REQUESTED', label: '개인 도메인 접수' },
  { value: 'SITE_DOMAIN_STATUS_CHANGED', label: '도메인 연결 상태 변경' },
];

export const AUDIT_TARGET_OPTIONS = [
  { value: 'ACADEMY', label: '학원' },
  { value: 'ACADEMY_GAME_CONFIG', label: '게임 설정' },
  { value: 'ACADEMY_SITE', label: '학원 홈페이지' },
  { value: 'FRANCHISE_INQUIRY', label: '가맹 신청' },
];

// Format before/after data for display
export function formatChangeSummary(before, after) {
  if (!before && !after) return '-';
  const parts = [];
  const allKeys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const key of allKeys) {
    const bVal = before ? before[key] : undefined;
    const aVal = after ? after[key] : undefined;
    if (bVal === aVal) continue;
    if (bVal === undefined) {
      parts.push(`${key}: ${String(aVal)}`);
    } else if (aVal === undefined) {
      parts.push(`${key}: ${String(bVal)} → (삭제)`);
    } else {
      parts.push(`${key}: ${String(bVal)} → ${String(aVal)}`);
    }
  }
  return parts.length > 0 ? parts.join(', ') : '-';
}

// Format enabled change specifically for game config
export function formatEnabledChange(before, after) {
  if (!before && !after) return '-';
  const bEnabled = before?.enabled;
  const aEnabled = after?.enabled;
  if (bEnabled === undefined && aEnabled !== undefined) {
    return aEnabled ? '활성' : '비활성';
  }
  if (bEnabled !== undefined && aEnabled !== undefined && bEnabled !== aEnabled) {
    return `${bEnabled ? '활성' : '비활성'} → ${aEnabled ? '활성' : '비활성'}`;
  }
  return '-';
}