import React, { useCallback, useEffect, useState } from 'react';
import {
  PhoneCall, Bell, BellRing, Clock, CalendarDays, Zap, CheckCircle2, AlertTriangle, Settings2,
  Lock, ShieldCheck, AlarmClock,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { TUTOR_SCENARIOS, getScenario } from '@/lib/aiTutor';
import {
  CHANGE_EVENT, loadSchedule, saveSchedule, nextOccurrence, dueNow,
  notificationPermission, askNotificationPermission, primeRingtone, requestTestCall,
} from '@/lib/scheduledCall';
import { logCallEvent, pushScheduleToCloud } from '@/lib/callTelemetry';
import {
  assignmentToSchedule, minutesToLabel, periodText, saveStudentTime,
} from '@/lib/callAssignment';
import { cn } from '@/lib/utils';

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function pad(n) {
  return String(n).padStart(2, '0');
}

/**
 * ScheduledCallCard — 「📞 예약 전화」 카드.
 *
 *  · 원장님이 배정한 학생: 주기·통화 시간은 원장님이 정하고, 학생은 자기 편한 시:분만 고른다.
 *  · 학생 화면(로그인): 매일 / 주 3회 / 직접 요일·시간을 스스로 예약할 수 있다.
 *  · 공개 체험(방문자): 예약은 잠기고 「10초 뒤 테스트 전화」만 받아 볼 수 있다.
 *  · 저장은 이 기기(localStorage) + 서버(원장님 실시간 현황판) 두 곳에 남는다.
 */
export default function ScheduledCallCard({
  assignment = null,
  adminMode = false,
  assignLoading = false,
  callMinutes = 5,
  canSchedule = false,
  route = '/student/tutor',
  identity = {},
}) {
  const [schedule, setSchedule] = useState(() => loadSchedule());
  const [draft, setDraft] = useState(() => loadSchedule());
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState(() => notificationPermission());
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const assigned = !!assignment?.enabled;
  /* 기존에 켜 둔 예약은 끌 수 있어야 한다(잠금은 '새 예약'에만 적용) */
  const legacyOn = !adminMode && !assigned && !canSchedule && schedule.enabled;
  const locked = !adminMode && !assigned && !canSchedule && !legacyOn;
  const assignedMinutes = assignment?.minutes || callMinutes;

  /* 배정받은 시간이 바뀌면 초안도 맞춘다 */
  useEffect(() => {
    if (!assigned) return;
    setDraft((d) => ({
      ...d,
      hour: assignment.hour === null ? d.hour : assignment.hour,
      minute: assignment.minute === null ? d.minute : assignment.minute,
      scenario: assignment.scenario || d.scenario,
      route,
    }));
  }, [assigned, assignment?.hour, assignment?.minute, assignment?.scenario, route]);

  /* 예약이 울린 뒤(1회 소진)·다른 탭 저장을 새로 읽는다 */
  useEffect(() => {
    const reload = () => {
      const fresh = loadSchedule();
      setSchedule(fresh);
      setDraft(fresh);
    };
    window.addEventListener(CHANGE_EVENT, reload);
    window.addEventListener('storage', reload);
    setPerm(notificationPermission());
    return () => {
      window.removeEventListener(CHANGE_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  /* 다음 전화 표시는 30초마다 새로 계산한다 */
  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(iv);
  }, []);

  const repeatLabel = useCallback((s) => {
    if (s.repeat === 'daily') return '매일';
    if (s.repeat === 'weekdays') return '월~금';
    if (s.repeat === 'once') return '1회';
    const picked = (s.days || []).map((d) => DAY_NAMES[d] || '').filter(Boolean);
    return picked.length ? picked.join('·') : '요일 선택';
  }, []);

  const timeText = (s) => `${pad(s.hour)}:${pad(s.minute)}`;

  const nextText = useCallback((s) => {
    if (!s.enabled) return '예약이 꺼져 있어요';
    const at = nextOccurrence(s, nowMs);
    if (!at) return '다음 전화 시간을 계산할 수 없어요';
    const now = new Date(nowMs);
    const sameDay = at.toDateString() === now.toDateString();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString() === at.toDateString();
    const dayLabel = sameDay ? '오늘' : tomorrow ? '내일' : `${at.getMonth() + 1}/${at.getDate()}`;
    const weekday = DAY_NAMES[at.getDay()] || '';
    const tail = sameDay ? '' : `(${weekday})`;
    return `다음 전화 ${dayLabel}${tail} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
  }, [nowMs]);

  const persist = useCallback(async (next, { silent = false } = {}) => {
    const saved = saveSchedule({ ...next, route: route || next.route });
    setSchedule(saved);
    setDraft(saved);
    setMsg(silent ? '' : '예약을 저장했어요. 원장님 현황판에도 바로 표시됩니다.');
    pushScheduleToCloud(saved, identity).then((res) => {
      if (!res.ok && !silent) setMsg('이 기기에 저장했어요. (서버 연결은 잠시 뒤 다시 시도합니다)');
    });
    logCallEvent('scheduled', {
      identity,
      scenario: saved.scenario,
      detail: saved.enabled ? `enabled ${repeatLabel(saved)} ${timeText(saved)}` : 'disabled',
    });
    return saved;
  }, [identity, repeatLabel, route]);

  /* 원장님이 배정한 학생 — 자기 편한 시간(시:분)만 골라 저장한다 */
  const saveAssignedTime = useCallback(async () => {
    setSaving(true);
    const p = await askNotificationPermission();
    setPerm(p);
    const hour = Number(draft.hour) || 0;
    const minute = Number(draft.minute) || 0;
    const res = await saveStudentTime(assignment, hour, minute, identity);
    const next = assignmentToSchedule({ ...assignment, hour, minute }, { ...loadSchedule(), route });
    const saved = saveSchedule(next);
    setSchedule(saved);
    setDraft(saved);
    pushScheduleToCloud(saved, identity).catch(() => {});
    logCallEvent('scheduled', {
      identity,
      scenario: saved.scenario,
      detail: `assigned ${periodText(assignment?.period)} ${pad(hour)}:${pad(minute)} · ${assignedMinutes}min`,
    });
    setMsg(res.ok
      ? `통화 시간을 ${pad(hour)}:${pad(minute)} 로 저장했어요. (${periodText(assignment?.period)} · ${minutesToLabel(assignedMinutes)} 통화)`
      : `이 기기에는 ${pad(hour)}:${pad(minute)} 로 저장했어요. (서버 연결은 잠시 뒤 다시 시도합니다)`);
    setSaving(false);
    setOpen(false);
  }, [assignedMinutes, assignment, draft.hour, draft.minute, identity, route]);

  const handleToggle = useCallback(async (on) => {
    if (assigned) {
      setMsg('원장님이 정한 시간은 바뀌지 않아요. 시간대만 고를 수 있어요.');
      return;
    }
    if (on && locked) {
      setMsg('원장님이 배정하면 예약 전화를 쓸 수 있어요. 지금은 10초 테스트 전화를 받아 볼 수 있습니다.');
      return;
    }
    primeRingtone();
    const p = on ? await askNotificationPermission() : perm;
    setPerm(p);
    const next = { ...schedule, enabled: !!on, route };
    await persist(next, { silent: !on });
    if (on) setMsg('예약을 켰어요. 그 시간에 Ava가 전화합니다.');
  }, [assigned, locked, schedule, persist, perm, route]);

  const openDialog = () => {
    setDraft({ ...schedule, route });
    setPerm(notificationPermission());
    setOpen(true);
  };

  const saveDraft = useCallback(async () => {
    if (assigned) {
      await saveAssignedTime();
      return;
    }
    setSaving(true);
    const p = draft.enabled ? await askNotificationPermission() : perm;
    setPerm(p);
    await persist(draft);
    setSaving(false);
    setOpen(false);
  }, [assigned, draft, persist, perm, saveAssignedTime]);

  const testNow = useCallback(async ({ saveFirst = false } = {}) => {
    primeRingtone(); // 이 클릭(제스처) 안에서 오디오 잠금 해제 — 벨소리가 나게
    if (saveFirst) await persist(draft, { silent: true });
    const scenario = (saveFirst ? draft.scenario : schedule.scenario) || 'intro';
    requestTestCall(10000, { scenario, route });
    logCallEvent('test_requested', { identity, scenario, test: true, detail: '10s test call' });
    setMsg('10초 뒤에 전화가 울려요. 화면을 닫지 말고 기다려 주세요. (알림을 허용하면 다른 앱을 보고 있어도 울립니다)');
  }, [draft, identity, persist, route, schedule.scenario]);

  const isOn = schedule.enabled;
  const dueSoon = isOn && dueNow(schedule, nowMs);

  const permRow = (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2" data-testid="sched-notif-row">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
        {perm === 'granted' ? <BellRing className="h-3.5 w-3.5 text-emerald-500" /> : <Bell className="h-3.5 w-3.5 text-slate-400" />}
        휴대폰 알림
        <span className={cn(
          'ml-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-black',
          perm === 'granted' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
        )}>
          {perm === 'granted' ? 'ON' : perm === 'denied' ? '차단' : perm === 'unsupported' ? '미지원' : 'OFF'}
        </span>
      </p>
      <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
        {perm === 'granted'
          ? '다른 앱을 보고 있어도 「Ava 전화 왔어요」 알림이 떠요.'
          : perm === 'denied'
            ? '브라우저 설정에서 이 사이트 알림을 허용하면 다른 앱을 보고 있어도 울려요.'
            : perm === 'unsupported'
              ? '이 브라우저는 알림을 지원하지 않아요. 앱을 열어 두면 화면에서 바로 울립니다.'
              : '알림을 허용하면 앱을 보고 있지 않아도 전화를 놓치지 않아요.'}
      </p>
      {perm === 'default' && (
        <button
          type="button"
          onClick={async () => { primeRingtone(); setPerm(await askNotificationPermission()); }}
          className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10.5px] font-bold text-white"
          data-testid="sched-notif-ask"
        >
          <Bell className="h-3 w-3" /> 알림 허용하기
        </button>
      )}
    </div>
  );

  return (
    <div
      className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-3"
      data-testid="sched-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12px] font-black text-slate-900">
            <span className="text-[13px]">📞</span> 예약 전화 — Ava가 먼저 걸어요
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[9.5px] font-black ring-1 ring-inset',
                isOn ? 'bg-emerald-100 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200',
              )}
              data-testid="sched-status-badge"
            >
              {isOn ? 'ON' : 'OFF'}
            </span>
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
            {assigned
              ? '원장님이 정한 주기로 Ava가 전화해요. 시간은 내가 골라요.'
              : isOn
                ? `${repeatLabel(schedule)} ${timeText(schedule)} · ${getScenario(schedule.scenario)?.emoji || ''} ${getScenario(schedule.scenario)?.title || ''}`
                : '시간을 정하면 그 시각에 Ava가 전화해 영어로 먼저 말을 걸어요.'}
          </p>
          {legacyOn && (
            <p className="mt-1 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[10.5px] font-semibold leading-relaxed text-amber-800" data-testid="sched-legacy-on">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              예약이 켜져 있어요. 시간을 바꾸거나 끌 수 있어요.
            </p>
          )}
          {assigned && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px] font-bold text-indigo-700" data-testid="sched-assigned">
              <ShieldCheck className="h-3 w-3" /> 원장님 배정 · {periodText(assignment.period)} · {minutesToLabel(assignedMinutes)} 통화
              <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9.5px]">
                내 시간 {assignment.hour !== null ? `${pad(assignment.hour)}:${pad(assignment.minute || 0)}` : '미선택'}
              </span>
            </p>
          )}
          {locked && assignLoading && (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-slate-400" data-testid="sched-assign-loading">
              <Clock className="h-3 w-3 animate-pulse" /> 원장님 배정 확인 중…
            </p>
          )}
          {locked && !assignLoading && (
            <p className="mt-1 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[10.5px] font-semibold leading-relaxed text-amber-800" data-testid="sched-locked">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
              정식 예약은 학원생 전용이에요. 원장님이 AI 전화를 배정하면 이 카드가 열립니다. 지금은 10초 테스트 전화를 받아 볼 수 있어요.
            </p>
          )}
          {(assigned || (!assigned && isOn)) && (
            <p
              className={cn('mt-1 flex items-center gap-1 text-[10px] font-semibold', dueSoon ? 'text-emerald-600' : 'text-slate-500')}
              data-testid="sched-next"
            >
              <Clock className="h-3 w-3" /> {nextText(schedule)}
            </p>
          )}
          {perm === 'granted' ? (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-600" data-testid="sched-perm">
              <BellRing className="h-3 w-3" /> 알림 허용됨 — 앱을 안 보고 있어도 울려요
            </p>
          ) : perm === 'unsupported' ? null : (
            <button
              type="button"
              onClick={async () => { primeRingtone(); setPerm(await askNotificationPermission()); }}
              className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700 underline decoration-amber-300 underline-offset-2"
              data-testid="sched-perm-ask"
            >
              <Bell className="h-3 w-3" /> {perm === 'denied' ? '알림 차단됨 — 설정에서 허용' : '알림 허용하기'}
            </button>
          )}
        </div>
        {assigned ? (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-100 px-2 py-1 text-[9.5px] font-black text-indigo-700"
            data-testid="sched-assigned-badge"
          >
            <ShieldCheck className="h-3 w-3" /> 배정됨
          </span>
        ) : locked ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[9.5px] font-black text-slate-500">
            <Lock className="h-3 w-3" /> 잠김
          </span>
        ) : (
          <Switch
            checked={isOn}
            onCheckedChange={handleToggle}
            aria-label="예약 전화 켜기"
            data-testid="sched-toggle"
          />
        )}
      </div>

      <div className="mt-2.5 grid gap-1.5">
        {assigned && (
          <button
            type="button"
            onClick={openDialog}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2.5 text-[12px] font-black text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
            data-testid="sched-assigned-time"
          >
            <AlarmClock className="h-4 w-4" />
            ⏰ 내 통화 시간 선택 ({assignment.hour !== null ? `${pad(assignment.hour)}:${pad(assignment.minute || 0)}` : '시간 미선택'})
          </button>
        )}
        {(canSchedule || adminMode) && !assigned && (
          <button
            type="button"
            onClick={openDialog}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-[11.5px] font-bold text-indigo-700 transition hover:bg-indigo-50"
            data-testid="sched-open"
          >
            <Settings2 className="h-3.5 w-3.5" /> {isOn ? '예약 시간·요일 바꾸기' : '예약 시간 정하기'}
          </button>
        )}
        <button
          type="button"
          onClick={() => testNow()}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2.5 text-[12px] font-black text-amber-950 shadow-sm transition hover:brightness-105 active:scale-[0.99]"
          data-testid="sched-test"
        >
          <Zap className="h-4 w-4" /> ⚡ 10초 뒤 테스트 전화 받기
        </button>
      </div>

      {msg && (
        <p className="mt-1.5 flex items-start gap-1 rounded-lg bg-indigo-50 px-2 py-1.5 text-[10.5px] leading-relaxed text-indigo-800" data-testid="sched-msg">
          <PhoneCall className="mt-0.5 h-3 w-3 shrink-0 text-indigo-500" /> {msg}
        </p>
      )}

      {/* 설정 창 */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md" data-testid="sched-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">📞 예약 전화 설정</DialogTitle>
            <DialogDescription className="text-[12px] leading-relaxed">
              정한 시각에 Ava가 먼저 전화해 영어로 말을 겁니다. 받으면 5분 동안 실시간 티키타카로 대화해요.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {assigned && (
              <p className="flex items-start gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-indigo-800">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                원장님 배정: {periodText(assignment.period)} · {minutesToLabel(assignedMinutes)} 통화 · {getScenario(assignment.scenario || 'intro')?.emoji}{' '}
                {getScenario(assignment.scenario || 'intro')?.title}
                <br />시간만 내가 정할 수 있어요.
              </p>
            )}
            <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <span className="text-[12px] font-bold text-slate-800">예약 전화 받기</span>
              {assigned ? (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700">배정됨 · 항상 켜짐</span>
              ) : (
                <Switch
                  checked={!!draft.enabled}
                  onCheckedChange={(v) => { primeRingtone(); setDraft((d) => ({ ...d, enabled: !!v })); }}
                  aria-label="예약 전화 받기"
                  data-testid="sched-dialog-enable"
                />
              )}
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-700" htmlFor="sched-time">시간</label>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    id="sched-time"
                    type="time"
                    step="60"
                    value={`${pad(draft.hour)}:${pad(draft.minute)}`}
                    onChange={(e) => {
                      const v = e.target.value || '';
                      const [h, m] = v.split(':').map((n) => parseInt(n, 10));
                      setDraft((d) => ({
                        ...d,
                        hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : d.hour,
                        minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : d.minute,
                      }));
                    }}
                    className="h-9 w-full border-0 bg-transparent text-[13px] font-semibold text-slate-800 outline-none"
                    data-testid="sched-time"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700" htmlFor="sched-repeat">반복</label>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2">
                  <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    id="sched-repeat"
                    value={assigned ? 'custom' : draft.repeat}
                    disabled={assigned}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDraft((d) => ({
                        ...d,
                        repeat: next,
                        days: next === 'custom' && (!d.days || d.days.length === 0) ? [1, 3, 5] : d.days,
                      }));
                    }}
                    className="h-9 w-full border-0 bg-transparent text-[12.5px] font-semibold text-slate-800 outline-none disabled:text-slate-500"
                    data-testid="sched-repeat"
                  >
                    {assigned && <option value="custom">{periodText(assignment.period)}</option>}
                    {!assigned && <option value="daily">매일</option>}
                    {!assigned && <option value="weekdays">월~금</option>}
                    {!assigned && <option value="custom">요일 직접 선택</option>}
                    {!assigned && <option value="once">1회만</option>}
                  </select>
                </div>
              </div>
            </div>

            {!assigned && (
              <div className="flex flex-wrap gap-1.5" data-testid="sched-presets">
                {[
                  { key: 'daily', label: '매일', days: null },
                  { key: 'mwf', label: '주 3회 월·수·금', days: [1, 3, 5] },
                  { key: 'tts', label: '주 3회 화·목·토', days: [2, 4, 6] },
                  { key: 'weekdays', label: '월~금', days: null },
                ].map((p) => {
                  const active = p.key === 'weekdays'
                    ? draft.repeat === 'weekdays'
                    : p.days
                      ? draft.repeat === 'custom' && String(draft.days) === String(p.days)
                      : draft.repeat === 'daily';
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setDraft((d) => ({
                        ...d,
                        repeat: p.key === 'weekdays' ? 'weekdays' : p.days ? 'custom' : 'daily',
                        days: p.days || d.days,
                      }))}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition',
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300',
                      )}
                      data-testid={`sched-preset-${p.key}`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            )}

            {!assigned && draft.repeat === 'custom' && (
              <div>
                <p className="text-[11px] font-bold text-slate-700">요일</p>
                <div className="mt-1 flex flex-wrap gap-1" data-testid="sched-days">
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                    const on = (draft.days || []).includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDraft((s) => ({
                          ...s,
                          days: on ? s.days.filter((x) => x !== d) : Array.from(new Set([...s.days, d])).sort((a, b) => a - b),
                        }))}
                        className={cn(
                          'h-8 w-8 rounded-full text-[11.5px] font-bold transition-colors',
                          on ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-indigo-50',
                        )}
                        data-testid={`sched-day-${d}`}
                      >
                        {DAY_NAMES[d]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-700" htmlFor="sched-scenario">대화 주제</label>
              <select
                id="sched-scenario"
                value={draft.scenario}
                disabled={assigned}
                onChange={(e) => setDraft((d) => ({ ...d, scenario: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12.5px] font-semibold text-slate-800 outline-none disabled:text-slate-500"
                data-testid="sched-scenario"
              >
                {TUTOR_SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.emoji} {s.title}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-slate-400">전화를 받으면 이 주제로 Ava가 먼저 말을 겁니다.</p>
            </div>

            {permRow}

            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-indigo-500" /> {nextText(draft)}
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                무료 구조라 브라우저·설치한 앱이 열려 있을 때만 울려요. 앱을 완전히 종료해도 울리려면 푸시 서버가 필요합니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={saveDraft}
                disabled={saving}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-[12px] font-black text-white disabled:opacity-50"
                data-testid="sched-save"
              >
                {saving ? <PhoneCall className="h-4 w-4 animate-pulse" /> : <CheckCircle2 className="h-4 w-4" />} 저장
              </button>
              <button
                type="button"
                onClick={() => testNow({ saveFirst: !assigned })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2.5 text-[11.5px] font-black text-amber-950"
                data-testid="sched-dialog-test"
              >
                <Zap className="h-4 w-4" /> 10초 테스트
              </button>
            </div>

            {msg && (
              <p className="flex items-start gap-1 text-[10.5px] leading-relaxed text-slate-600">
                {msg.includes('서버')
                  ? <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                  : <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />}
                {msg}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
