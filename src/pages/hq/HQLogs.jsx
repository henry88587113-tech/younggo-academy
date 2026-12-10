import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, ScrollText, ChevronLeft, ChevronRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { hq_listAuditLogs } from '@/lib/hqLogs';
import HQLogFilters from '@/components/hq/audit-logs/HQLogFilters';
import HQLogTable from '@/components/hq/audit-logs/HQLogTable';
import HQLogDetailDialog from '@/components/hq/audit-logs/HQLogDetailDialog';

/**
 * HQLogs
 * /hq/logs
 * HQ 관리자용 감사 로그 조회 (READ ONLY).
 * 서버에서 resolveHQ 검증 후 AuditLog 조회 (N+1 방지).
 */
export default function HQLogs() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [academies, setAcademies] = useState([]);

  // Filters
  const [dateFilter, setDateFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [academyFilter, setAcademyFilter] = useState('ALL');
  const [targetTypeFilter, setTargetTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const pageSize = 50;

  // Detail dialog
  const [selectedLog, setSelectedLog] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Load academy list for filter dropdown
  useEffect(() => {
    base44.entities.Academy.list('-created_date', 500)
      .then((data) => setAcademies(data || []))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_listAuditLogs({
      date_filter: dateFilter,
      action: actionFilter !== 'ALL' ? actionFilter : null,
      academy_id: academyFilter !== 'ALL' ? academyFilter : null,
      target_type: targetTypeFilter !== 'ALL' ? targetTypeFilter : null,
      search: search || null,
      page,
      page_size: pageSize,
    });
    if (res.success) {
      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setHasMore(res.data.has_more || false);
    } else {
      setError(res.error_message || '감사 로그를 불러올 수 없습니다.');
      setLogs([]);
    }
    setLoading(false);
  }, [dateFilter, actionFilter, academyFilter, targetTypeFilter, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [dateFilter, actionFilter, academyFilter, targetTypeFilter, search]);

  const handleFilterChange = (changes) => {
    if (changes.dateFilter !== undefined) setDateFilter(changes.dateFilter);
    if (changes.actionFilter !== undefined) setActionFilter(changes.actionFilter);
    if (changes.academyFilter !== undefined) setAcademyFilter(changes.academyFilter);
    if (changes.targetTypeFilter !== undefined) setTargetTypeFilter(changes.targetTypeFilter);
    if (changes.search !== undefined) setSearch(changes.search);
  };

  const handleSelectLog = (log) => {
    setSelectedLog(log);
    setDetailOpen(true);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">감사 로그</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          PLAYON HQ에서 수행된 주요 관리 작업을 확인합니다.
        </p>
      </div>

      {/* Filters */}
      <HQLogFilters
        academies={academies}
        dateFilter={dateFilter}
        actionFilter={actionFilter}
        academyFilter={academyFilter}
        targetTypeFilter={targetTypeFilter}
        search={search}
        onChange={handleFilterChange}
      />

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-red-500 text-sm font-medium">{error}</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <ScrollText className="w-12 h-12 text-slate-300 mb-3" />
          <p className="text-slate-500 font-medium">
            {total === 0 && !search && dateFilter === 'ALL' && actionFilter === 'ALL' && academyFilter === 'ALL' && targetTypeFilter === 'ALL'
              ? '아직 기록된 감사 로그가 없습니다.'
              : '조건에 맞는 로그가 없습니다.'}
          </p>
        </div>
      ) : (
        <>
          <HQLogTable logs={logs} onSelect={handleSelectLog} />

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              총 {total}건 · {page} / {totalPages || 1}페이지
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
                이전
              </button>
              <button
                onClick={() => setPage((p) => (hasMore ? p + 1 : p))}
                disabled={!hasMore}
                className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                다음
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Detail Dialog */}
      <HQLogDetailDialog
        log={selectedLog}
        open={detailOpen}
        onClose={setDetailOpen}
      />
    </div>
  );
}