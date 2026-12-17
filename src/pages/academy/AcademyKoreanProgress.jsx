import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Trophy, Users, BookOpen, AlertCircle, ExternalLink, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { korean_listAcademyProgress } from '@/lib/koreanCourse';
import KoreanRedAlertPanel from '@/components/korean/KoreanRedAlertPanel.jsx';
import KoreanVideoPanel from '@/components/korean/KoreanVideoPanel.jsx';
import KoreanVideoSettings from '@/components/korean/KoreanVideoSettings.jsx';
import KoreanApplicationsPanel from '@/components/korean/KoreanApplicationsPanel.jsx';
import ClassBattleLauncher from '@/components/academy/ClassBattleLauncher.jsx';
import KoreanWebzineSteps from '@/components/academy/KoreanWebzineSteps.jsx';
import KoreanProofReport from '@/components/academy/KoreanProofReport.jsx';
import KoreanBrandBadge from '@/components/korean/KoreanBrandBadge.jsx';
import HomeworkStatusPanel from '@/components/academy/HomeworkStatusPanel.jsx';

/**
 * AcademyKoreanProgress — 원장·관리자용 '왕초보 한국어 6단계' 통합관리
 *   #/academy/korean
 *
 * 학생별로 어느 단계의 카드를 몇 장 통과했는지, 게임 최고점·도전 횟수·마지막 학습 시각을 한 표로 본다.
 * 수업 전에 '많이 막힌 단계'를 3분만 짚어 주는 용도다.
 */
