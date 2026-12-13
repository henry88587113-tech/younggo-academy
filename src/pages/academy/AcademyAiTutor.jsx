import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  Globe,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import {
  setAiTutorEnabled,
} from '@/lib/aiTutor';
import {
  GUEST_AI_LIMIT,
  MEMBER_DAILY_LIMIT,
  getAiQuota,
  onAiQuotaChange,
  resetGuestAiQuota,
} from '@/lib/aiQuota';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';
import ScheduledCallAdmin from '@/components/admin/ScheduledCallAdmin';
import TutorUsageTable from '@/components/tutor/TutorUsageTable';
import { listTutorUsageLogs, summarizeUsage } from '@/lib/tutorUsageLog';

/**
 * AcademyAiTutor — 원장님 콘솔(#/academy/ai-tutor)의 'AI 튜터' 메뉴.
 *
 *  1) 우리 학원 AI 튜터 사용 ON/OFF — 끄면 학생 메뉴·학원 공개 홈페이지 메인 배너에서 숨는다(기본 ON).
 *  2) 사람 선생님 AI 실시간 음성 대화 바로 테스트 — 원장님 화면은 로그인 사용자로 하루 30회.
 *  3) 공개 사이트(비로그인) 체험은 Gemini 호출 5회 — 5회를 다 써도 내장 엔진으로 대화는 계속된다.
 */
