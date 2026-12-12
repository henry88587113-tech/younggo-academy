import { base44 } from '@/api/base44Client';

/**
 * academyGrowth.js — "학습 효과 상승 그래프" 클라이언트 헬퍼.
 * academy_id는 서버(resolveAcademy)에서 결정되며 여기서 전달하지 않는다.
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

export const getLearningGrowth = (payload) => invoke('analytics_getLearningGrowth', payload || {});

export const TREND_META = {
  UP: { label: '상승', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '▲' },
  DOWN: { label: '하락', tone: 'bg-rose-50 text-rose-700 border-rose-200', icon: '▼' },
  FLAT: { label: '유지', tone: 'bg-slate-100 text-slate-600 border-slate-200', icon: '＝' },
  NEW: { label: '신규', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: '＋' },
};

export function trendMeta(trend) {
  return TREND_META[trend] || TREND_META.NEW;
}

export function formatDelta(delta) {
  if (delta === null || delta === undefined || Number.isNaN(Number(delta))) return '-';
  const v = Number(delta);
  if (Math.abs(v) < 0.05) return '0%p';
  return `${v > 0 ? '+' : ''}${v}%p`;
}

export function deltaTone(delta) {
  const v = Number(delta) || 0;
  if (v >= 1) return 'text-emerald-600';
  if (v <= -1) return 'text-rose-600';
  return 'text-slate-500';
}

export function accuracyTone(accuracy) {
  const v = Number(accuracy) || 0;
  if (v >= 85) return 'text-emerald-600';
  if (v >= 70) return 'text-indigo-600';
  if (v >= 50) return 'text-amber-600';
  return 'text-rose-600';
}
