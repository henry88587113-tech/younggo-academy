import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { hq_getLearningOps } from '@/lib/hqDashboard';
import { formatDelta, deltaTone } from '@/lib/academyGrowth';
import { cn } from '@/lib/utils';

/**
 * HQLearningOpsPanel — 본사 관리 화면용 "게임 숙제 미완료 현황 + 학습 효과 상승" 패널.
 * 전 학원 데이터를 서버에서 한 번에 집계한 hq_getLearningOps 결과를 표시한다.
 */
export default function HQLearningOpsPanel() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [academyFilter, setAcademyFilter] = useState('ALL');
  const [tab, setTab] = useState('homework');

  async function load() {
    setLoading(true);
    const res = await hq_getLearningOps({});
    if (res && res.success) {
      setData(res.data);
      setError(null);
    } else {
      setError(res?.error_message || res?.error?.message || '학습 운영 현황을 불러오지 못했습니다.');
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const academies = data?.homework?.academies || [];
  const growthAcademies = data?.growth?.academies || [];
  const options = useMemo(() => {
    const map = new Map();
    for (const a of [...academies, ...growthAcademies]) map.set(a.academy_id, a);
    return [...map.values()].sort((a, b) => String(a.academy_name).localeCompare(String(b.academy_name), 'ko'));
  }, [academies, growthAcademies]);

  const hwRows = academyFilter === 'ALL' ? academies : academies.filter((a) => a.academy_id === academyFilter);
  const growthRows = academyFilter === 'ALL' ? growthAcademies : growthAcademies.filter((a) => a.academy_id === academyFilter);

  const hwSummary = data?.homework?.summary || {};
  const growthSummary = data?.growth?.summary || {};

  return (
    <Card className="border-slate-200 shadow-sm" data-testid="hq-learning-ops">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-indigo-600" />
              게임 숙제 미완료 · 학습 효과 상승 (전 학원)
            </CardTitle>
            <p className="text-xs text-slate-400 mt-1">
              가맹점 학생들의 게임 숙제 이력과 최근 4주 정답률 변화를 본사에서 한눈에 봅니다.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={academyFilter}
              onChange={(e) => setAcademyFilter(e.target.value)}
              className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-600"
            >
              <option value="ALL">전체 학원</option>
              {options.map((a) => (
                <option key={a.academy_id} value={a.academy_id}>
                  {a.academy_name}
                </option>
              ))}
            </select>
            <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={load} disabled={loading}>
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1', loading && 'animate-spin')} />
              새로고침
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-1.5 mt-2">
          {[
            { key: 'homework', label: '숙제 미완료' },
            { key: 'growth', label: '학습 성장' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors',
                tab === t.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {loading && !data ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 py-3 text-sm text-rose-600">
            <AlertCircle className="w-4 h-4" />
            {error}
            <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={load}>
              다시 시도
            </Button>
          </div>
        ) : tab === 'homework' ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-400">미완료 학생</p>
                <p className="text-lg font-semibold text-slate-900">{hwSummary.students_incomplete ?? 0}명</p>
              </div>
              <div className="rounded-lg bg-rose-50 px-3 py-2">
                <p className="text-[11px] text-rose-500">지연 숙제</p>
                <p className="text-lg font-semibold text-rose-600">{hwSummary.overdue_assignments ?? 0}건</p>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2">
                <p className="text-[11px] text-amber-600">오늘 마감</p>
                <p className="text-lg font-semibold text-amber-700">{hwSummary.due_soon_assignments ?? 0}건</p>
              </div>
              <div className="rounded-lg bg-indigo-50 px-3 py-2">
                <p className="text-[11px] text-indigo-500">대상 학원</p>
                <p className="text-lg font-semibold text-indigo-700">{hwSummary.academies ?? 0}곳</p>
              </div>
            </div>

            {hwRows.length === 0 ? (
              <p className="py-3 text-sm text-slate-400">표시할 학원이 없습니다.</p>
            ) : (
              <div className="divide-y divide-slate-100 pr-14">
                {hwRows.slice(0, 6).map((a) => (
                  <div key={a.academy_id} className="py-2.5 flex items-start gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-medium text-slate-900 truncate">{a.academy_name}</p>
                        <span className="text-[11px] text-slate-400 font-mono">{a.academy_code}</span>
                        {a.students_incomplete > 0 ? (
                          <Badge variant="outline" className="text-[10px] border-rose-200 text-rose-600 bg-rose-50">
                            미완료 {a.students_incomplete}명
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-600 bg-emerald-50">
                            모두 완료
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11.5px] text-slate-500 mt-0.5 truncate">
                        {(a.top || [])
                          .map(
                            (t) =>
                              `${t.student_name}(${t.class_name}) ${t.missing_names.slice(0, 2).join(', ')}${
                                t.overdue_days > 0 ? ` · 지연 ${t.overdue_days}일` : ''
                              }`
                          )
                          .join(' / ') || '미완료 학생 없음'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        지연 {a.overdue_assignments}건 · 오늘 마감 {a.due_soon_assignments}건 · 완료율 {a.completion_rate}%
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-7 px-2 text-[11px] shrink-0">
                      <Link to={`/hq/academies/${a.academy_id}`}>
                        학원 보기
                        <ArrowRight className="w-3 h-3 ml-1" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {hwRows.length > 6 && (
              <p className="text-[11px] text-slate-400 pt-2">외 {hwRows.length - 6}곳</p>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-400">분석 세션(4주)</p>
                <p className="text-lg font-semibold text-slate-900">{growthSummary.sessions ?? 0}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2">
                <p className="text-[11px] text-emerald-600">상승 학원</p>
                <p className="text-lg font-semibold text-emerald-700">{growthSummary.improving_academies ?? 0}곳</p>
              </div>
              <div className="rounded-lg bg-rose-50 px-3 py-2">
                <p className="text-[11px] text-rose-500">하락 학원</p>
                <p className="text-lg font-semibold text-rose-600">{growthSummary.declining_academies ?? 0}곳</p>
              </div>
              <div className="rounded-lg bg-indigo-50 px-3 py-2">
                <p className="text-[11px] text-indigo-500">분석 학원</p>
                <p className="text-lg font-semibold text-indigo-700">{growthSummary.academies ?? 0}곳</p>
              </div>
            </div>

            {growthRows.length === 0 ? (
              <p className="py-3 text-sm text-slate-400">표시할 학원이 없습니다.</p>
            ) : (
              <div className="divide-y divide-slate-100 pr-14">
                {growthRows.slice(0, 6).map((a) => (
                  <div key={a.academy_id} className="py-2.5 flex items-center gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-900 truncate">{a.academy_name}</p>
                        <span className="text-[11px] text-slate-400 font-mono">{a.academy_code}</span>
                      </div>
                      <p className="text-[11.5px] text-slate-500 mt-0.5">
                        {a.students}명 · {a.sessions}세션 · 평균 정답률 {a.avg_accuracy}% · 상승 {a.improving} / 하락 {a.declining}
                      </p>
                    </div>
                    <span className={cn('text-sm font-semibold shrink-0 flex items-center gap-0.5', deltaTone(a.delta))}>
                      {a.delta >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {formatDelta(a.delta)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {growthRows.length > 6 && (
              <p className="text-[11px] text-slate-400 pt-2">외 {growthRows.length - 6}곳</p>
            )}
            <p className="text-[10.5px] text-slate-400 pt-2">
              최근 4주 정답률 변화(후반 주 평균 − 초반 주 평균). 가맹점 원장님은 #/academy/growth에서 상세 그래프를 봅니다.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
