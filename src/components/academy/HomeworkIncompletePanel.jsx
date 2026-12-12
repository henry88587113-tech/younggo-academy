import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Copy,
  BellPlus,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Clock,
  ClipboardCheck,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import {
  listAcademyHomeworkIncomplete,
  sendHomeworkReminder,
  statusMeta,
  formatDueAt,
  formatOverdue,
  buildReminderMessage,
  copyText,
} from '@/lib/homeworkAlerts';
import { cn } from '@/lib/utils';

/**
 * HomeworkIncompletePanel
 * "게임 숙제 미완료자 현황" — 원장님 대시보드(compact)와 숙제 현황 페이지(full) 공용.
 *
 * 데이터: homework_listAcademyIncomplete (서버가 학습 이력과 숙제를 매칭해 계산)
 * 액션:  안내 문구 복사(카톡·문자) · 학생 앱 알림 등록(HomeworkReminder)
 */

const FILTERS = [
  { key: 'ALL', label: '전체' },
  { key: 'OVERDUE', label: '지연' },
  { key: 'DUE_SOON', label: '오늘 마감' },
  { key: 'IN_PROGRESS', label: '진행중' },
];

function filterRows(rows, filter, classFilter, query) {
  return rows.filter((r) => {
    if (r.incomplete_assignments === 0) return false;
    if (filter === 'OVERDUE' && r.overdue_assignments === 0) return false;
    if (filter === 'DUE_SOON' && r.due_soon_assignments === 0) return false;
    if (filter === 'IN_PROGRESS' && r.in_progress_assignments === 0) return false;
    if (classFilter !== 'ALL' && (r.class_id || '') !== classFilter) return false;
    if (query) {
      const q = query.trim().toLowerCase();
      const hay = `${r.student_name} ${r.class_name} ${r.missing
        .flatMap((m) => m.missing_game_names || [])
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export default function HomeworkIncompletePanel({ variant = 'compact' }) {
  const { academy_name, primary_color } = useCurrentAcademy();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [sent, setSent] = useState({}); // student_id -> 'sending' | 'done'
  const [bulkBusy, setBulkBusy] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await listAcademyHomeworkIncomplete({ window_days: 14 });
    if (res && res.ok) {
      setData(res.data);
      setError(null);
      setRefreshedAt(new Date());
    } else {
      setError(res?.error?.message || res?.error_message || '게임 숙제 현황을 불러오지 못했습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = data?.students || [];
  const summary = data?.summary || {};
  const missingRows = useMemo(() => rows.filter((r) => r.incomplete_assignments > 0), [rows]);
  const visible = useMemo(
    () => filterRows(rows, filter, classFilter, variant === 'full' ? query : ''),
    [rows, filter, classFilter, query, variant]
  );

  async function onCopy(row) {
    const message = buildReminderMessage({
      academyName: academy_name,
      studentName: row.student_name,
      className: row.class_name,
      row,
    });
    const ok = await copyText(message);
    toast({
      title: ok ? `${row.student_name} 학생 안내 문구를 복사했습니다.` : '복사에 실패했습니다.',
      description: ok ? '카톡·문자에 붙여 넣어 보내세요.' : '브라우저 권한을 확인해주세요.',
    });
  }

  async function onSend(row) {
    if (sent[row.student_id] === 'sending' || sent[row.student_id] === 'done') return;
    setSent((prev) => ({ ...prev, [row.student_id]: 'sending' }));
    const message = buildReminderMessage({
      academyName: academy_name,
      studentName: row.student_name,
      className: row.class_name,
      row,
    });
    const res = await sendHomeworkReminder({ student_ids: [row.student_id], message });
    if (res && res.ok) {
      setSent((prev) => ({ ...prev, [row.student_id]: 'done' }));
      const d = res.data || {};
      toast({
        title: '학생 앱 알림에 등록했습니다.',
        description:
          d.skipped_already_sent_today > 0
            ? '오늘 이미 보낸 알림이 있어 중복 등록하지 않았습니다.'
            : `${row.student_name} 학생 알림창에 표시됩니다.`,
      });
    } else {
      setSent((prev) => ({ ...prev, [row.student_id]: undefined }));
      toast({ title: res?.error?.message || '알림 등록에 실패했습니다.' });
    }
  }

  async function onBulkSend() {
    if (bulkBusy) return;
    const targets = visible.length ? visible : missingRows;
    if (!targets.length) return;
    setBulkBusy(true);
    const lines = targets.map((r) => {
      const games = [...new Set(r.missing.flatMap((m) => m.missing_game_names || []))].slice(0, 3);
      return `· ${r.student_name}(${r.class_name}) : ${games.join(', ') || '게임 학습'}${r.overdue_assignments ? ` · 지연 ${r.overdue_assignments}건` : ''}`;
    });
    const message = [
      `[${academy_name || '학원'}] 게임 숙제 알림`,
      '',
      '미완료 게임 숙제가 있어 알려드립니다. 앱 알림창에서 바로 시작할 수 있어요.',
      ...lines.slice(0, 10),
      lines.length > 10 ? `· 외 ${lines.length - 10}명` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const res = await sendHomeworkReminder({ student_ids: targets.map((r) => r.student_id), message });
    setBulkBusy(false);
    if (res && res.ok) {
      const d = res.data || {};
      toast({
        title: `${d.created}명에게 앱 알림을 등록했습니다.`,
        description: d.skipped_already_sent_today ? `오늘 이미 보낸 ${d.skipped_already_sent_today}명은 건너뛰었습니다.` : undefined,
      });
      const next = {};
      for (const r of targets) next[r.student_id] = 'done';
      setSent((prev) => ({ ...prev, ...next }));
    } else {
      toast({ title: res?.error?.message || '알림 등록에 실패했습니다.' });
    }
  }

  async function onCopyAll() {
    const targets = visible.length ? visible : missingRows;
    const lines = targets.map((r) => {
      const games = [...new Set(r.missing.flatMap((m) => m.missing_game_names || []))].slice(0, 3);
      return `· ${r.student_name}(${r.class_name}) : ${games.join(', ') || '게임 학습'}`;
    });
    const ok = await copyText(
      [`[${academy_name || '학원'}] 게임 숙제 미완료 명단`, '', ...lines].join('\n')
    );
    toast({ title: ok ? '미완료 명단을 복사했습니다.' : '복사에 실패했습니다.' });
  }

  const showLimit = variant === 'compact' ? 5 : visible.length;
  const shown = visible.slice(0, showLimit);

  return (
    <Card className="border-slate-200 shadow-sm" data-testid="homework-incomplete-panel">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4" style={{ color: primary_color || '#2563EB' }} />
              게임 숙제 미완료자 현황
            </CardTitle>
            <p className="text-xs text-slate-400 mt-1">
              최근 14일 게임 숙제 이력을 분석해 완료·진행중·지연을 자동 판정했습니다.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={load} disabled={loading}>
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1', loading && 'animate-spin')} />
              새로고침
            </Button>
            {variant === 'compact' && (
              <Button asChild size="sm" variant="outline" className="h-7 px-2 text-[11px]">
                <Link to="/academy/homework">
                  전체 명단
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {loading && !data ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 py-3 text-sm text-rose-600">
            <AlertCircle className="w-4 h-4" />
            {error}
            <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={load}>
              다시 시도
            </Button>
          </div>
        ) : missingRows.length === 0 ? (
          <div className="flex items-center gap-2 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            미완료 게임 숙제가 있는 학생이 없습니다.
          </div>
        ) : (
          <>
            {/* 요약 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-400">미완료 학생</p>
                <p className="text-lg font-semibold text-slate-900" data-testid="homework-incomplete-count">
                  {summary.students_with_incomplete ?? missingRows.length}
                  <span className="text-xs font-normal text-slate-400"> / {summary.students_total ?? 0}명</span>
                </p>
              </div>
              <div className="rounded-lg bg-rose-50 px-3 py-2">
                <p className="text-[11px] text-rose-500">지연 숙제</p>
                <p className="text-lg font-semibold text-rose-600">{summary.overdue_assignments ?? 0}건</p>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2">
                <p className="text-[11px] text-amber-600">오늘 마감</p>
                <p className="text-lg font-semibold text-amber-700">{summary.due_soon_assignments ?? 0}건</p>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2">
                <p className="text-[11px] text-emerald-600">완료율</p>
                <p className="text-lg font-semibold text-emerald-700">{summary.completion_rate ?? 100}%</p>
              </div>
            </div>

            {/* 필터 */}
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors',
                    filter === f.key
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  )}
                >
                  {f.label}
                </button>
              ))}
              {variant === 'full' && (
                <>
                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-600"
                  >
                    <option value="ALL">전체 반</option>
                    {(data?.classes || []).map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="학생·게임 검색"
                    className="h-7 w-36 text-[11px]"
                  />
                </>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={onCopyAll}>
                  <Copy className="w-3 h-3 mr-1" />
                  명단 복사
                </Button>
                <Button
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  disabled={bulkBusy}
                  onClick={onBulkSend}
                >
                  {bulkBusy ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <BellPlus className="w-3 h-3 mr-1" />}
                  알림 등록 ({visible.length})
                </Button>
              </div>
            </div>

            {/* 명단 */}
            {visible.length === 0 ? (
              <p className="py-3 text-xs text-slate-400">선택한 조건에 해당하는 학생이 없습니다.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {shown.map((r) => {
                  const meta = statusMeta(r.status);
                  const games = [...new Set(r.missing.flatMap((m) => m.missing_game_names || []))];
                  return (
                    <div key={r.student_id} className="py-2.5 flex items-start gap-2.5">
                      <span className={cn('w-1.5 h-9 rounded-full shrink-0 mt-0.5', meta.dot)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-medium text-slate-900 truncate">{r.student_name}</p>
                          <span className="text-[11px] text-slate-400">{r.class_name}</span>
                          <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border', meta.tone)}>
                            {meta.label}
                          </span>
                          {r.max_overdue_days > 0 && (
                            <span className="text-[10px] text-rose-600 font-medium">{formatOverdue(r.max_overdue_days)}</span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-slate-500 mt-0.5 truncate">
                          빠진 게임: <span className="font-medium text-slate-700">{games.slice(0, 3).join(', ') || '-'}</span>
                          {games.length > 3 ? ` 외 ${games.length - 3}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          마감 {formatDueAt(r.earliest_due_at)} · 미완료 {r.incomplete_assignments}건
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => onCopy(r)}>
                          <Copy className="w-3 h-3 mr-1" />
                          문구
                        </Button>
                        <Button
                          size="sm"
                          variant={sent[r.student_id] === 'done' ? 'secondary' : 'default'}
                          className="h-7 px-2 text-[11px]"
                          disabled={sent[r.student_id] === 'sending' || sent[r.student_id] === 'done'}
                          onClick={() => onSend(r)}
                        >
                          {sent[r.student_id] === 'sending' ? (
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          ) : sent[r.student_id] === 'done' ? (
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                          ) : (
                            <BellPlus className="w-3 h-3 mr-1" />
                          )}
                          {sent[r.student_id] === 'done' ? '등록됨' : '알림'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {variant === 'compact' && visible.length > 5 && (
              <p className="text-[11px] text-slate-400 pt-2">
                외 {visible.length - 5}명 · <Link to="/academy/homework" className="text-indigo-600 hover:underline">전체 명단 보기</Link>
              </p>
            )}
            <p className="text-[10.5px] text-slate-400 pt-2">
              기준 {refreshedAt ? refreshedAt.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '-'} · 출석 판정과 같은 규칙(마감 전 완료·정확도 기준)으로 계산됩니다.
              지난 숙제를 아직 마치지 않았으면 계속 ‘지연’으로 잡힙니다.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
