import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import TutorUsageTable from '@/components/tutor/TutorUsageTable';
import ScheduledCallAdmin from '@/components/admin/ScheduledCallAdmin';
import {
  listTutorUsageLogs,
  summarizeUsage,
  GEMINI_DAILY_QUOTA_REF,
  HQ_OPEN_CODE,
  HQ_OPEN_NAME,
} from '@/lib/tutorUsageLog';

/**
 * HQAiTutor — 본사 관리자(#/hq/ai-tutor).
 *
 *  · 전체 학원 + 본사 공개 체험(#/intro/tutor)의 AI 튜터 이용 현황을 한 화면에 모은다.
 *  · 요약: 총 대화(턴) 수 · 오늘 이용자 · 오늘 대화량(무료 한도 500회 대비 참고치) · 이용자 수
 *  · 표: 누가(이름·이메일) 어디서(학원·구분) 몇 번 대화했는지 — 학원별 필터.
 *  · 기록은 튜터에서 1턴마다 Firestore tutor_usage_logs 에 자동 저장된다.
 */
export default function HQAiTutor() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState([]);
  const [remoteOk, setRemoteOk] = useState(true);
  const [academies, setAcademies] = useState([]);
  const [academyFilter, setAcademyFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const load = async (asRefresh = false) => {
    if (asRefresh) setRefreshing(true);
    else setLoading(true);
    const [usage, academyList] = await Promise.all([
      listTutorUsageLogs().catch(() => ({ rows: [], remote_ok: false })),
      base44.entities.Academy.list('academy_name', 200).catch(() => []),
    ]);
    setRows(usage.rows || []);
    setRemoteOk(usage.remote_ok !== false);
    setAcademies(academyList || []);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    load();
  }, []);

  const summary = summarizeUsage(rows);

  const filtered = useMemo(() => {
    let list = rows;
    if (academyFilter !== 'ALL') list = list.filter((r) => String(r.academy_code) === academyFilter);
    if (sourceFilter !== 'ALL') list = list.filter((r) => r.source_type === sourceFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => `${r.user_name || ''} ${r.user_email || ''} ${r.academy_name || ''}`.toLowerCase().includes(q));
    }
    return list;
  }, [rows, academyFilter, sourceFilter, search]);

  const academyOptions = useMemo(() => {
    const map = new Map();
    map.set(HQ_OPEN_CODE, HQ_OPEN_NAME);
    (academies || []).forEach((a) => {
      if (a?.academy_code) map.set(String(a.academy_code), a.academy_name || a.academy_code);
    });
    rows.forEach((r) => {
      if (r.academy_code && !map.has(String(r.academy_code))) map.set(String(r.academy_code), r.academy_name || r.academy_code);
    });
    return [...map.entries()];
  }, [academies, rows]);

  const quotaPct = Math.min(100, Math.round((summary.todayTurns / GEMINI_DAILY_QUOTA_REF) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-slate-900">
            👩‍🏫 AI 튜터 이용 현황
            <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-700">본사</Badge>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            전체 학원과 본사 공개 체험(<span className="font-mono text-[12px]">#/intro/tutor</span>)에서 누가 몇 번 대화했는지 실시간으로 모아 봅니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/intro/tutor" target="_blank" rel="noreferrer">
              📞 공개 체험 직접 해 보기 <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
            새로고침
          </Button>
        </div>
      </div>

      {!remoteOk && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          실서버(Firestore)에서 기록을 불러오지 못해 이 브라우저에 쌓인 기록만 보입니다. 네트워크·보안 규칙을 확인해 주세요.
        </p>
      )}

      {/* 요약 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="hq-tutor-summary">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <MessageSquareText className="h-3.5 w-3.5 text-indigo-600" /> 총 대화(턴) 수
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{summary.totalTurns.toLocaleString()}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">전체 학원 + 본사 체험 누적</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Users className="h-3.5 w-3.5 text-emerald-600" /> 오늘 이용자
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{summary.todayUsers.toLocaleString()}명</p>
          <p className="mt-0.5 text-[11px] text-slate-400">오늘 마지막 이용 기준 · 누적 {summary.users}명</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Activity className="h-3.5 w-3.5 text-violet-600" /> 오늘 대화량
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{summary.todayTurns.toLocaleString()}회</p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-violet-500" style={{ width: `${quotaPct}%` }} />
          </div>
          <p className="mt-1 text-[10.5px] text-slate-400">
            Gemini 일일 한도 {GEMINI_DAILY_QUOTA_REF}회/일 대비 약 {quotaPct}% (참고치)
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-slate-500" /> 참여 학원
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {new Set(rows.filter((r) => r.academy_code && r.academy_code !== HQ_OPEN_CODE).map((r) => r.academy_code)).size}곳
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            본사 공개 체험 {rows.filter((r) => r.source_type === 'hq_guest').length}명 이용
          </p>
        </div>
      </div>

      {/* 필터 */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름·이메일 검색"
            className="h-8 w-44 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-[12px] text-slate-700 outline-none focus:border-indigo-300"
            data-testid="hq-tutor-search"
          />
        </div>
        <select
          value={academyFilter}
          onChange={(e) => setAcademyFilter(e.target.value)}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-medium text-slate-700"
          data-testid="hq-tutor-academy-filter"
          aria-label="학원 필터"
        >
          <option value="ALL">전체 학원 · 본사</option>
          {academyOptions.map(([code, name]) => (
            <option key={code} value={code}>
              {name} ({code})
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          {[
            { key: 'ALL', label: '전체' },
            { key: 'student', label: '학생' },
            { key: 'academy_guest', label: '가맹점 체험' },
            { key: 'hq_guest', label: '본사 체험' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setSourceFilter(f.key)}
              className={
                sourceFilter === f.key
                  ? 'rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white'
                  : 'rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600'
              }
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[11px] text-slate-400">{filtered.length}명 표시</span>
      </div>

      <TutorUsageTable rows={filtered} loading={loading} emptyText="아직 AI 튜터 이용 기록이 없습니다." />

      {/* 📞 예약 전화 — 본사 전체 학원 배정·LIVE·리플레이·오늘 사용량 */}
      <div data-testid="hq-ai-tutor-sched-admin">
        <ScheduledCallAdmin scope="hq" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11.5px] text-slate-500">
        <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
        공개 체험 화면은 <Link to="/intro/tutor" className="font-semibold text-indigo-600 hover:underline">#/intro/tutor</Link>,
        가맹점 홈페이지는 <span className="font-mono">#/a/&lt;학원코드&gt;</span> 메인 상단 배너에서 열립니다.
        <span className="ml-auto inline-flex items-center gap-1">
          <Globe className="h-3 w-3" /> 기록 컬렉션: tutor_usage_logs
        </span>
      </div>
    </div>
  );
}
