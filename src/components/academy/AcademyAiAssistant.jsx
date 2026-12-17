import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
  Sparkles,
  Send,
  Copy,
  Check,
  Bot,
  Wand2,
  Lock,
  Loader2,
} from 'lucide-react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import * as attendance from '@/lib/academyAttendance';
import * as people from '@/lib/academyPeople';
import { getRetentionRadar } from '@/lib/academyOps';
import { generateWordSet, formatWordSetText } from '@/lib/wordbank';
import { buildClassSummary, buildStudentReport, copyText } from '@/lib/parentReport';
import { loadPayments, monthKey, monthLabel } from '@/lib/tuition';
import { LEVEL_TAGS, LEVEL_META, buildLevelQuestions } from '@/data/questionBank';
import { GAME_META } from '@/lib/gameMeta';
import { listAbsenceResponses } from '@/lib/absenceReason';
import { askAiHelp } from '@/lib/aiHelpWidget.js';
import { AI_HELP_SITE } from '@/lib/aiHelpSite.js';

/**
 * AcademyAiAssistant
 * 원장님 대시보드/레이아웃에 붙는 AI 비서 사이드 드로어.
 *
 * 요금 폭탄 방지:
 *   - 외부 LLM 호출 없이 내장 스마트 명령 파서로 즉시 응답 (과금 0원)
 *   - 외부 LLM 키를 붙일 수 있는 연결 슬롯만 안내
 */

const QUICK_COMMANDS = [
  '오늘 숙제 안 한 학생',
  '결석생 보강 현황',
  '결석 사유 응답 모아보기',
  '중2 3단원 단어 10개 만들어줘',
  '학부모 안심 리포트 작성',
  '이탈 위험 학생',
];

/** 레벨별 문제 추천 — 사이드 드로어에서 항상 한눈에 눌리는 칩 */
const LEVEL_COMMANDS = LEVEL_TAGS.map((tag) => `${tag} 문제 추천`);

function levelQuestionSummary(tag) {
  const rows = buildLevelQuestions(tag);
  const byGame = {};
  rows.forEach((r) => {
    byGame[r.game_code] = (byGame[r.game_code] || 0) + 1;
  });
  return { rows, byGame };
}

