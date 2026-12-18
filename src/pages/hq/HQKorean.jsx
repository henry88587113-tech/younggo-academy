import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader2, RefreshCw, School, ExternalLink, CheckCircle2, AlertCircle, Trophy, Users, BookOpen, Wrench, AlertTriangle, Swords,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { korean_setupDirectAcademy, korean_hqProgress } from '@/lib/koreanCourse';
import KoreanRedAlertPanel from '@/components/korean/KoreanRedAlertPanel.jsx';
import KoreanVideoPanel from '@/components/korean/KoreanVideoPanel.jsx';
import KoreanVideoSettings from '@/components/korean/KoreanVideoSettings.jsx';
import KoreanApplicationsPanel from '@/components/korean/KoreanApplicationsPanel.jsx';
import KoreanWebzineSteps from '@/components/academy/KoreanWebzineSteps.jsx';
import KoreanProofReport from '@/components/academy/KoreanProofReport.jsx';
import KoreanBrandBadge from '@/components/korean/KoreanBrandBadge.jsx';
import { seedAcademyOwnerIndexes } from '@/lib/academyOwnerIndex.js';
import { KOREAN_ACADEMY_CODE, KOREAN_ACADEMY_NAME } from '@/data/koreanCourse.js';

/**
 * HQLayout > 한국어 직영 (본사 전용)
 *   #/hq/korean
 *
 * ① 직영 가맹점 세팅 — '코리언클릭 국제교육원' 학원·홈페이지·반·데모 학생을 한 번에 만든다(여러 번 눌러도 안전).
 * ② 운영 현황 — 학생별 왕초보 6단계 진행·게임 점수 (학생 이력이 쌓이는 그대로 보인다).
 */
