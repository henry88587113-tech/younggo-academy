import React, { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  TrendingUp,
  TrendingDown,
  Users,
  Target,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Gamepad2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Cell,
  ReferenceLine,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { getLearningGrowth, trendMeta, formatDelta, deltaTone, accuracyTone } from '@/lib/academyGrowth';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { cn } from '@/lib/utils';

/**
 * AcademyGrowth
 * /academy/growth — "학습 효과 상승 그래프"
 *  · 주간별 정답률·학습량 추이
 *   · 반별 성장(Δ) 비교
 *  · 개인별 성장 요약 + 회차별 정답률/점수 추이
 * 데이터는 analytics_getLearningGrowth (GameResult 원장 실시간 집계).
 */

const WEEK_OPTIONS = [
  { value: '4', label: '최근 4주' },
  { value: '8', label: '최근 8주' },
  { value: '12', label: '최근 12주' },
];

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">{label}</p>
            <p className={cn('text-xl font-semibold mt-0.5', tone || 'text-slate-900')}>{value}</p>
            {hint && <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">{hint}</p>}
          </div>
          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-slate-500" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TrendIcon({ trend }) {
  if (trend === 'UP') return <ArrowUpRight className="w-3.5 h-3.5" />;
  if (trend === 'DOWN') return <ArrowDownRight className="w-3.5 h-3.5" />;
  return <Minus className="w-3.5 h-3.5" />;
}

export default function AcademyGrowth() {
  const { academy_name, primary_color } = useCurrentAcademy();
  const [weeks, setWeeks] = useState('4');
  const [classId, setClassId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [sortKey, setSortKey] = useState('delta');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await getLearningGrowth({
        weeks: Number(weeks),
        class_id: classId === 'ALL' ? null : classId,
      });
      if (!active) return;
      if (res && res.success) {
        setData(res.data);
        setError(null);
        const first = (res.data.students || []).find((s) => s.sessions > 0);
        setSelectedStudent((prev) => {
          if (prev && (res.data.students || []).some((s) => s.student_id === prev)) return prev;
          return first?.student_id || null;
        });
      } else {
        setError(res?.error_message || res?.error?.message || '성장 그래프를 불러오지 못했습니다.');
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [weeks, classId]);

  const summary = data?.summary || {};
  const weekly = data?.weekly || [];
  const students = data?.students || [];
  const classes = data?.classes || [];

  const weeklyChart = useMemo(
    () =>
      weekly.map((w) => ({
        ...w,
        정답률: w.sessions > 0 ? w.accuracy : null,
        세션: w.sessions,
      })),
    [weekly]
  );

  const classChart = useMemo(
    () =>
      classes
        .filter((c) => c.sessions > 0)
        .map((c) => ({
          name: c.class_name,
          성장폭: c.delta,
          정답률: c.avg_accuracy,
          상승: c.improving,
          하락: c.declining,
        }))
        .slice(0, 8),
    [classes]
  );

  const sortedStudents = useMemo(() => {
    const list = [...students];
    if (sortKey === 'delta') list.sort((a, b) => b.delta - a.delta || b.sessions - a.sessions);
    else if (sortKey === 'accuracy') list.sort((a, b) => b.avg_accuracy - a.avg_accuracy);
    else list.sort((a, b) => b.sessions - a.sessions);
    return list;
  }, [students, sortKey]);

  const selected = students.find((s) => s.student_id === selectedStudent) || null;
  const selectedSeries = (selected?.series || []).map((p) => ({
    ...p,
    회차: `${p.index}회`,
    정답률: p.accuracy,
    점수: p.score,
  }));

  return (
    <div className="space-y-5 max-w-6xl" data-testid="learning-growth">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">학습 효과 상승 그래프</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {academy_name || '학원'} · 게임 학습 이력으로 회차별·주간별 성장을 자동 분석합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={weeks} onValueChange={setWeeks}>
            <SelectTrigger className="h-8 w-[110px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEEK_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value} className="text-xs">
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="h-8 w-[130px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">
                전체 반
              </SelectItem>
              {(data?.class_options || []).map((c) => (
                <SelectItem key={c.class_id} value={c.class_id} className="text-xs">
                  {c.class_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <Card className="border-rose-200">
          <CardContent className="p-5 text-sm text-rose-600">{error}</CardContent>
        </Card>
      ) : (
        <>
          {/* 요약 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={Target}
              label="평균 정답률"
              value={`${summary.avg_accuracy ?? 0}%`}
              hint={`최근 ${summary.weeks || weeks}주 · ${summary.sessions || 0}세션`}
              tone={accuracyTone(summary.avg_accuracy)}
            />
            <StatCard
              icon={summary.delta >= 0 ? TrendingUp : TrendingDown}
              label="기간 대비 상승폭"
              value={formatDelta(summary.delta)}
              hint="후반 주 평균 − 초반 주 평균"
              tone={deltaTone(summary.delta)}
            />
            <StatCard
              icon={Users}
              label="성장한 학생"
              value={`${summary.improving ?? 0}명`}
              hint={`유지 ${summary.flat ?? 0}명 · 하락 ${summary.declining ?? 0}명`}
              tone="text-emerald-600"
            />
            <StatCard
              icon={Activity}
              label="분석 학생"
              value={`${summary.students ?? 0}명`}
              hint={summary.top_student ? `최고 성장 ${summary.top_student.student_name} ${formatDelta(summary.top_student.delta)}` : '학습 기록 없음'}
            />
          </div>

          {/* 주간 추이 */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4" style={{ color: primary_color || '#2563EB' }} />
                주간 학습 효과 추이
              </CardTitle>
              <p className="text-xs text-slate-400">정답률(선)과 학습 세션 수(막대)를 함께 봅니다.</p>
            </CardHeader>
            <CardContent className="pt-0">
              {weeklyChart.every((w) => w.sessions === 0) ? (
                <p className="py-8 text-sm text-slate-400 text-center">이 기간에 학습 기록이 없습니다.</p>
              ) : (
                <div style={{ height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={weeklyChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                      <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#cbd5e1" />
                      <Tooltip
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        formatter={(value, name) => (name === '정답률' ? [`${value}%`, name] : [value, name])}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar yAxisId="right" dataKey="세션" fill="#c7d2fe" barSize={18} radius={[4, 4, 0, 0]} />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="정답률"
                        stroke={primary_color || '#2563EB'}
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 반별 성장 */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">반별 성장 비교</CardTitle>
                <p className="text-xs text-slate-400">반별 정답률 변화폭(%p) — 높을수록 학습 효과가 커졌습니다.</p>
              </CardHeader>
              <CardContent className="pt-0">
                {classChart.length === 0 ? (
                  <p className="py-8 text-sm text-slate-400 text-center">표시할 반 데이터가 없습니다.</p>
                ) : (
                  <>
                    <div style={{ height: 200 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={classChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#94a3b8" interval={0} />
                          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                          <Tooltip
                            contentStyle={{ fontSize: 12, borderRadius: 8 }}
                            formatter={(value, name) => (name === '성장폭' ? [`${value}%p`, name] : [value, name])}
                          />
                          <ReferenceLine y={0} stroke="#94a3b8" />
                          <Bar dataKey="성장폭" radius={[4, 4, 0, 0]}>
                            {classChart.map((c, i) => (
                              <Cell key={i} fill={c.성장폭 >= 0 ? '#10b981' : '#f43f5e'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1">
                      {classes
                        .filter((c) => c.sessions > 0)
                        .slice(0, 4)
                        .map((c) => (
                          <div key={c.class_id || 'none'} className="flex items-center justify-between text-[11.5px]">
                            <span className="text-slate-600 truncate">
                              {c.class_name}{' '}
                              <span className="text-slate-400">· {c.students}명 · 정답률 {c.avg_accuracy}%</span>
                            </span>
                            <span className={cn('font-semibold', deltaTone(c.delta))}>
                              {formatDelta(c.delta)} <span className="text-slate-400 font-normal">▲{c.improving} ▼{c.declining}</span>
                            </span>
                          </div>
                        ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* 회차별 추이 (선택 학생) */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">회차별 성장 추이</CardTitle>
                  <Select value={selectedStudent || ''} onValueChange={setSelectedStudent}>
                    <SelectTrigger className="h-7 w-[140px] text-[11px]">
                      <SelectValue placeholder="학생 선택" />
                    </SelectTrigger>
                    <SelectContent>
                      {students.map((s) => (
                        <SelectItem key={s.student_id} value={s.student_id} className="text-xs">
                          {s.student_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-slate-400">
                  {selected
                    ? `${selected.student_name} · ${selected.sessions}회 · 첫 ${selected.first_accuracy ?? '-'}% → 최근 ${selected.recent_accuracy ?? '-'}%`
                    : '학생을 선택하면 회차별 정답률·점수를 보여줍니다.'}
                </p>
              </CardHeader>
              <CardContent className="pt-0">
                {!selected || selectedSeries.length === 0 ? (
                  <p className="py-8 text-sm text-slate-400 text-center">표시할 세션이 없습니다.</p>
                ) : (
                  <div style={{ height: 200 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={selectedSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="회차" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                        <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="#cbd5e1" />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="정답률"
                          stroke="#6366f1"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="점수"
                          stroke="#f59e0b"
                          strokeWidth={1.5}
                          strokeDasharray="4 3"
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 개인별 성장 요약 */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-slate-500" />
                    개인별 성장 요약
                  </CardTitle>
                  <p className="text-xs text-slate-400">첫 3회 평균 정답률 → 최근 3회 평균 정답률 변화입니다.</p>
                </div>
                <div className="flex items-center gap-1">
                  {[
                    { key: 'delta', label: '성장폭' },
                    { key: 'accuracy', label: '정답률' },
                    { key: 'sessions', label: '학습량' },
                  ].map((s) => (
                    <Button
                      key={s.key}
                      size="sm"
                      variant={sortKey === s.key ? 'default' : 'outline'}
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setSortKey(s.key)}
                    >
                      {s.label}
                    </Button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {sortedStudents.length === 0 ? (
                <p className="py-8 text-sm text-slate-400 text-center">이 기간에 학습 기록이 없습니다.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[11px] text-slate-400 border-b border-slate-100">
                        <th className="py-2 font-medium">학생</th>
                        <th className="py-2 font-medium">반</th>
                        <th className="py-2 font-medium text-right">세션</th>
                        <th className="py-2 font-medium text-right">첫 정답률</th>
                        <th className="py-2 font-medium text-right">최근 정답률</th>
                        <th className="py-2 font-medium text-right">성장폭</th>
                        <th className="py-2 font-medium text-right">추세</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedStudents.slice(0, 12).map((s) => {
                        const meta = trendMeta(s.trend);
                        return (
                          <tr
                            key={s.student_id}
                            className={cn(
                              'cursor-pointer hover:bg-slate-50',
                              selectedStudent === s.student_id && 'bg-indigo-50/50'
                            )}
                            onClick={() => setSelectedStudent(s.student_id)}
                          >
                            <td className="py-2 text-sm font-medium text-slate-800">{s.student_name}</td>
                            <td className="py-2 text-[11.5px] text-slate-500">{s.class_name}</td>
                            <td className="py-2 text-right text-[12px] text-slate-600">{s.sessions}</td>
                            <td className="py-2 text-right text-[12px] text-slate-500">
                              {s.first_accuracy === null ? '-' : `${s.first_accuracy}%`}
                            </td>
                            <td className={cn('py-2 text-right text-[12px] font-semibold', accuracyTone(s.recent_accuracy))}>
                              {s.recent_accuracy === null ? '-' : `${s.recent_accuracy}%`}
                            </td>
                            <td className={cn('py-2 text-right text-[12px] font-semibold', deltaTone(s.delta))}>
                              {formatDelta(s.delta)}
                            </td>
                            <td className="py-2 text-right">
                              <span className={cn('inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full border', meta.tone)}>
                                <TrendIcon trend={s.trend} />
                                {meta.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {sortedStudents.length > 12 && (
                <p className="text-[11px] text-slate-400 pt-2">
                  상위 12명 표시 · 학습통계에서 학생별 상세 이력을 볼 수 있습니다.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
