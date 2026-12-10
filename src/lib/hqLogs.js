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
};

// Target type labels (Korean)
export const AUDIT_TARGET_LABELS = {
  ACADEMY: '학원',
  ACADEMY_GAME_CONFIG: '게임 설정',
};

// Action options for filter dropdown
export const AUDIT_ACTION_OPTIONS = [
  { value: 'ACADEMY_CREATED', label: '학원 생성' },
  { value: 'ACADEMY_UPDATED', label: '학원 정보 수정' },
  { value: 'ACADEMY_GAME_CONFIG_UPDATED', label: '게임 설정 변경' },
];

export const AUDIT_TARGET_OPTIONS = [
  { value: 'ACADEMY', label: '학원' },
  { value: 'ACADEMY_GAME_CONFIG', label: '게임 설정' },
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