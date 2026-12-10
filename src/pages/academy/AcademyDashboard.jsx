import React, { useState, useEffect } from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { useAuth } from '@/lib/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import AcademyLogo from '@/components/academy/AcademyLogo';
import { Lock, Users, UserCog, Layers } from 'lucide-react';
import * as people from '@/lib/academyPeople';
import { getDashboardOverview } from '@/lib/academyDashboard';

const ROLE_LABEL = {
  ACADEMY_OWNER: '학원 대표',
  ACADEMY_ADMIN: '학원 관리자',
};

const FUTURE = [
  '문제관리',
  'CSV 업로드',
  '게임',
  '랭킹',
  '통계',
  '결제',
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
  const [counts, setCounts] = useState({ students: null, teachers: null, classes: null });
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(null);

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

  useEffect(() => {
    let active = true;
    (async () => {
      setOverviewLoading(true);
      const res = await getDashboardOverview();
      if (!active) return;
      if (res.success) {
        setOverview(res.data);
        setOverviewError(null);
      } else {
        setOverviewError(res.error_message || '운영 현황을 불러오지 못했습니다.');
      }
      setOverviewLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const COUNT_CARDS = [
    { label: '학생 수', value: counts.students, icon: Users },
    { label: '강사 수', value: counts.teachers, icon: UserCog },
    { label: '반 수', value: counts.classes, icon: Layers },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">학원 관리 홈</p>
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

      {/* 안내 메시지 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">환영합니다</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600 leading-relaxed">
            <span className="font-semibold" style={{ color: primary_color }}>
              {academy_name}
            </span>{' '}
            관리자 페이지입니다.
            <br />
            현재 단계에서는 실제 학생 수, 문제 수, 게임 수 같은 데이터가 아직 존재하지 않으므로
            가짜 숫자를 표시하지 않습니다. 추후 기능 영역은 아래와 같이 예정되어 있습니다.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {FUTURE.map((f) => (
              <span
                key={f}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-400 border border-slate-200"
              >
                <Lock className="w-3 h-3" />
                {f}
                <span className="text-slate-300">· 추후 연결 예정</span>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}