import React, { useEffect, useState } from 'react';
import { hq_listAuditLogs, AUDIT_ACTION_LABELS } from '@/lib/hqLogs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollText, Loader2 } from 'lucide-react';

/**
 * AcademyRecentLogs
 * 해당 학원과 관련된 최근 AuditLog 최대 5건 READ ONLY 표시.
 * 조회 실패 시 graceful fallback — 빈 메시지.
 * AuditLog CREATE/UPDATE/DELETE/RLS 변경 금지.
 */

function formatRelativeTime(dateStr) {
  if (!dateStr) return '-';
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금 전';
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  const day = Math.floor(hr / 24);
  return `${day}일 전`;
}

export default function AcademyRecentLogs({ academyId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setFailed(false);
      const res = await hq_listAuditLogs({ academy_id: academyId, page: 1, page_size: 5 });
      if (cancelled) return;
      if (res.success) {
        setLogs(res.data.logs || []);
      } else {
        setLogs([]);
        setFailed(true);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [academyId]);

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-slate-500" />
          최근 활동
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400 py-4">
            <Loader2 className="w-4 h-4 animate-spin" />
            불러오는 중...
          </div>
        ) : failed ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            활동 기록을 불러올 수 없습니다.
          </p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            최근 활동 기록이 없습니다.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {AUDIT_ACTION_LABELS[log.action] || log.action}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {log.target_label || log.target_type}
                  </p>
                </div>
                <span className="text-xs text-slate-400 shrink-0 ml-2">
                  {formatRelativeTime(log.created_date)}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}