function recommendLevelQuestions(tag) {
  const { rows, byGame } = levelQuestionSummary(tag);
  const order = ['GAME-001', 'GAME-006', 'GAME-007', 'GAME-009', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005'];
  const lines = order
    .filter((code) => byGame[code])
    .map((code) => `· ${GAME_META[code]?.game_name || code} (${code}) — ${byGame[code]}문제`);
  const text = [
    `${tag} 레벨 문제 ${rows.length}개가 준비되어 있습니다. (${LEVEL_META[tag].desc})`,
    '',
    lines.join('\n'),
    '',
    `추천 순서: ① ${GAME_META['GAME-001'].game_name} → ② ${GAME_META['GAME-006'].game_name} → ③ ${GAME_META[tag === '초등' ? 'GAME-007' : 'GAME-009'].game_name}`,
    `[게임관리 > 실행]에서 ${tag}을 골라 학생 화면 그대로 미리 플레이해 볼 수 있어요.`,
  ].join('\n');
  return {
    text,
    copyText: `[${tag} 문제 추천] ${rows.length}문제\n${lines.join('\n')}`,
    chips: LEVEL_COMMANDS.filter((c) => !c.startsWith(tag)),
  };
}

const STATUS_LABEL = {
  PENDING: '학습 전',
  IN_PROGRESS: '학습 중',
  PRESENT_AUTO: '학습 완료',
  PRESENT_MANUAL: '출석 인정',
  EXCUSED: '공결',
  ABSENT: '결석',
  NO_REQUIREMENT: '필수 학습 없음',
};

export default function AcademyAiAssistant() {
  const { academy_id, academy_name, academy_role } = useCurrentAcademy();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const dataRef = useRef(null);
  const loadedRef = useRef(false);
  const bottomRef = useRef(null);
  const historyRef = useRef([]); // 최근 대화 — 실시간 AI 상담에 맥락으로 넘긴다

  const loadData = useCallback(async () => {
    if (loadedRef.current) return dataRef.current;
    const [daily, assignmentRes, radarRes, studentRes, absenceRes] = await Promise.all([
      attendance.listDailyAttendance({ page: 1, page_size: 25 }),
      attendance.listAssignments({}),
      getRetentionRadar(),
      people.student_list(),
      listAbsenceResponses({}),
    ]);
    const data = {
      daily: daily && daily.ok ? daily : null,
      assignments: assignmentRes && assignmentRes.ok ? assignmentRes.assignments || [] : [],
      radar: radarRes.success ? radarRes.data : null,
      students: studentRes && studentRes.success ? studentRes.data.students || [] : [],
      absence: absenceRes && absenceRes.ok
        ? {
            date: absenceRes.date,
            date_label: absenceRes.date_label,
            summary: absenceRes.summary || { total: 0 },
            responses: absenceRes.responses || [],
          }
        : { date: null, date_label: null, summary: { total: 0 }, responses: [] },
    };
    dataRef.current = data;
    loadedRef.current = true;
    return data;
  }, []);

  useEffect(() => {
    if (!open) return;
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'bot',
          text: `안녕하세요, ${academy_name || '학원'} 원장님. 오늘의 출석·숙제·이탈 위험을 바로 확인해 드릴게요.\n아래 예시처럼 말씀하시거나, 궁금한 것을 그대로 적어 주세요.`,
          chips: QUICK_COMMANDS,
        },
      ]);
      loadData();
    }
  }, [open, messages.length, academy_name, loadData]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, busy]);

  const pushBot = (payload) => {
    const id = `bot-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setMessages((m) => [...m, { id, role: 'bot', ...payload }]);
    return id;
  };

  async function onCopy(id, text) {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      toast({ variant: 'destructive', title: '복사하지 못했습니다. 문구를 직접 선택해 주세요.' });
    }
  }

  async function ask(raw) {
    const question = String(raw || '').trim();
    if (!question || busy) return;
    setInput('');
    setMessages((m) => [...m, { id: `me-${Date.now()}`, role: 'user', text: question }]);
    historyRef.current = [...historyRef.current, { role: 'user', content: question }].slice(-6);
    setBusy(true);
    try {
      const data = await loadData();
      const reply = buildAnswer(question, data, {
        academyName: academy_name,
        academyId: academy_id,
      });
      if (reply.fallback) {
        // 내장 명령에 없는 '사용법·기능' 질문 — 같은 지식으로 실시간 AI 상담(2.2초, 링크는 실제 메뉴만)
        const ai = await askAiHelp(AI_HELP_SITE, question, { lang: 'ko', history: historyRef.current.slice(0, -1) });
        if (ai && ai.ok) {
          pushBot({ text: ai.reply, chips: ai.followups, links: ai.links });
          historyRef.current = [...historyRef.current, { role: 'assistant', content: ai.reply }].slice(-6);
        } else {
          pushBot(reply);
        }
      } else {
        pushBot(reply);
        historyRef.current = [...historyRef.current, { role: 'assistant', content: reply.text }].slice(-6);
      }
    } catch (e) {
      pushBot({ text: '자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    } finally {
      setBusy(false);
    }
  }

  if (academy_role === 'TEACHER') {
    // AI 비서는 원장/관리자용 (강사 메뉴 단순화 유지)
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">AI 비서</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col gap-0">
        <SheetHeader className="px-5 py-4 border-b border-slate-200 shrink-0">
          <SheetTitle className="text-base flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
            원장님 AI 비서
          </SheetTitle>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-700 bg-emerald-50">
              기본 포함
            </Badge>
            사용법 질문은 실시간 AI · 오늘 기록은 내장 명령
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              {m.role === 'bot' ? (
                <div className="max-w-[92%] space-y-2">
                  <div className="rounded-2xl rounded-tl-md bg-white border border-slate-200 px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Bot className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="text-[10px] font-semibold text-indigo-500">AI 비서</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap">{m.text}</p>
                    {m.copyText && (
                      <button
                        type="button"
                        onClick={() => onCopy(m.id, m.copyText)}
                        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === m.id ? '복사됨' : '복사'}
                      </button>
                    )}
                    {m.links && m.links.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.links.map((l) => (
                          <a
                            key={`${m.id}-${l.href}`}
                            href={l.href}
                            target={l.external ? '_blank' : undefined}
                            rel={l.external ? 'noopener noreferrer' : undefined}
                            onClick={() => { if (!l.external) setOpen(false); }}
                            className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                          >
                            {l.label}{l.external ? ' ↗' : ''}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {m.chips && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.chips.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => ask(c)}
                          className="rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-[11px] text-indigo-700 hover:bg-indigo-50"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-indigo-600 px-4 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
                  {m.text}
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-md bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                오늘 기록을 확인하는 중…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-3 pt-2.5 pb-12">
          <div className="flex flex-wrap gap-1.5 pb-2.5">
            {LEVEL_COMMANDS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => ask(c)}
                disabled={busy}
                className="rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                {c}
              </button>
            ))}
            {QUICK_COMMANDS.slice(0, 3).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => ask(c)}
                disabled={busy}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              placeholder="예) 중2 3단원 단어 10개 만들어줘"
              className="text-sm"
            />
            <Button size="icon" onClick={() => ask(input)} disabled={busy || !input.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400 flex items-center gap-1">
            <Wand2 className="w-3 h-3" />
            사용법·기능 질문은 무료 AI가 2.2초 안에 답하고, 오늘 기록은 내장 명령으로 바로 보여 드려요.
            <span className="inline-flex items-center gap-0.5 text-slate-300">
              <Lock className="w-2.5 h-2.5" />
              개인정보·결제정보는 묻지 않습니다
            </span>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function todayAssignments(assignments) {
  const kst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return (assignments || []).filter((a) => String(a.assignment_date || '').slice(0, 10) === kst);
}

function buildAnswer(question, data, ctx) {
  const q = question.replace(/\s+/g, ' ').trim();
  const radar = data.radar || {};
  const daily = data.daily || {};
  const todayKey = daily.date || new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const todayLabelText = `${Number(todayKey.slice(5, 7))}월 ${Number(todayKey.slice(8, 10))}일`;

  /* 0. 레벨별 문제 추천 */
  const levelMatch = q.match(/(초등|중등|고등|수능)/);
  if (levelMatch && /(문제|추천|레벨|게임)/.test(q)) {
    return recommendLevelQuestions(levelMatch[1]);
  }

  /* 1. 단어 세트 생성 */
  if (/단어|vocab|워드|어휘/i.test(q) && /(만들|뽑|생성|세트|개)/.test(q)) {
    const gradeMatch = q.match(/(중|고)\s*([123])/);
    const grade = gradeMatch ? `${gradeMatch[1]}${gradeMatch[2]}` : '중2';
    const unitMatch = q.match(/(\d+)\s*단원/);
    const unit = unitMatch ? Number(unitMatch[1]) : 1;
    const countMatch = q.match(/(\d+)\s*개/);
    const count = countMatch ? Number(countMatch[1]) : 10;
    const set = generateWordSet({ grade, unit, count });
    const text = formatWordSetText(set);
    return {
      text,
      copyText: set.words.map((w) => `${w.no}. ${w.en} - ${w.ko} (${w.pos})`).join('\n'),
    };
  }

  /* 2. 숙제 미완료 */
  if (/숙제|과제|미완료|안 한/.test(q)) {
    const list = radar.homework_incomplete || [];
    if (list.length === 0) {
      return {
        text: `${todayLabelText} 기준, 오늘 숙제를 끝내지 못한 학생이 없습니다.\n전원 완료 상태예요. 수고하셨습니다!`,
      };
    }
    const lines = list
      .slice(0, 10)
      .map((s, i) => `${i + 1}. ${s.student_name} (${s.class_name || '반 미배정'}) — ${s.completed}/${s.required} 완료`);
    return {
      text: `${todayLabelText} 기준, 오늘 숙제 미완료 학생 ${list.length}명입니다.\n\n${lines.join('\n')}\n\n보강 미션은 [출석관리]에서 학생별로 한 번에 발급할 수 있어요.`,
      copyText: `[${ctx.academyName}] ${todayLabelText} 숙제 미완료 ${list.length}명\n${lines.join('\n')}`,
    };
  }

  /* 3. 결석 사유 응답 모아보기 (학부모 1초 응답) */
  if (/사유|응답/.test(q) && !/리포트|안심/.test(q)) {
    const absence = data.absence || {};
    const rows = absence.responses || [];
    const s = absence.summary || {};
    const label = absence.date_label || todayLabelText;
    if (rows.length === 0) {
      const absentToday = radar.absent_today || [];
      const absentLine = absentToday.length
        ? `\n오늘 결석 학생 ${absentToday.length}명: ${absentToday.map((x) => x.student_name).join(', ')}`
        : '';
      return {
        text: `${label} 학부모 결석 사유 응답은 아직 0건입니다.${absentLine}\n\n[출석관리 > 관리 > 학부모 1초 응답 링크 복사]로 링크를 보내면 학부모가 버튼 하나로 사유를 남깁니다.`,
        chips: ['결석생 보강 현황', '오늘 숙제 안 한 학생'],
      };
    }
    const lines = rows
      .slice(0, 10)
      .map(
        (r, i) =>
          `${i + 1}. ${r.student_name}${r.class_name ? ` (${r.class_name})` : ''} — ${r.reason_emoji} ${r.reason_label}${
            r.memo ? ` · “${r.memo}”` : ''
          }`
      );
    const absentNames = (radar.absent_today || []).map((x) => x.student_name);
    const replied = new Set(rows.map((r) => r.student_name));
    const noReply = absentNames.filter((n) => !replied.has(n));
    const tail = noReply.length
      ? `\n\n아직 응답이 없는 결석생 ${noReply.length}명: ${noReply.join(', ')}\n[출석관리]에서 [학부모 1초 응답 링크 복사]로 다시 보낼 수 있어요.`
      : '\n\n오늘 결석생 모두 사유를 남겼습니다.';
    return {
      text: `${label} 학부모 결석 사유 응답 ${rows.length}건입니다.\n· 🤒 아픔/병원 ${s.SICK || 0} · 🚗 가족 일정 ${s.FAMILY || 0} · 📚 타 일정/기타 ${s.OTHER || 0}\n\n${lines.join('\n')}${tail}`,
      copyText: `[${ctx.academyName}] ${label} 결석 사유 응답 ${rows.length}건\n${lines.join('\n')}`,
      chips: ['결석생 보강 현황', '학부모 안심 리포트 작성'],
    };
  }

  /* 4. 결석 / 보강 현황 */
  if (/결석|보강/.test(q)) {
    const absentToday = radar.absent_today || [];
    const todays = todayAssignments(data.assignments);
    const makeups = todays.filter((a) => String(a.title || '').startsWith('[보강]'));
    const absentLines = absentToday.length
      ? absentToday.map((s, i) => `${i + 1}. ${s.student_name} (${s.class_name || '반 미배정'})`).join('\n')
      : '오늘 결석으로 기록된 학생은 없습니다.';
    const absenceSummary = data.absence?.summary || {};
    const responseLine = (absenceSummary.total || 0) > 0
      ? `\n학부모 사유 응답 ${absenceSummary.total}건 (🤒 ${absenceSummary.SICK || 0} · 🚗 ${absenceSummary.FAMILY || 0} · 📚 ${absenceSummary.OTHER || 0}) — “결석 사유 응답 모아보기”로 확인`
      : '\n학부모 사유 응답은 아직 없습니다. [출석관리]에서 [학부모 1초 응답 링크 복사]로 링크를 보낼 수 있어요.';
    return {
      text: `${todayLabelText} 결석 ${absentToday.length}명 · 보강 미션 ${makeups.length}건 발급됨\n\n${absentLines}\n${responseLine}\n\n결석 학생에게는 [출석관리 > 관리 > 결석 처리 · 보강 미션]으로 단어·문장 게임 세트를 바로 보낼 수 있습니다.`,
      chips: ['결석 사유 응답 모아보기'],
    };
  }

  /* 4. 학부모 안심 리포트 */
  if (/리포트|안심|학부모|카톡|알림/.test(q)) {
    const named = (data.students || []).find((s) => q.includes(s.student_name));
    if (named) {
      const att = (daily.students || []).find((row) => row.student_id === named.id);
      const radarRow = (radar.students || []).find((row) => row.student_id === named.id);
      const text = buildStudentReport({
        academyName: ctx.academyName,
        studentName: named.student_name,
        className: att?.class_name,
        status: att?.attendance?.status,
        completed: att?.attendance?.completed_item_count,
        required: att?.attendance?.required_item_count,
        weekSessions: radarRow?.week_sessions,
        weekAccuracy: radarRow?.week_accuracy,
        signals: radarRow?.signals,
        dateLabel: todayLabelText,
      });
      return { text, copyText: text };
    }
    const summary = radar.summary || {};
    const incomplete = (radar.homework_incomplete || []).map((s) => s.student_name);
    const presentCount = Math.max(
      0,
      (summary.student_total || 0) - (summary.absent_today || 0) - (summary.homework_incomplete || 0)
    );
    const text = buildClassSummary({
      academyName: ctx.academyName,
      dateLabel: todayLabelText,
      present: presentCount,
      absent: summary.absent_today || 0,
      pending: summary.homework_incomplete || 0,
      incompleteNames: incomplete,
    });
    return {
      text: `${text}\n\n특정 학생 이름을 넣어 다시 물어보시면 그 학생 리포트를 만들어 드려요. 예) "박주은 학부모 리포트"`,
      copyText: text,
    };
  }

  /* 5. 이탈 위험 */
  if (/이탈|위험|관리 필요/.test(q)) {
    const rows = radar.students || [];
    if (rows.length === 0) {
      return { text: '지금은 이탈 위험 신호가 잡힌 학생이 없습니다.' };
    }
    const lines = rows.slice(0, 6).map(
      (r, i) => `${i + 1}. ${r.student_name} (${r.class_name || '반 미배정'}) · 위험도 ${r.risk_score} — ${(r.signals || []).join(', ')}`
    );
    return {
      text: `이탈 위험 학생 ${radar.summary?.total_risk || rows.length}명 중 상위 ${Math.min(6, rows.length)}명입니다.\n\n${lines.join('\n')}\n\n카드의 [이탈 위험 경보]에서 전체 목록을 볼 수 있습니다.`,
      copyText: lines.join('\n'),
    };
  }

  /* 6. 수납 / 수강료 */
  if (/수납|수강료|미납|납부/.test(q)) {
    const month = monthKey();
    const payments = loadPayments(ctx.academyId, month);
    const students = data.students || [];
    const unpaid = students.filter((s) => !payments[s.id]?.paid);
    return {
      text: `${monthLabel(month)} 기준 원생 ${students.length}명 중 미납 ${unpaid.length}명입니다.\n금액·할인·중도 등록 일할 계산과 미납 안내 문자는 [원생 수납관리]에서 한 번에 정리할 수 있어요.`,
      chips: ['오늘 숙제 안 한 학생', '이탈 위험 학생'],
    };
  }

  /* 7. 오늘 현황 */
  if (/오늘|현황|출석|요약/.test(q)) {
    const s = daily.summary || {};
    const present = (s.present_auto || 0) + (s.present_manual || 0);
    return {
      text: `${todayLabelText} 운영 현황\n· 출석 완료 ${present}명 (자동 ${s.present_auto || 0} · 수동 ${s.present_manual || 0})\n· 학습 중 ${s.in_progress || 0}명 · 결석 ${s.absent || 0}명 · 공결 ${s.excused || 0}명\n· 오늘 숙제 미완료 ${radar.summary?.homework_incomplete || 0}명 · 이탈 위험 ${radar.summary?.total_risk || 0}명`,
      copyText: `${ctx.academyName} ${todayLabelText} 현황 — 출석 ${present}명 / 결석 ${s.absent || 0}명 / 숙제 미완료 ${radar.summary?.homework_incomplete || 0}명`,
    };
  }

  /* fallback */
  return {
    fallback: true,
    text: `이렇게 물어보실 수 있어요.\n· "오늘 숙제 안 한 학생"\n· "결석생 보강 현황"\n· "결석 사유 응답 모아보기"\n· "중2 3단원 단어 10개 만들어줘"\n· "박주은 학부모 안심 리포트"\n· "이탈 위험 학생"\n· "12월 미납 현황"`,
    chips: QUICK_COMMANDS,
  };
}
