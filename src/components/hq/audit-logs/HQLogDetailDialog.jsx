import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
  formatChangeSummary,
} from '@/lib/hqLogs';

function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function DataField({ label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className="text-sm text-slate-900 break-all">{value || '-'}</span>
    </div>
  );
}

function JsonBlock({ data, label }) {
  if (!data || Object.keys(data).length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="text-sm text-slate-400 italic">없음</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <pre className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-3 overflow-x-auto whitespace-pre-wrap">
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
}

export default function HQLogDetailDialog({ log, open, onClose }) {
  if (!log) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>감사 로그 상세</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* 기본 정보 */}
          <div className="grid grid-cols-2 gap-4">
            <DataField label="시간" value={formatDateTime(log.created_date)} />
            <DataField
              label="작업"
              value={AUDIT_ACTION_LABELS[log.action] || log.action}
            />
            <DataField label="관리자 이메일" value={log.actor_email} />
            <DataField label="관리자 권한" value={log.actor_role} />
            <DataField
              label="대상 타입"
              value={AUDIT_TARGET_LABELS[log.target_type] || log.target_type}
            />
            <DataField label="대상 ID" value={log.target_id} />
            <DataField label="대상 라벨" value={log.target_label} />
            <DataField
              label="학원"
              value={
                log.academy_name
                  ? `${log.academy_name}${log.academy_code ? ' (' + log.academy_code + ')' : ''}`
                  : log.academy_id || '-'
              }
            />
          </div>

          {/* 변경 요약 */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">변경 내용 요약</span>
              <span className="text-sm text-slate-900">
                {formatChangeSummary(log.before_data, log.after_data)}
              </span>
            </div>
          </div>

          {/* Before / After / Metadata */}
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <JsonBlock data={log.before_data} label="변경 전 (before_data)" />
            <JsonBlock data={log.after_data} label="변경 후 (after_data)" />
            <JsonBlock data={log.metadata} label="메타데이터 (metadata)" />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}