function Bar({ percent, color }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, percent)}%`, backgroundColor: color }} />
    </div>
  );
}

export default function HQKorean() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [setting, setSetting] = useState(false);
  const [setupSteps, setSetupSteps] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showRedOnly, setShowRedOnly] = useState(false);
  const accent = '#B4232A';

  const load = useCallback(async () => {
    setLoading(true);
    const res = await korean_hqProgress(KOREAN_ACADEMY_CODE);
    if (res.success) {
      setData(res.data);
      setError(null);
    } else {
      setError(res.error_message || '직영 가맹점 현황을 불러오지 못했습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  /** 2027 신청서 접근 권한 점검 — 원장 계정 인덱스를 본사 세션에서 만든다(규칙: create=본사만) */
  async function onFixOwnerIndex(academyId, academyCode) {
    if (!academyId) {
      toast({ variant: 'destructive', title: '학원 정보가 없습니다.', description: '직영 가맹점 세팅을 먼저 실행해 주세요.' });
      return;
    }
    try {
      const res = await seedAcademyOwnerIndexes(academyId, academyCode || '');
      toast({
        title: '신청서 접근 권한을 점검했습니다.',
        description: `원장·관리자 ${res.checked}명 중 ${res.written}명 연결 · ${res.skipped}명은 아직 로그인(Firebase 계정) 전입니다.`,
      });
    } catch (e) {
      toast({ variant: 'destructive', title: '점검하지 못했습니다.', description: e?.message || '잠시 뒤 다시 시도해 주세요.' });
    }
  }

  async function runSetup() {
    setSetting(true);
    setSetupSteps(null);
    const res = await korean_setupDirectAcademy();
    setSetting(false);    if (res.success) {
      setSetupSteps(res.data?.steps || []);
      toast({ title: '코리언클릭 국제교육원 직영 가맹점을 세팅했습니다.', description: (res.data?.steps || []).join(' · ') });
      load();
    } else {
      toast({ title: '세팅에 실패했습니다.', description: res.error_message || '잠시 후 다시 시도해 주세요.' });
    }
  }

  const academy = data?.academy;
  const summary = data?.summary;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">한국어 직영 가맹점</h1>
          <p className="mt-0.5 text-sm text-slate-500">{KOREAN_ACADEMY_NAME} · 카드형 웹진 10단계 · 하나 쌤 주 1회 말하기 운영 현황</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" className="bg-[#B4232A] text-white hover:bg-[#9c1e24]" data-testid="hq-korean-open-academy">
            <Link to="/academy/korean">
              <School className="mr-1.5 h-3.5 w-3.5" /> 코리언클릭 원장 화면으로 열기
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild data-testid="hq-korean-battle">
            <Link to="/battle">
              <Swords className="mr-1.5 h-3.5 w-3.5" /> 수업 대결방·중계화면
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 새로 고침
          </Button>
        </div>
      </div>

      <KoreanBrandBadge accent={accent} />

      {/* 본사 화면과 원장 화면이 다르다는 안내 — 성헌님이 헷갈리지 않게 맨 위에 둔다 */}
      <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4 text-[12px] leading-relaxed text-slate-600">
        <p className="font-bold text-slate-900">이 화면은 <b>본사(전체 가맹점 관리)</b> 화면입니다.</p>
        <p className="mt-1">
          코리언클릭 학원 사이트 설정 · 학생 관리 · 주 3회 빨간불 · 30초 영상은{' '}
          <Link to="/academy/korean" className="font-bold text-[#B4232A] underline underline-offset-2">코리언클릭 원장 화면</Link>
          에서 학원장 권한으로 단독 관리합니다. (본사 메뉴 → <b>가맹점(원장) → 코리언클릭 원장 화면</b>)
        </p>
      </div>

      {/* ① 세팅 */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: accent }}>
                <School className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {academy ? `${academy.academy_name} (${academy.academy_code})` : '아직 세팅되지 않았습니다'}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  학원 · 공개 홈페이지 · 왕초보 A반 · 데모 학생 3명을 한 번에 만듭니다. 여러 번 눌러도 같은 값으로 갱신됩니다.
                </p>
                {setupSteps?.length ? (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> {setupSteps.join(' · ')}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {academy ? (
                <>
                  <Link
                    to={`/a/${academy.academy_code}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> 공개 홈페이지
                  </Link>
                  <Link
                    to={`/a/${academy.academy_code}/korean`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> 학생 학습 화면
                  </Link>
                </>
              ) : null}
              <Button size="sm" onClick={runSetup} disabled={setting} data-testid="hq-korean-setup">
                {setting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wrench className="mr-1.5 h-3.5 w-3.5" />}
                {academy ? '다시 세팅' : '직영 가맹점 세팅'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
      ) : error ? (
        <Card><CardContent className="flex items-center gap-2 p-6 text-sm text-rose-600"><AlertCircle className="h-4 w-4" />{error}</CardContent></Card>
      ) : !academy ? (
        <Card><CardContent className="p-8 text-center text-sm text-slate-500">
          위의 <b>직영 가맹점 세팅</b>을 누르면 학원·홈페이지·반·데모 학생이 만들어지고, 여기에 학생별 진행이 나타납니다.
        </CardContent></Card>
      ) : (
        <>
          {/* 📋 2027 모집 신청자 — 본사도 같은 신청서를 본다 */}
          <KoreanApplicationsPanel scope="hq" academyCode={academy?.academy_code || KOREAN_ACADEMY_CODE} accent={accent} />

          {/* 🔐 2027 신청서(개인정보) 접근 권한 점검 — 원장 계정 인덱스를 본사 세션에서 한 번 정리한다 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2" data-testid="hq-owner-index-card">
            <p className="text-[11px] leading-relaxed text-slate-500">
              <b className="text-slate-700">신청서 개인정보 보호</b> · 2027 신청서는 이 학원 원장(로그인)·본사만 열립니다.
              원장이 원장 화면에서 [2027 모집 신청자]를 못 보면 여기서 한 번 정리해 주세요.
            </p>
            <Button size="sm" variant="outline" onClick={() => onFixOwnerIndex(academy?.id, academy?.academy_code)} data-testid="hq-owner-index-fix">
              <Wrench className="mr-1.5 h-3.5 w-3.5" /> 신청서 접근 권한 점검
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><Users className="h-4 w-4" /><p className="text-xs">학생</p></div>
              <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="hq-korean-students">{summary?.students || 0}<span className="ml-1 text-sm font-medium text-slate-400">명</span></p>
              <p className="text-[11px] text-slate-400">학습 시작 {summary?.active_students || 0}명</p>
            </CardContent></Card>
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><BookOpen className="h-4 w-4" /><p className="text-xs">이번 주 평균 학습</p></div>
              <p className="mt-1 text-2xl font-bold" style={{ color: accent }}>{summary?.avg_minutes || 0}<span className="ml-1 text-sm font-medium text-slate-400">분</span></p>
              <Bar percent={Math.min(100, Math.round(((summary?.avg_minutes || 0) / 60) * 100))} color={accent} />
              <p className="text-[11px] text-slate-400">목표 60분 · 추적 {summary?.tracked || 0}명</p>
            </CardContent></Card>
            <Card><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><Trophy className="h-4 w-4" /><p className="text-xs">게임 도전</p></div>
              <p className="mt-1 text-2xl font-bold text-slate-900">{(data?.students || []).reduce((s, x) => s + (x.game_plays || 0), 0)}<span className="ml-1 text-sm font-medium text-slate-400">회</span></p>
              <p className="text-[11px] text-slate-400">최고 {(data?.students || []).reduce((m, x) => Math.max(m, x.game_best || 0), 0)}점</p>
            </CardContent></Card>
            <Card className={(summary?.red_students || 0) > 0 ? 'border-rose-200' : ''}><CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-400"><AlertTriangle className="h-4 w-4" /><p className="text-xs">이번 주 미달성</p></div>
              <p className={`mt-1 text-2xl font-bold ${(summary?.red_students || 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`} data-testid="hq-korean-red">
                {summary?.red_students || 0}<span className="ml-1 text-sm font-medium text-slate-400">명</span>
              </p>
              <p className="text-[11px] text-slate-400">추적 {summary?.tracked || 0}명 · 평균 {summary?.avg_minutes || 0}분</p>
            </CardContent></Card>
          </div>

          <KoreanProofReport proof={data?.proof} students={data?.students || []} accent={accent} title="40명 1년 실증 성과 리포트 (직영)" testId="hq-korean-proof" />

          <KoreanRedAlertPanel
            students={data?.students || []}
            academyName={academy?.academy_name || KOREAN_ACADEMY_NAME}
            accent={accent}
            onFilterRed={() => setShowRedOnly((v) => !v)}
          />

          <KoreanVideoSettings accent={accent} />
          <KoreanWebzineSteps students={data?.students || []} accent={accent} testId="hq-korean-webzine-steps" />
          <KoreanVideoPanel videos={data?.videos || []} accent={accent} />

          <Card><CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm" data-testid="hq-korean-table">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[11px] font-semibold text-slate-500">
                    <th className="px-4 py-3">학생</th>
                    <th className="px-2 py-3 text-center">반</th>
                    <th className="px-2 py-3 text-center">이번 주</th>
                    <th className="px-2 py-3 text-center">상태</th>
                    {(data?.stages || []).map((s) => <th key={s.id} className="px-2 py-3 text-center">{s.emoji} {s.title}</th>)}
                    <th className="px-3 py-3 text-center">전체</th>
                    <th className="px-3 py-3 text-center">게임</th>
                    <th className="px-4 py-3">마지막 학습</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.students || []).length === 0 ? (
                    <tr><td colSpan={(data?.stages || []).length + 7} className="px-4 py-10 text-center text-sm text-slate-400">아직 학생이 없습니다.</td></tr>
                  ) : (data?.students || []).filter((s) => !showRedOnly || s.status === 'red').map((s) => (
                    <tr key={s.student_id} className="border-b border-slate-50 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{s.student_name}</p>
                        <p className="text-[11px] text-slate-400">{[s.student_number, s.class_name].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="px-2 py-3 text-center">
                        {s.level_label
                          ? <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600" data-testid={`hq-korean-level-${s.student_id}`}>{s.level_label}</span>
                          : <span className="text-[10px] text-slate-300">-</span>}
                      </td>
                      <td className="px-2 py-3 text-center">
                        <p className="text-[11px] font-bold text-slate-700" data-testid={`hq-korean-week-${s.student_id}`}>주 {s.week?.achievedDays || 0}/3</p>
                        <p className="text-[10px] text-slate-400">{s.week?.totalMinutes || 0}/60분</p>
                      </td>
                      <td className="px-2 py-3 text-center">
                        {s.status === 'red'
                          ? <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700">🔴 미달성</span>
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
                              style={done ? { backgroundColor: '#ECFDF5', color: '#047857' }
                                : known > 0 ? { backgroundColor: '#FFF7ED', color: '#B45309' } : { backgroundColor: '#F1F5F9', color: '#94A3B8' }}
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
                        {s.game_plays > 0
                          ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700"><Trophy className="h-3 w-3" />{s.game_best}점 · {s.game_plays}회</span>
                          : <span className="text-[11px] text-slate-300">-</span>}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        {s.last_at ? new Date(s.last_at).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent></Card>

          <p className="text-[11px] leading-relaxed text-slate-400">
            학생이 학습 화면에서 <b>알아요(통과)</b>를 누르거나 단계 게임을 마치면 이 표에 바로 쌓입니다.
            로그인한 학생은 학원 데이터에 저장되고, 로그인 전에는 그 기기(브라우저)에만 저장됩니다.
          </p>
        </>
      )}
    </div>
  );
}
