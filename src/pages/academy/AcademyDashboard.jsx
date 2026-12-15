import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { useAuth } from '@/lib/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import AcademyLogo from '@/components/academy/AcademyLogo';
import BattlelingoCard from '@/components/academy/BattlelingoCard';
import ParentReportDialog from '@/components/academy/ParentReportDialog';
import HomeworkIncompletePanel from '@/components/academy/HomeworkIncompletePanel';
import {
  Lock,
  Users,
  UserCog,
  Layers,
  Copy,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Wallet,
  BarChart3,
  AlertCircle,
  CheckCircle2,
  BellRing,
  ClipboardCheck,
  TrendingUp,
  FileText,
} from 'lucide-react';
import * as people from '@/lib/academyPeople';
import * as attendanceApi from '@/lib/academyAttendance';
import { getDashboardOverview } from '@/lib/academyDashboard';
import { getRetentionRadar } from '@/lib/academyOps';
import { requestNotificationPermission, notificationPermission, todayLabel } from '@/lib/parentReport';
import { useToast } from '@/components/ui/use-toast';

const ROLE_LABEL = {
  ACADEMY_OWNER: '학원 대표',
  ACADEMY_ADMIN: '학원 관리자',
};

const STATUS_LABEL = {
  PENDING: '학습 전',
  IN_PROGRESS: '학습 중',
  PRESENT_AUTO: '학습 완료',
  PRESENT_MANUAL: '출석 인정',
  EXCUSED: '공결',
  ABSENT: '결석',
  NO_REQUIREMENT: '필수 학습 없음',
};

const STATUS_TONE = {
  PRESENT_AUTO: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PRESENT_MANUAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EXCUSED: 'bg-sky-50 text-sky-700 border-sky-200',
  ABSENT: 'bg-rose-50 text-rose-700 border-rose-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  PENDING: 'bg-slate-100 text-slate-600 border-slate-200',
  NO_REQUIREMENT: 'bg-slate-100 text-slate-500 border-slate-200',
};

const RISK_TONE = {
  HIGH: 'bg-rose-500',
  MEDIUM: 'bg-amber-500',
  LOW: 'bg-slate-300',
};

const QUICK_ACTIONS = [
  { to: '/academy/attendance', label: '출석관리', desc: '결석 → 보강 발급', icon: CalendarCheck },
  { to: '/academy/assignments', label: '숙제관리', desc: '오늘 학습 세트', icon: ClipboardList },
  { to: '/academy/homework', label: '게임 숙제 현황', desc: '미완료·지연 학생', icon: ClipboardCheck },
  { to: '/academy/growth', label: '성장 그래프', desc: '주간·회차 상승 추이', icon: TrendingUp },
  { to: '/academy/worksheet', label: '시험지·QR 생성기', desc: '교재 → 시험지+복습QR', icon: FileText },
  { to: '/academy/tuition', label: '원생 수납관리', desc: '할인·미납 정산', icon: Wallet },
  { to: '/academy/analytics', label: '학습통계', desc: '반·학생 추이', icon: BarChart3 },
];

function Metric({ label, value, accent }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`text-lg font-semibold mt-0.5 ${accent || 'text-slate-900'}`}>
        {value}
      </p>
    </div>
  );
}

function PartialTag() {
  return (
    <span className="text-[10px] text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded whitespace-nowrap">
      일부 데이터 기준
    </span>
  );
}