export default function AcademyAiTutor() {
  const { academy_id, academy_name, academy_code } = useCurrentAcademy();
  const { toast } = useToast();
  const aiTutorEnabled = useAiTutorSetting(academy_id);
  const [remaining, setRemaining] = useState(() => getAiQuota({ isMember: false }).remaining);
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [sourceFilter, setSourceFilter] = useState('ALL');

  useEffect(() => {
    const refresh = () => setRemaining(getAiQuota({ isMember: false }).remaining);
    refresh();
    return onAiQuotaChange(refresh);
  }, []);

  useEffect(() => {
    if (!academy_code) { setLogsLoading(false); return undefined; }
    let active = true;
    setLogsLoading(true);
    listTutorUsageLogs({ academyCode: academy_code })
      .then(({ rows }) => { if (active) setLogs(rows); })
      .catch(() => { if (active) setLogs([]); })
      .finally(() => { if (active) setLogsLoading(false); });
    return () => { active = false; };
  }, [academy_code]);

  const rows = sourceFilter === 'ALL' ? logs : logs.filter((r) => r.source_type === sourceFilter);
  const summary = summarizeUsage(logs);

  const publicUrl = `${window.location.origin}${import.meta.env.BASE_URL}#/a/${academy_code || 'ACE-ENG'}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-slate-900">
          👩‍🏫 AI 튜터
          <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100">프리미엄</Badge>
          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">기본 포함</Badge>
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          사람 선생님 아바타 <b className="font-semibold text-slate-700">Ava</b>와 영어로 실시간 대화하고,
          틀린 문장은 한국어로 바로 교정받는 프리미엄 기능입니다.
        </p>
      </div>

      {/* 0) 요약 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="ai-tutor-summary">
        {[
          { label: '우리 학원 총 대화', value: `${summary.totalTurns}회`, icon: MessageSquareText, tone: 'text-indigo-600' },
          { label: '오늘 이용자', value: `${summary.todayUsers}명`, icon: Users, tone: 'text-emerald-600' },
          { label: '오늘 대화', value: `${summary.todayTurns}회`, icon: Sparkles, tone: 'text-violet-600' },
          { label: '누적 이용자(학생·체험)', value: `${summary.users}명`, icon: ShieldCheck, tone: 'text-slate-500' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Icon className={`h-3.5 w-3.5 ${tone}`} />
              {label}
            </div>
            <p className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      {/* 1) ON/OFF */}
      <div
        className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 p-5"
        data-testid="ai-tutor-settings-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xl text-white">🎙️</div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">우리 학원 AI 튜터 사용</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                켜면 <b>학생 메뉴</b>, <b>학원 공개 홈페이지 메인 상단 배너</b>, <b>소개서 체험</b>에 바로 나타납니다.
                끄면 방문자·학생 화면에서 모두 숨겨집니다.
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600">
                <Sparkles className="h-3 w-3" />
                {aiTutorEnabled
                  ? `${academy_name || '우리 학원'} 공개 중 — 공개 홈페이지 메인과 학생 화면에 노출`
                  : '꺼짐 — 공개 홈페이지 배너·학생 메뉴에서 숨겨집니다'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Switch
              checked={aiTutorEnabled}
              onCheckedChange={(v) => {
                setAiTutorEnabled(academy_id, v);
                toast({
                  title: v ? 'AI 튜터 ON' : 'AI 튜터 OFF',
                  description: v
                    ? '공개 홈페이지 메인 배너와 학생 메뉴에 표시됩니다.'
                    : '방문자·학생 화면에서 숨겨집니다.',
                });
              }}
              aria-label="AI 튜터 사용 여부"
              data-testid="ai-tutor-toggle"
            />
            <span className="w-8 text-xs font-semibold text-slate-600">{aiTutorEnabled ? 'ON' : 'OFF'}</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/a/${academy_code || 'ACE-ENG'}`} target="_blank" rel="noreferrer">
              <Globe className="mr-1 h-3.5 w-3.5" /> 우리 학원 공개 홈페이지
              <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`${import.meta.env.BASE_URL}#/intro/tutor`} target="_blank" rel="noreferrer">
              📄 공개 체험 화면(#/intro/tutor)
              <ExternalLink className="ml-1 h-3 w-3" />
            </a>
          </Button>
        </div>
      </div>

      {/* 1-B) 📞 예약 전화 실시간 현황 — 배정 · LIVE · 리플레이 · 오늘 사용량 */}
      <div data-testid="ai-tutor-sched-admin">
        <ScheduledCallAdmin
          scope="academy"
          academyId={academy_id || ''}
          academyCode={academy_code || ''}
          academyName={academy_name || '우리 학원'}
        />
      </div>

      {/* 2) 공개 체험 5회 제한 안내 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5" data-testid="ai-tutor-trial-notice">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">공개 사이트는 무료 AI {GUEST_AI_LIMIT}회까지</h2>
          </div>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-slate-600">
            <li>· 로그인하지 않은 방문자(학부모·원장님)는 이 브라우저에서 <b>Gemini AI 호출 {GUEST_AI_LIMIT}회</b>까지 대화합니다.</li>
            <li>· 화면 상단에 <b>남은 무료 AI 체험 X/{GUEST_AI_LIMIT}</b> 배지가 표시됩니다.</li>
            <li>· {GUEST_AI_LIMIT}회를 모두 쓰면 입력창·통화 버튼이 잠기고 <b>유료 플랜(학원 가맹) 안내</b>가 뜹니다.</li>
            <li>· 로그인 학생·원장님은 사람당 <b>하루 {MEMBER_DAILY_LIMIT}회</b>까지 Gemini로 대화합니다.</li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200">
              이 브라우저 남은 무료 AI 체험: {remaining}/{GUEST_AI_LIMIT}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => {
                resetGuestAiQuota();
                setRemaining(getAiQuota({ isMember: false }).remaining);
                toast({ title: '체험 횟수 초기화', description: `이 브라우저의 무료 AI 체험 횟수를 ${GUEST_AI_LIMIT}회로 되돌렸습니다.` });
              }}
              data-testid="ai-tutor-trial-reset"
            >
              <RotateCcw className="mr-1 h-3 w-3" /> 이 브라우저 체험 횟수 초기화
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <h2 className="text-base font-bold text-slate-900">학생·원장님은 하루 {MEMBER_DAILY_LIMIT}회</h2>
          </div>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-slate-600">
            <li className="flex items-start gap-1.5">
              <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              학생은 로그인 후 <b>#/student/tutor</b>에서 오늘 {MEMBER_DAILY_LIMIT}회까지 Gemini로 대화합니다(내일 다시 충전).
            </li>
            <li className="flex items-start gap-1.5">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              원장님·본사 계정은 이 화면 아래 <b>미리보기</b>에서 같은 횟수로 테스트할 수 있습니다.
            </li>
          </ul>
          <Button asChild size="sm" className="mt-3 bg-slate-900 hover:bg-slate-800">
            <Link to="/student/tutor" target="_blank" rel="noreferrer">
              학생 튜터 화면 열기 <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* 3) 우리 학원 이용 이력 */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">👥 우리 학원 AI 튜터 이용 기록</h2>
          <div className="flex items-center gap-1.5">
            {[
              { key: 'ALL', label: '전체' },
              { key: 'student', label: '학생' },
              { key: 'academy_guest', label: '체험 방문자' },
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
            <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => {
              setLogsLoading(true);
              listTutorUsageLogs({ academyCode: academy_code })
                .then(({ rows: next }) => setLogs(next))
                .catch(() => setLogs([]))
                .finally(() => setLogsLoading(false));
            }}>
              <RotateCcw className="mr-1 h-3 w-3" /> 새로고침
            </Button>
          </div>
        </div>
        <TutorUsageTable rows={rows} loading={logsLoading} showAcademy={false} emptyText="아직 우리 학원 AI 튜터 이용 기록이 없습니다." />
        <p className="mt-1.5 text-[11px] text-slate-400">
          누가 몇 번 대화했는지가 1턴마다 바로 쌓입니다. 원장님 미리보기는 집계에서 제외됩니다.
        </p>
      </div>

      {/* 4) 사람 선생님 AI 튜터 바로 테스트 (원장님 — 제한 없음) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold text-slate-900">📞 실시간 음성 대화 바로 테스트</h2>
          <Badge variant="outline" className="border-slate-200 bg-white text-slate-600">
            원장님 화면 · 횟수 제한 없음
          </Badge>
        </div>
        <AiTutorPanel
          variant="preview"
          route="/academy/ai-tutor"
          academyName={academy_name || '우리 학원'}
          academyCode={academy_code || ''}
          academyId={academy_id || ''}
          primaryColor="#4F46E5"
        />
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        공개 주소: <span className="font-mono">{publicUrl}</span> · 방문자 체험 화면은 <span className="font-mono">#/intro/tutor</span> 입니다.
      </p>
    </div>
  );
}
