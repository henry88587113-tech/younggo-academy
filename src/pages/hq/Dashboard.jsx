import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { hq_getDashboardOverview } from '@/lib/hqDashboard';
import { AUDIT_ACTION_LABELS } from '@/lib/hqLogs';
import { listFranchiseInquiries } from '@/lib/franchise';
import {
  Building2,
  ArrowRight,
  Plus,
  Activity,
  FileSignature,
  Ban,
  Layers,
  Users,
  Gamepad2,
  TrendingUp,
  Trophy,
  ScrollText,
  Upload,
  BarChart3,
  Loader2,
  AlertCircle,
  Globe,
  Store,
  Swords,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import AcademySiteButton from '@/components/hq/AcademySiteButton';
import HQLearningOpsPanel from '@/components/hq/HQLearningOpsPanel';
import { useAcademySiteConfigMap } from '@/lib/academySiteStatus';

function StatCard({ icon: Icon, label, value, tone }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    emerald: 'bg-emerald-50 text-emerald-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1">{value}</p>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${tones[tone]}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// 가맹점 공개 홈페이지 바로가기의 기준이 되는 모범 가맹점
const MODEL_SITE_CODE = 'ACE-ENG';

const QUICK_ACTIONS = [
  { to: '/hq/academies', label: '학원 관리', icon: Building2 },
  { to: '/hq/students', label: '학생 관리', icon: Users },
  { to: '/hq/games', label: '게임 관리', icon: Gamepad2 },
  // 수업 대결방·16:9 중계화면 바로가기 (2026-12-17) — 방 코드만 넣으면 중계가 열린다
  { to: '/battle', label: '⚔️ 수업 대결방·중계', icon: Swords },
  { to: '/hq/analytics', label: '통계 보기', icon: BarChart3 },
  { to: '/hq/csv-import', label: 'CSV 업로드', icon: Upload },
  { to: '/hq/logs', label: '로그 보기', icon: ScrollText },
];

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

export default function Dashboard() {
  const { selectedAcademy } = useSelectedAcademy();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // 학원별 공개 홈페이지 상태(AcademySiteConfig.published) — 학원마다 요청하지 않고 1회 batch 조회
  const { map: siteConfigMap } = useAcademySiteConfigMap();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_getDashboardOverview({
      academy_id: selectedAcademy?.id || null,
    });
    if (res.success) {
      setData(res.data);
    } else {
      setError(res.error_message || '데이터를 불러올 수 없습니다.');
      setData(null);
    }
    setLoading(false);
  }, [selectedAcademy?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 가맹신청 승인 대기 건수 — Dashboard에서 바로 승인 화면으로 갈 수 있게 한다.
  const [pendingFranchise, setPendingFranchise] = useState(0);
  useEffect(() => {
    let active = true;
    listFranchiseInquiries({ status: 'NEW' }).then((res) => {
      if (!active) return;
      if (res?.success) setPendingFranchise(res.data?.counts?.NEW ?? 0);
    });
    return () => {
      active = false;
    };
  }, []);

  const scopeLabel = selectedAcademy
    ? `${selectedAcademy.academy_name} 현황`
    : '전체 현황';

  // 모범 가맹점(ACE-ENG) — 공개 홈페이지 바로가기 기준.
  // 원장님이 사이트 주소(슬러그)를 바꾼 경우에도 링크가 끊기지 않도록,
  // ACE-ENG 이 없으면 공개 중인 학원 중 첫 번째를 기준으로 삼는다.
  const recentAcademies = data?.recent_academies || [];
  const modelAcademy =
    recentAcademies.find((a) => a.academy_code === MODEL_SITE_CODE) ||
    recentAcademies.find((a) => siteConfigMap[a.id]?.published) ||
    null;
  const modelSiteCode = modelAcademy?.academy_code || MODEL_SITE_CODE;

  return (
    <div className="space-y-6 pb-24">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
            <Badge variant={selectedAcademy ? 'default' : 'secondary'} className="text-xs">
              {selectedAcademy ? '선택 학원 현황' : '전체 현황'}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{scopeLabel}</p>
        </div>
        <Button asChild>
          <Link to="/hq/academies/new">
            <Plus className="w-4 h-4 mr-1.5" />
            학원 생성
          </Link>
        </Button>
      </div>

      {/* Loading / Error / Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <Card className="border-red-200">
          <CardContent className="p-6 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
            <p className="text-red-500 text-sm">{error}</p>
            <Button variant="outline" size="sm" onClick={loadData}>
              다시 시도
            </Button>
          </CardContent>
        </Card>
      ) : data ? (
        <>
          {/* 가맹신청 승인 대기 알림 */}
          {pendingFranchise > 0 && (
            <Card className="border-indigo-200 bg-indigo-50/60 shadow-sm">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-indigo-900 flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-indigo-600" />
                    가맹점 신청 <span className="text-indigo-700">{pendingFranchise}건</span>이 승인을 기다리고 있어요
                  </p>
                  <p className="text-xs text-indigo-700/80 mt-1">
                    승인 버튼 한 번으로 학원 사이트와 임시 주소, 원장님 계정이 자동으로 만들어집니다.
                  </p>
                </div>
                <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 shrink-0">
                  <Link to="/hq/franchise-inquiries">
                    가맹신청 관리로 가기
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* 가맹점 공개 홈페이지 바로가기 */}
          <Card className="border-slate-200 shadow-sm bg-slate-50/60">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-slate-500" />
                  학원 공개 홈페이지
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  가맹점이 실제로 보는 공개 홈페이지를 새 탭에서 엽니다. (모범 가맹점{' '}
                  <span className="font-mono">{modelSiteCode}</span> ·{' '}
                  <span className="font-mono">{'#/a/{학원코드}'}</span>)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <AcademySiteButton
                  code={modelSiteCode}
                  published={modelAcademy ? siteConfigMap[modelAcademy.id]?.published ?? null : null}
                  label="학원 홈페이지 보기"
                  variant="default"
                />
                <Button asChild variant="outline" size="sm">
                  <Link to="/hq/academies">
                    학원별 바로가기
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Academy Overview */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
              학원 현황
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                icon={Layers}
                label="전체 학원 수"
                value={data.academy_overview.total_academies}
                tone="slate"
              />
              <StatCard
                icon={Activity}
                label="ACTIVE 학원"
                value={data.academy_overview.active_academies}
                tone="emerald"
              />
              <StatCard
                icon={FileSignature}
                label="TRIAL 계약"
                value={data.academy_overview.trial_academies}
                tone="blue"
              />
              <StatCard
                icon={Ban}
                label="SUSPENDED 학원"
                value={data.academy_overview.suspended_academies}
                tone="amber"
              />
            </div>
          </div>

          {/* Operational Counts */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
              운영 현황
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                icon={Users}
                label="학생 수"
                value={data.counts.students}
                tone="slate"
              />
              <StatCard
                icon={Gamepad2}
                label="활성 게임 설정"
                value={data.counts.active_game_configs}
                tone="indigo"
              />
              <StatCard
                icon={Trophy}
                label="총 학습 결과"
                value={data.counts.total_game_results}
                tone="blue"
              />
              <StatCard
                icon={TrendingUp}
                label="최근 7일 플레이"
                value={data.learning_7d.plays}
                tone="purple"
              />
            </div>
          </div>

          {/* 게임 숙제 미완료 · 학습 효과 상승 (전 학원) */}
          <HQLearningOpsPanel />

          {/* Learning Summary + Recent Activity */}
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Learning Summary */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-slate-500" />
                  최근 7일 학습 현황
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <span className="text-sm text-slate-500">참여 학생 수</span>
                  <span className="text-sm font-semibold text-slate-900">
                    {data.learning_7d.participating_students}명
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <span className="text-sm text-slate-500">평균 정답률</span>
                  <span className="text-sm font-semibold text-slate-900">
                    {data.learning_7d.plays > 0
                      ? `${data.learning_7d.avg_accuracy}%`
                      : '-'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-sm text-slate-500">
                    가장 많이 플레이된 게임
                  </span>
                  <span className="text-sm font-semibold text-slate-900 text-right">
                    {data.learning_7d.top_game
                      ? `${data.learning_7d.top_game.game_name} (${data.learning_7d.top_game.plays}회)`
                      : '-'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ScrollText className="w-4 h-4 text-slate-500" />
                  최근 활동
                </CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/hq/logs">
                    전체 보기
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.recent_activity.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">
                    최근 활동 기록이 없습니다.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.recent_activity.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {AUDIT_ACTION_LABELS[log.action] || log.action}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {log.target_label || log.target_type}
                            {log.academy_name ? ` · ${log.academy_name}` : ''}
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
          </div>

          {/* Recent Academies */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-500" />
                최근 등록 학원
              </CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to="/hq/academies">
                  전체 보기
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data.recent_academies.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  등록된 학원이 없습니다.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recent_academies.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors gap-2"
                    >
                      <Link
                        to={`/hq/academies/${a.id}`}
                        className="flex items-center gap-3 min-w-0 flex-1"
                      >
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: a.primary_color || '#2563EB' }}
                        >
                          <span className="text-white text-xs font-semibold">
                            {(a.academy_name || '?').charAt(0)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {a.academy_name}
                          </p>
                          <p className="text-xs text-slate-400 font-mono">
                            {a.academy_code}
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge value={a.status} />
                        <ContractBadge value={a.contract_status} />
                        <AcademySiteButton
                          code={a.academy_code}
                          published={siteConfigMap[a.id]?.published ?? null}
                          label="홈페이지"
                          variant="ghost"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
              빠른 이동
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;
                return (
                  <Button key={action.to} asChild variant="outline" size="sm">
                    <Link to={action.to}>
                      <Icon className="w-4 h-4 mr-1.5" />
                      {action.label}
                    </Link>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Payment note (미구현 유지) */}
          <Card className="border-dashed border-slate-200 bg-slate-50/50">
            <CardContent className="p-5">
              <p className="text-xs text-slate-400">
                결제 기능은 추후 제공 예정입니다.
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}