import React from 'react';
import { ChevronRight } from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
  formatChangeSummary,
  formatEnabledChange,
} from '@/lib/hqLogs';

function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function getActionLabel(action) {
  return AUDIT_ACTION_LABELS[action] || action || '-';
}

function getTargetLabel(targetType) {
  return AUDIT_TARGET_LABELS[targetType] || targetType || '-';
}

function getChangeSummary(log) {
  if (log.action === 'ACADEMY_GAME_CONFIG_UPDATED') {
    return formatEnabledChange(log.before_data, log.after_data);
  }
  return formatChangeSummary(log.before_data, log.after_data);
}

export default function HQLogTable({ logs, onSelect }) {
  if (!logs || logs.length === 0) {
    return null;
  }

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">시간</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">관리자</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">작업</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">대상</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">학원</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">변경 내용</th>
              <th className="text-center px-4 py-3 font-medium text-slate-600 whitespace-nowrap">상세</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr
                key={log.id}
                className="hover:bg-slate-50 cursor-pointer transition-colors"
                onClick={() => onSelect(log)}
              >
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap text-xs">
                  {formatDateTime(log.created_date)}
                </td>
                <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                  <div className="font-medium">{log.actor_email || '-'}</div>
                  <div className="text-xs text-slate-400">{log.actor_role || ''}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                    {getActionLabel(log.action)}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  <div className="font-medium whitespace-nowrap">{log.target_label || log.target_id || '-'}</div>
                  <div className="text-xs text-slate-400">{getTargetLabel(log.target_type)}</div>
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {log.academy_name || (log.academy_id ? log.academy_id.slice(-6) : '-')}
                </td>
                <td className="px-4 py-3 text-slate-600 max-w-xs">
                  <div className="truncate text-xs">{getChangeSummary(log)}</div>
                </td>
                <td className="px-4 py-3 text-center">
                  <ChevronRight className="w-4 h-4 text-slate-400 inline-block" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}