function Bar({ percent, color }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, percent)}%`, backgroundColor: color }} />
    </div>
  );
}

export default function AcademyKoreanProgress() {
  const { academy_name, academy_code, primary_color, academy } = useCurrentAcademy();
  const koreanTrack = academy?.track === 'KOREAN' || String(academy_code || '').toLowerCase() === 'koreanclick';
  const accent = primary_color || '#B4232A';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [showRedOnly, setShowRedOnly] = useState(false);

  async function load() {
    setLoading(true);
    const res = await korean_listAcademyProgress();
    if (res.success) {
      setData(res.data);
      setError(null);
    } else {
      setError(res.error_message || '한국어 과정 진행을 불러오지 못했습니다.');
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const stageIds = useMemo(() => (data?.stages || []).map((s) => s.id), [data]);
  const summary = data?.summary;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">코리언클릭 · 카드형 웹진 10단계</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {academy_name || '학원'} · 학생별 카드 통과·게임 점수{koreanTrack ? ' (코리언클릭 국제교육원 직영 과정)' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={academy_code ? `/a/${academy_code}/korean` : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" /> 학생 화면 열기
          </Link>
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 새로 고침
          </Button>
        </div>
      </div>

      <KoreanBrandBadge accent={accent} />

      {/* 🎮 오늘 배운 단원 1클릭 수업 대결방 — 학생 링크·QR + Zoom 공유용 16:9 중계화면 (2026-12-17) */}
      <ClassBattleLauncher track="korean" />

      {/* 📋 숙제 완료 / 미완료 명단 — 웹진 예습·맞춤 숙제·주 3회/60분 */}
      {!loading && !error && (
        <HomeworkStatusPanel students={data?.students || []} accent={accent} academyName={academy_name || '코리언클릭 국제교육원'} />
      )}

      {/* 📚 카드형 웹진 초보 1~5 · 중급 1~5 진도 (2026-12-18) */}
      {!loading && !error && (
        <KoreanWebzineSteps students={data?.students || []} accent={accent} testId="korean-academy-webzine-steps" />
      )}

      {/* 📋 2027 모집 신청자 — 모집 기간에 쌓인 수강 신청서를 여기서 바로 본다 */}
      <KoreanApplicationsPanel scope="academy" academyCode={academy_code || 'koreanclick'} accent={accent} />

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
      ) : error ? (
        <Card><CardContent className="flex items-center gap-2 p-6 text-sm text-rose-600"><AlertCircle className="h-4 w-4" />{error}</CardContent></Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><Users className="h-4 w-4" /><p className="text-xs">학생</p></div>
              <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="korean-hq-students">{summary?.students || 0}<span className="ml-1 text-sm font-medium text-slate-400">명</span></p>
              <p className="text-[11px] text-slate-400">학습 시작 {summary?.active_students || 0}명</p>
            </CardContent></Card>
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><BookOpen className="h-4 w-4" /><p className="text-xs">이번 주 평균 학습</p></div>
              <p className="mt-1 text-2xl font-bold" style={{ color: accent }} data-testid="korean-hq-percent">{summary?.avg_minutes || 0}<span className="ml-1 text-sm font-medium text-slate-400">분</span></p>
              <Bar percent={Math.min(100, Math.round(((summary?.avg_minutes || 0) / 60) * 100))} color={accent} />
              <p className="text-[11px] text-slate-400">목표 60분 · 추적 {summary?.tracked || 0}명</p>
            </CardContent></Card>
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><Trophy className="h-4 w-4" /><p className="text-xs">게임 도전</p></div>
              <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="korean-hq-plays">{(data?.students || []).reduce((s, x) => s + (x.game_plays || 0), 0)}<span className="ml-1 text-sm font-medium text-slate-400">회</span></p>
              <p className="text-[11px] text-slate-400">최고 {(data?.students || []).reduce((m, x) => Math.max(m, x.game_best || 0), 0)}점</p>
            </CardContent></Card>
            <Card className={(summary?.red_students || 0) > 0 ? 'border-rose-200' : ''}><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><AlertTriangle className="h-4 w-4" /><p className="text-xs">이번 주 미달성</p></div>
              <p className={`mt-1 text-2xl font-bold ${(summary?.red_students || 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`} data-testid="korean-academy-red">
                {summary?.red_students || 0}<span className="ml-1 text-sm font-medium text-slate-400">명</span>
              </p>
              <p className="text-[11px] text-slate-400">추적 {summary?.tracked || 0}명 · 평균 {summary?.avg_minutes || 0}분</p>
            </CardContent></Card>
          </div>

          <KoreanProofReport proof={data?.proof} students={data?.students || []} accent={accent} testId="korean-academy-proof" />

          <KoreanRedAlertPanel
            students={data?.students || []}
            academyName={academy_name || '코리언클릭 국제교육원'}
            accent={accent}
            onFilterRed={() => setShowRedOnly((v) => !v)}
          />

          <KoreanVideoSettings accent={accent} compact />
          <KoreanVideoPanel videos={data?.videos || []} accent={accent} />

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm" data-testid="korean-progress-table">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-[11px] font-semibold text-slate-500">
                      <th className="px-4 py-3">학생</th>
                      <th className="px-2 py-3 text-center">반</th>
                      <th className="px-2 py-3 text-center">이번 주</th>
                      <th className="px-2 py-3 text-center">상태</th>
                      {(data?.stages || []).map((s) => (
                        <th key={s.id} className="px-2 py-3 text-center">{s.emoji} {s.title}</th>
                      ))}
                      <th className="px-3 py-3 text-center">전체</th>
                      <th className="px-3 py-3 text-center">게임</th>
                      {/* 학생증·수료증 발급번호 — 학생이 발급받으면 여기에 번호가 붙고, 누르면 진위확인 화면이 열린다 */}
                      <th className="px-2 py-3 text-center">학생증·수료증</th>
                      <th className="px-4 py-3">마지막 학습</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.students || []).length === 0 ? (
                      <tr><td colSpan={stageIds.length + 8} className="px-4 py-10 text-center text-sm text-slate-400">
                        아직 한국어 과정을 시작한 학생이 없습니다. 학생에게 <b>{academy_code ? `#/a/${academy_code}/korean` : '한국어 과정'}</b> 링크를 보내 주세요.
                      </td></tr>
                    ) : (data?.students || []).filter((s) => !showRedOnly || s.status === 'red').map((s) => (
                      <tr key={s.student_id} className="border-b border-slate-50 last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{s.student_name}</p>
                          <p className="text-[11px] text-slate-400">{[s.student_number, s.class_name].filter(Boolean).join(' · ')}</p>
                        </td>
                        <td className="px-2 py-3 text-center">
                          {s.level_label
                            ? <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{s.level_label}</span>
                            : <span className="text-[10px] text-slate-300">-</span>}
                        </td>
                        <td className="px-2 py-3 text-center">
                          <p className="text-[11px] font-bold text-slate-700" data-testid={`korean-week-${s.student_id}`}>주 {s.week?.achievedDays || 0}/3</p>
                          <p className="text-[10px] text-slate-400">{s.week?.totalMinutes || 0}/60분</p>
                        </td>
                        <td className="px-2 py-3 text-center">
                          {s.status === 'red'
                            ? <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700" data-testid={`korean-status-${s.student_id}`}>🔴 미달성</span>
                            : s.status === 'ok'
                              ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">🟢 달성</span>
                              : <span className="text-[10px] text-slate-300">-</span>}
                        </td>
                        {(data?.stages || []).map((stage) => {
                          const known = s.by_stage?.[stage.id] || 0;
                          const pct = stage.cards ? Math.round((known / stage.cards) * 100) : 0;
                          const done = known >= stage.cards;
                          return (
                            <td key={stage.id} className="px-2 py-3 text-center">
                              <span
                                className="inline-flex min-w-[46px] items-center justify-center rounded-full px-2 py-1 text-[11px] font-bold"
                                style={done
                                  ? { backgroundColor: '#ECFDF5', color: '#047857' }
                                  : known > 0 ? { backgroundColor: '#FFF7ED', color: '#B45309' } : { backgroundColor: '#F1F5F9', color: '#94A3B8' }}
                                data-testid={`korean-cell-${s.student_id}-${stage.id}`}
                              >
                                {known}/{stage.cards}
                              </span>
                              <div className="mt-1.5"><Bar percent={pct} color={done ? '#10B981' : accent} /></div>
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 text-center">
                          <p className="text-sm font-bold" style={{ color: accent }}>{s.percent}%</p>
                          <p className="text-[10px] text-slate-400">{s.known}/{s.total}</p>
                        </td>
                        <td className="px-3 py-3 text-center">
                          {s.game_plays > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">
                              <Trophy className="h-3 w-3" />{s.game_best}점 · {s.game_plays}회
                            </span>
                          ) : <span className="text-[11px] text-slate-300">-</span>}
                        </td>
                        <td className="px-2 py-3 text-center" data-testid={`korean-docs-${s.student_id}`}>
                          {s.card_no || s.cert_no ? (
                            <div className="flex flex-col items-center gap-1">
                              {s.card_no ? (
                                <a
                                  href={`#/verify/korean/${encodeURIComponent(s.card_no)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                                  title={`${s.card_no} 진위 확인`}
                                >학생증 ✓</a>
                              ) : null}
                              {s.cert_no ? (
                                <a
                                  href={`#/verify/korean/${encodeURIComponent(s.cert_no)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                                  title={`${s.cert_no} 진위 확인`}
                                >수료증 ✓</a>
                              ) : null}
                            </div>
                          ) : <span className="text-[10px] text-slate-300">-</span>}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-500">
                          {s.last_at ? new Date(s.last_at).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <p className="text-[11px] leading-relaxed text-slate-400">
            학생이 카드에서 <b>알아요(통과)</b>를 누르거나 단계 게임을 마치면 이 표에 바로 반영됩니다.
            학생이 학생증·수료증을 발급받으면 <b>학생증·수료증</b> 칸에 번호가 붙고, 누르면 진위확인 화면이 열립니다.
            수업에서는 학생들이 많이 막힌 단계 칸만 보고 3분 짚어 주세요.
          </p>
        </>
      )}
    </div>
  );
}