function SkeletonCard() {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
        <div className="h-3 w-32 bg-slate-50 rounded animate-pulse mt-2" />
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-16 bg-slate-100 rounded animate-pulse" />
              <div className="h-5 w-10 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AcademyDashboard() {
  const { academy, academy_name, academy_code, academy_role, primary_color } = useCurrentAcademy();
  const { user } = useAuth();
  const { toast } = useToast();
  const [counts, setCounts] = useState({ students: null, teachers: null, classes: null });
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(null);
  const [radar, setRadar] = useState(null);
  const [radarLoading, setRadarLoading] = useState(true);
  const [daily, setDaily] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [notifyState, setNotifyState] = useState(notificationPermission());
  const [notifyBusy, setNotifyBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [sRes, tRes, cRes] = await Promise.all([
        people.student_list(),
        people.teacher_list(),
        people.class_list(),
      ]);
      if (!active) return;
      setCounts({
        students: sRes.success ? sRes.data.students.length : null,
        teachers: tRes.success ? tRes.data.teachers.length : null,
        classes: cRes.success ? cRes.data.classes.length : null,
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    const res = await getDashboardOverview();
    if (res.success) {
      setOverview(res.data);
      setOverviewError(null);
    } else {
      setOverviewError(res.error_message || '운영 현황을 불러오지 못했습니다.');
    }
    setOverviewLoading(false);
  }, []);

  const loadRadar = useCallback(async () => {
    setRadarLoading(true);
    const res = await getRetentionRadar();
    if (res.success) setRadar(res.data);
    else setRadar(null);
    setRadarLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([loadOverview(), loadRadar()]);
      const dailyRes = await attendanceApi.listDailyAttendance({ page: 1, page_size: 25 });
      if (!active) return;
      setDaily(dailyRes && dailyRes.ok ? dailyRes : null);
    })();
    return () => {
      active = false;
    };
  }, [loadOverview, loadRadar]);

  const COUNT_CARDS = [
    { label: '학생 수', value: counts.students, icon: Users },
    { label: '강사 수', value: counts.teachers, icon: UserCog },
    { label: '반 수', value: counts.classes, icon: Layers },
  ];

  const riskSummary = radar?.summary || null;
  const riskRows = radar?.students || [];
  const dailyDate = daily?.date || overview?.date;
  const dateLabel = dailyDate
    ? `${Number(String(dailyDate).slice(5, 7))}월 ${Number(String(dailyDate).slice(8, 10))}일`
    : todayLabel();
  const dailyStudents = daily?.students || [];

  const radarById = {};
  for (const r of riskRows) radarById[r.student_id] = r;

  async function onRequestNotify() {
    if (notifyBusy) return;
    setNotifyBusy(true);
    const result = await requestNotificationPermission();
    setNotifyState(result);
    setNotifyBusy(false);
    if (result === 'granted') toast({ title: '학부모 알림 권한이 허용되었습니다.' });
    else if (result === 'denied') toast({ title: '브라우저에서 알림이 차단되어 있어요. 앱 안 알림으로 표시됩니다.' });
    else if (result === 'unsupported') toast({ title: '이 브라우저는 알림을 지원하지 않아 앱 안 알림으로 표시됩니다.' });
  }

  function openReport(student) {
    const row = radarById[student.student_id];
    const att = student.attendance || {};
    setReportTarget({
      studentName: student.student_name,
      className: student.class_name,
      status: att.status,
      completed: att.completed_item_count,
      required: att.required_item_count,
      weekSessions: row?.week_sessions,
      weekAccuracy: row?.week_accuracy,
      signals: row?.signals,
    });
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 관리 홈 · {dateLabel} 운영 요약</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={notifyState === 'granted' ? 'outline' : 'default'}
            onClick={onRequestNotify}
            disabled={notifyBusy}
            className={notifyState === 'granted' ? 'border-emerald-200 text-emerald-700' : ''}
          >
            {notifyState === 'granted' ? <CheckCircle2 className="w-4 h-4 mr-1.5" /> : <BellRing className="w-4 h-4 mr-1.5" />}
            {notifyState === 'granted' ? '알림 허용됨' : '학부모 알림 받기'}
          </Button>
        </div>
      </div>

      {/* 학원 요약 카드 */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <AcademyLogo size={56} />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-900 truncate">
                {academy_name}
              </h2>
              <p className="text-sm text-slate-400 font-mono">{academy_code}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">운영 상태</p>
              <div className="mt-1">
                <StatusBadge value={academy?.status} />
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">계약 상태</p>
              <div className="mt-1">
                <ContractBadge value={academy?.contract_status} />
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">내 역할</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {ROLE_LABEL[academy_role] || academy_role || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">로그인 사용자</p>
              <p className="mt-1 text-sm font-medium text-slate-900 truncate">
                {user?.full_name || user?.email || '-'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 인원/반 현황 (실제 데이터 기반) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {COUNT_CARDS.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="border-slate-200 shadow-sm">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-400">{c.label}</p>
                  <p className="text-2xl font-semibold text-slate-900 mt-0.5">
                    {c.value === null ? (
                      <span className="text-slate-300">-</span>
                    ) : (
                      c.value
                    )}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 이탈 위험 경보 */}
      <Card className="border-rose-200 shadow-sm overflow-hidden">
        <CardHeader className="pb-3 bg-gradient-to-r from-rose-50 to-white">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              🚨 이탈 위험 경보
            </CardTitle>
            {riskSummary && (
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] border-rose-200 text-rose-600 bg-white">
                  위험 {riskSummary.high}명
                </Badge>
                <Badge variant="outline" className="text-[10px] border-amber-200 text-amber-600 bg-white">
                  주의 {riskSummary.medium}명
                </Badge>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-400">
            연속 결석 · 숙제 미완료 · 정답률 하락 · 장기 미접속을 자동으로 감지했습니다.
          </p>
        </CardHeader>
        <CardContent className="pt-3">
          {radarLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : riskRows.length === 0 ? (
            <div className="flex items-center gap-2 py-3 text-sm text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              지금은 이탈 위험 신호가 잡힌 학생이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {riskRows.slice(0, 5).map((r) => (
                <div key={r.student_id} className="py-2.5 flex items-center gap-3">
                  <div className={`w-1.5 h-9 rounded-full shrink-0 ${RISK_TONE[r.risk_level] || 'bg-slate-300'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-slate-900 truncate">{r.student_name}</p>
                      <span className="text-[11px] text-slate-400 truncate">{r.class_name}</span>
                    </div>
                    <p className="text-[11.5px] text-slate-500 mt-0.5 truncate">
                      {(r.signals || []).join(' · ')}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 shrink-0">{r.risk_score}</span>
                  <Button asChild size="sm" variant="outline" className="h-7 px-2 text-[11px] shrink-0">
                    <Link to="/academy/attendance">
                      보강
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
          {riskRows.length > 5 && (
            <p className="text-[11px] text-slate-400 pt-2">
              외 {riskRows.length - 5}명 · 출석관리에서 전체 학생 상태를 확인하세요.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 게임 숙제 미완료자 현황 */}
      <HomeworkIncompletePanel variant="compact" />

      {/* 오늘 운영 요약 (READ-ONLY Backend 집계) */}
      {overviewLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : overviewError ? (
        <Card className="border-red-200 shadow-sm">
          <CardContent className="p-5 flex items-center gap-2">
            <span className="text-sm text-red-500">{overviewError}</span>
          </CardContent>
        </Card>
      ) : overview ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* A. 오늘 출석 현황 (현재 기록된 출석 기준) */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">오늘 출석 현황</CardTitle>
                {overview.attendance?.partial && <PartialTag />}
              </div>
              <p className="text-xs text-slate-400">현재 기록된 출석 기준</p>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="출석 완료" value={overview.attendance.present_total} accent="text-emerald-600" />
                <Metric label="자동 출석" value={overview.attendance.present_auto} />
                <Metric label="수동 출석" value={overview.attendance.present_manual} />
                <Metric label="학습 중" value={overview.attendance.in_progress} />
                <Metric label="결석" value={overview.attendance.absent} accent="text-red-600" />
                <Metric label="공결" value={overview.attendance.excused} />
                <Metric label="학습 전" value={overview.attendance.pending} />
                <Metric label="기록 합계" value={overview.attendance.recorded_total} />
              </div>
            </CardContent>
          </Card>

          {/* B. 오늘 숙제 현황 */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">오늘 숙제 현황</CardTitle>
                {overview.assignments?.partial && <PartialTag />}
              </div>
              <p className="text-xs text-slate-400">오늘 기준 생성된 숙제</p>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="전체" value={overview.assignments.total} />
                <Metric label="게시됨" value={overview.assignments.published} accent="text-emerald-600" />
                <Metric label="임시저장" value={overview.assignments.draft} />
                <Metric label="취소" value={overview.assignments.cancelled} />
                <Metric label="출석 반영" value={overview.assignments.attendance_required_published} accent="text-indigo-600" />
                <Metric label="보관" value={overview.assignments.archived} />
              </div>
            </CardContent>
          </Card>

          {/* C. 최근 7일 학습 현황 */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">최근 7일 학습 현황</CardTitle>
                {overview.learning_7d?.partial && <PartialTag />}
              </div>
              <p className="text-xs text-slate-400">오늘 포함 최근 7일</p>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="학습 결과 수" value={overview.learning_7d.result_count} />
                <Metric label="참여 학생" value={overview.learning_7d.unique_student_count} />
                <Metric
                  label="평균 정답률"
                  value={
                    overview.learning_7d.result_count > 0
                      ? `${overview.learning_7d.average_accuracy}%`
                      : '-'
                  }
                  accent="text-blue-600"
                />
                <Metric label="활성 일수" value={overview.learning_7d.active_days} />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 학부모 안심 리포트 */}
      <Card className="border-indigo-200 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              🔔 오늘 학부모 알림
            </CardTitle>
            <Badge variant="outline" className="text-[10px] border-indigo-200 text-indigo-600 bg-indigo-50">
              리포트 복사 → 카톡·문자에 붙여 넣기
            </Badge>
          </div>
          <p className="text-xs text-slate-400">
            {dateLabel} 학습 현황 기준 · 학생별 버튼 한 번으로 안심 리포트를 만들고 알림을 테스트합니다.
          </p>
        </CardHeader>
        <CardContent className="pt-0">
          {!daily ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : dailyStudents.length === 0 ? (
            <div className="py-4 text-sm text-slate-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              오늘 표시할 학생 기록이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {dailyStudents.slice(0, 6).map((s) => {
                const att = s.attendance || {};
                const status = att.status || 'PENDING';
                const done = att.completed_item_count ?? 0;
                const need = att.required_item_count ?? 0;
                return (
                  <div key={s.student_id} className="py-2.5 flex items-center gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-900 truncate">{s.student_name}</p>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${STATUS_TONE[status] || STATUS_TONE.PENDING}`}>
                          {STATUS_LABEL[status] || status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {s.class_name || '반 미배정'} · 오늘 학습 {done}/{need}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] shrink-0" onClick={() => openReport(s)}>
                      <Copy className="w-3 h-3 mr-1" />
                      리포트
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          {dailyStudents.length > 6 && (
            <p className="text-[11px] text-slate-400 pt-2">
              외 {dailyStudents.length - 6}명은 출석관리에서 확인할 수 있습니다.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 배틀링고 전국 대항전 연동 */}
      <BattlelingoCard academyName={academy_name} academyCode={academy_code} />

      {/* 빠른 실행 */}
      <div>
        <p className="text-xs font-medium text-slate-400 mb-2">빠른 실행</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {QUICK_ACTIONS.map((q) => {
            const Icon = q.icon;
            return (
              <Link
                key={q.to}
                to={q.to}
                className="rounded-xl border border-slate-200 bg-white p-3 hover:border-slate-300 hover:shadow-sm transition-all"
              >
                <Icon className="w-4 h-4 text-slate-500" />
                <p className="text-sm font-medium text-slate-900 mt-2">{q.label}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{q.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 운영 안내 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">운영 안내</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <p className="text-sm text-slate-600 leading-relaxed">
            <span className="font-semibold" style={{ color: primary_color }}>
              {academy_name}
            </span>{' '}
            원장님, 오늘도 수고 많으십니다. 아래 기능은 실제 학원 데이터로 바로 동작합니다.
          </p>
          <ul className="text-[12.5px] text-slate-500 space-y-1.5 leading-relaxed">
            <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" /> 출석관리에서 결석 처리와 동시에 보강 게임 미션이 자동 발급됩니다.</li>
            <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" /> AI 비서는 학원 데이터 안에서 바로 답합니다 — 별도 AI 키 없이 동작합니다.</li>
            <li className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" /> 원생 수납관리에서 형제·장기 할인, 중도 등록 일할, 보강 차감이 자동 계산됩니다.</li>
            <li className="flex gap-1.5"><Lock className="w-3.5 h-3.5 text-slate-300 mt-0.5 shrink-0" /> 이 브라우저에 저장된 데이터는 데모용이며, 실제 운영 시 Firebase 동기화와 결제 시크릿 연결이 필요합니다.</li>
          </ul>
        </CardContent>
      </Card>

      <ParentReportDialog
        open={!!reportTarget}
        onOpenChange={(v) => { if (!v) setReportTarget(null); }}
        academyName={academy_name}
        studentName={reportTarget?.studentName}
        className={reportTarget?.className}
        status={reportTarget?.status}
        completed={reportTarget?.completed}
        required={reportTarget?.required}
        weekSessions={reportTarget?.weekSessions}
        weekAccuracy={reportTarget?.weekAccuracy}
        signals={reportTarget?.signals}
        dateLabel={dateLabel}
      />
    </div>
  );
}
