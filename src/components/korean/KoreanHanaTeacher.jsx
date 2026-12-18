import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic, MicOff, Volume2, X, Play, Square, Sparkles, CheckCircle2, Circle, Clock, Send,
} from 'lucide-react';
import { KOREAN_LEVELS } from '@/data/koreanWebzine.js';
import { speakKorean } from '@/lib/koreanSpeech.js';
import { createRecognizer, recognitionSupported, ensureMicPermission } from '@/lib/tutorSpeech.js';
import { recordAvatarPractice, syncLearnerRemote } from '@/lib/koreanStudy.js';
import {
  HANA_SELF_INTRO, stepModel, checkSelfIntro, askHanaTeacher, avatarWeek, introScript,
} from '@/lib/koreanAvatar.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanHanaTeacher — '하나 씀' 주 1회 5분 말하기 (자율학습)
 *
 * 성헌님 확정(2026-12-18)
 *  · 초급반: 5문장 자기소개 코치 — 하나 쌤이 먼저 들려주고, 학생이 마이크/글로 따라 말하면
 *    칭찬·교정 후 다음 문장. 5문장을 모으면 자기소개 1편 완성.
 *  · 중급반: 5분 실전 한국어 티키타카 (무료 LLM `/api/tutor`).
 *  · 5분/5문장을 채우면 KoreanStudyLog(kind 'speak')에 주 1회 완료 기록이 남고,
 *    학생 마이페이지 · 원장 화면의 [아바타 5분] 칸에 표시된다.
 */
const TOTAL_SECONDS = 300;

function fmt(sec) {
  const left = Math.max(0, TOTAL_SECONDS - sec);
  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

export default function KoreanHanaTeacher({
  academyCode = 'koreanclick', profile, accent = '#B4232A', soft = '#FFF5F2', onChanged, openInitially = false,
}) {
  const { t } = useKLang();
  const level = profile?.enrollment?.level || 'beginner';
  const isIntermediate = level === 'intermediate';
  const levelInfo = KOREAN_LEVELS[level] || KOREAN_LEVELS.beginner;
  const name = profile?.enrollment?.name || '';
  const country = profile?.enrollment?.nationality || '';
  const week = useMemo(() => avatarWeek(profile?.study), [profile?.study]);

  const [open, setOpen] = useState(!!openInitially);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [chat, setChat] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [turns, setTurns] = useState(0);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const recRef = useRef(null);

  /* 5분 타이머 */
  useEffect(() => {
    if (!open || !running || done) return undefined;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [open, running, done]);

  const finish = useCallback((auto = false) => {
    if (saved) return;
    setSaved(true);
    setDone(true);
    setRunning(false);
    const minutes = Math.max(1, Math.min(10, Math.round(Math.max(elapsed, auto ? TOTAL_SECONDS : elapsed) / 60)));
    recordAvatarPractice(academyCode, { minutes, mode: isIntermediate ? 'talk' : 'intro', level });
    syncLearnerRemote({
      action: 'study',
      academy_code: academyCode,
      learner_id: profile?.enrollment?.learnerId || '',
      learner_name: name,
      level,
      kind: 'speak',
      minutes,
      check_score: isIntermediate ? Math.min(100, turns * 20) : Math.round(((stepIndex + 1) / HANA_SELF_INTRO.length) * 100),
    });
    onChanged?.();
  }, [academyCode, elapsed, isIntermediate, level, name, onChanged, profile?.enrollment?.learnerId, saved, stepIndex, turns]);

  /* 5분이 지나면 자동 완료 */
  useEffect(() => {
    if (running && elapsed >= TOTAL_SECONDS && !done) finish(true);
  }, [running, elapsed, done, finish]);

  const close = () => {
    try { recRef.current?.stop?.(); } catch (e) { /* noop */ }
    try { window.speechSynthesis?.cancel?.(); } catch (e) { /* noop */ }
    setOpen(false);
    setRunning(false);
    setListening(false);
  };

  function startSession() {
    setDone(false);
    setSaved(false);
    setElapsed(0);
    setStepIndex(0);
    setAnswer('');
    setFeedback(null);
    setError('');
    setChat([]);
    setTurns(0);
    setOpen(true);
    setRunning(true);
    speakKorean(isIntermediate
      ? `${name || '학생'}님, 오늘 5분 한국어로 이야기해요. 주말에 뭐 했어요?`
      : stepModel(HANA_SELF_INTRO[0], { name, country }));
    if (isIntermediate) {
      setChat([{ role: 'tutor', text: `${name || '학생'}님, 안녕하세요! 오늘 5분 한국어로 이야기해요. 주말에 뭐 했어요?` }]);
    }
  }

  /* 연습 모달이 열려 있는 동안 우하단 AI·신고·데모 버튼이 마이크·보내기 버튼을 가리지 않게 숨긴다 */
  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('po-broadcast-live');
    return () => document.body.classList.remove('po-broadcast-live');
  }, [open]);

  /* ?tab=hana 로 들어오면 바로 연습을 시작한다 (한 번만) */
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!openInitially || autoStarted.current) return;
    autoStarted.current = true;
    startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openInitially]);

  const currentStep = HANA_SELF_INTRO[stepIndex] || HANA_SELF_INTRO[0];
  const model = stepModel(currentStep, { name, country });

  async function startListening(onText) {
    setError('');
    if (!recognitionSupported()) {
      setError(t('이 브라우저는 음성 인식을 지원하지 않아요. 글로 입력해도 됩니다.'));
      return;
    }
    try { await ensureMicPermission(); } catch (e) { /* 권한은 인식기가 다시 묻는다 */ }
    try { recRef.current?.stop?.(); } catch (e) { /* noop */ }
    const rec = createRecognizer({
      onResult: (text, isFinal) => {
        if (text) onText(text);
        if (isFinal) {
          setListening(false);
          try { rec.stop?.(); } catch (e) { /* noop */ }
        }
      },
      onEnd: () => setListening(false),
      onError: (message) => { setError(message); setListening(false); },
    });
    if (!rec) {
      setError(t('이 브라우저는 음성 인식을 지원하지 않아요. 글로 입력해도 됩니다.'));
      return;
    }
    rec.lang = 'ko-KR';
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch (e) {
      setError(t('마이크를 열지 못했어요. 글로 입력해도 됩니다.'));
      setListening(false);
    }
  }

  function submitIntro() {
    const result = checkSelfIntro(currentStep, answer, { name, country });
    setFeedback(result);
    if (result.ok) speakKorean(result.praise ? `${result.praise} 다음 문장이에요. ${stepModel(HANA_SELF_INTRO[Math.min(stepIndex + 1, HANA_SELF_INTRO.length - 1)], { name, country })}` : '좋아요');
  }

  function nextStep() {
    if (stepIndex >= HANA_SELF_INTRO.length - 1) {
      finish(false);
      return;
    }
    const next = stepIndex + 1;
    setStepIndex(next);
    setAnswer('');
    setFeedback(null);
    speakKorean(stepModel(HANA_SELF_INTRO[next], { name, country }));
  }

  async function sendChat(textArg) {
    const text = String(textArg ?? answer).trim();
    if (!text || thinking) return;
    setAnswer('');
    setError('');
    const history = [...chat];
    setChat((rows) => [...rows, { role: 'student', text }]);
    setThinking(true);
    const res = await askHanaTeacher({ history, studentText: text, name });
    setThinking(false);
    if (!res.ok) {
      const fallback = '음, 잠시 연결이 느렸어요. 다시 한 번 말해 줄래요?';
      setChat((rows) => [...rows, { role: 'tutor', text: fallback }]);
      setError(t('하나 쌤 연결이 잠시 느렸어요. 다시 말해 보세요. (텍스트로도 됩니다)'));
      return;
    }
    setTurns((n) => n + 1);
    setChat((rows) => [...rows, {
      role: 'tutor',
      text: res.reply,
      korean: res.korean,
      praise: res.praise,
      correction: res.correction?.has_issues ? res.correction : null,
    }]);
    speakKorean(res.reply);
  }

  /* ───────────── 진입 카드 ───────────── */
  const card = (
    <section
      className="overflow-hidden rounded-3xl border-2 p-4 shadow-sm sm:p-5"
      style={{ borderColor: `${accent}44`, backgroundColor: soft }}
      data-testid="korean-hana-card"
      data-week-done={week.done ? 'true' : 'false'}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-2xl shadow-sm" aria-hidden>👩‍🏫</span>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-black tracking-[0.16em]" style={{ color: accent }}>HANA TEACHER · WEEKLY 5 MIN</p>
          <p className="text-[16px] font-bold text-slate-900">{t('🎙️ 하나 쌤과 5분 말하기')} <span className="text-[11px] font-semibold text-slate-500">· {t('주 1회')}</span></p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">
            {isIntermediate
              ? t('중급반은 하나 쌤과 5분 동안 실제 한국어 대화를 합니다. (카페·직장·병원·문화)')
              : t('초급반은 5문장 자기소개를 완성합니다. 하나 쌤이 먼저 들려주고, 따라 말하면 칭찬해 줍니다.')}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold', week.done ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-500')}
            data-testid="korean-hana-week"
          >
            {week.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
            {week.done ? t('이번 주 완료 · {n}분', { n: week.minutes }) : t('이번 주 아직')}
          </span>
          <button
            type="button"
            onClick={startSession}
            data-testid="korean-hana-start"
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            <Mic className="h-4 w-4" /> {t('5분 시작')}
          </button>
        </div>
      </div>
      <p className="mt-2 text-[10.5px] text-slate-500">
        {isIntermediate ? t('5분이 지나면 자동으로 완료 기록이 남습니다.') : t('5문장을 모두 말하면 자기소개 1편이 완성됩니다.')}
        {' '}{levelInfo.emoji} {t(levelInfo.label)}
      </p>
    </section>
  );

  if (!open) return card;

  /* ───────────── 연습 모달 ───────────── */
  return (
    <>
      {card}
      <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4" data-testid="korean-hana-modal">
        <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          {/* 머리 */}
          <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #7F1D1D 100%)` }}>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white/20 text-xl" aria-hidden>👩‍🏫</span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold tracking-[0.18em] text-white/70">{isIntermediate ? 'FREE TALK · 5 MIN' : 'SELF-INTRODUCTION · 5 SENTENCES'}</p>
              <p className="text-[15px] font-bold leading-tight">{t('하나 쌤')} <span className="text-[11px] font-semibold text-white/70">· {t('한국어 말하기 선생님')}</span></p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-black tabular-nums" data-testid="korean-hana-timer">
              <Clock className="h-3.5 w-3.5" /> {fmt(elapsed)}
            </span>
            <button type="button" onClick={close} className="rounded-full bg-white/15 p-1.5" aria-label={t('닫기')} data-testid="korean-hana-close">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {!isIntermediate ? (
              <>
                {/* 5문장 진행 */}
                <div className="mb-3 flex items-center gap-1.5" data-testid="korean-hana-steps">
                  {HANA_SELF_INTRO.map((step, i) => (
                    <span
                      key={step.id}
                      className={cn(
                        'flex-1 rounded-full py-1 text-center text-[10px] font-black',
                        i < stepIndex ? 'bg-emerald-100 text-emerald-700' : i === stepIndex ? 'text-white' : 'bg-slate-100 text-slate-400',
                      )}
                      style={i === stepIndex ? { backgroundColor: accent } : undefined}
                      data-testid={`korean-hana-step-${i + 1}`}
                      data-state={i < stepIndex ? 'done' : i === stepIndex ? 'current' : 'todo'}
                    >
                      {i < stepIndex ? '✓ ' : ''}{i + 1}. {step.label}
                    </span>
                  ))}
                </div>

                <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-3" data-testid="korean-hana-model">
                  <p className="text-[10.5px] font-black tracking-[0.14em] text-rose-500">{stepIndex + 1} / 5 · {currentStep.label}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakKorean(model)}
                      data-testid="korean-hana-listen"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white"
                      style={{ backgroundColor: accent }}
                      aria-label={t('듣기')}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-[19px] font-extrabold leading-tight text-slate-900" data-no-i18n>{model}</p>
                      <p className="text-[11px] text-slate-500">{currentStep.rom} · {currentStep.en}</p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600">{currentStep.hint}</p>
                </div>

                <div className="mt-3 rounded-2xl border border-slate-200 p-3">
                  <p className="text-[11.5px] font-bold text-slate-700">{t('따라 말해 보세요')}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startListening((text) => setAnswer(text))}
                      data-testid="korean-hana-mic"
                      className={cn('inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-white', listening ? 'animate-pulse' : '')}
                      style={{ backgroundColor: listening ? '#DC2626' : accent }}
                    >
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {listening ? t('듣는 중…') : t('마이크로 말하기')}
                    </button>
                    <input
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') submitIntro(); }}
                      placeholder={t('글로 입력')}
                      data-testid="korean-hana-input"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-[14px] outline-none focus:border-rose-300"
                    />
                    <button
                      type="button"
                      onClick={submitIntro}
                      disabled={!answer.trim()}
                      data-testid="korean-hana-submit"
                      className="rounded-xl px-3 py-2 text-[12.5px] font-bold text-white disabled:opacity-40"
                      style={{ backgroundColor: accent }}
                    >
                      {t('확인')}
                    </button>
                  </div>
                  {error ? <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{error}</p> : null}

                  {feedback ? (
                    <div className={cn('mt-2 rounded-xl px-3 py-2', feedback.ok ? 'bg-emerald-50' : 'bg-amber-50')} data-testid="korean-hana-feedback" data-ok={feedback.ok ? 'true' : 'false'}>
                      <p className={cn('text-[12px] font-bold', feedback.ok ? 'text-emerald-700' : 'text-amber-800')}>
                        {feedback.ok ? `✅ ${feedback.praise}` : `💡 ${feedback.correction}`}
                      </p>
                      {!feedback.ok ? <p className="mt-0.5 text-[11px] text-amber-700">이렇게 말해 보세요: <b data-no-i18n>{feedback.model}</b></p> : null}
                      {feedback.ok ? (
                        <button
                          type="button"
                          onClick={nextStep}
                          data-testid="korean-hana-next"
                          className="mt-1.5 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-bold text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {stepIndex >= HANA_SELF_INTRO.length - 1 ? t('자기소개 완성!') : t('다음 문장')} <Play className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 rounded-2xl bg-slate-50 p-2.5">
                  <p className="text-[10.5px] font-bold text-slate-500">{t('완성되면 이렇게 말하게 됩니다')}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-700" data-no-i18n>{introScript({ name: name || '리나', country: country || '베트남' }).join(' → ')}</p>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2" data-testid="korean-hana-chat">
                  {chat.map((row, i) => (
                    <div key={`${row.role}-${i}`} className={cn('flex', row.role === 'student' ? 'justify-end' : 'justify-start')}>
                      <div className={cn('max-w-[86%] rounded-2xl px-3 py-2', row.role === 'student' ? 'bg-slate-900 text-white' : 'bg-rose-50 text-slate-800')} data-testid={`korean-hana-turn-${i + 1}`}>
                        <p className="text-[13.5px] font-semibold leading-relaxed" data-no-i18n>{row.text}</p>
                        {row.korean ? <p className="mt-0.5 text-[10.5px] text-slate-500">{row.korean}</p> : null}
                        {row.correction ? (
                          <p className="mt-1 rounded-lg bg-white px-2 py-1 text-[10.5px] text-amber-800">
                            ✅ <b data-no-i18n>{row.correction.corrected}</b>
                            {row.correction.issues?.[0] ? <span> · {row.correction.issues[0].why}</span> : null}
                          </p>
                        ) : null}
                        {row.role === 'tutor' ? (
                          <button type="button" onClick={() => speakKorean(row.text)} className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-500">
                            <Volume2 className="h-3 w-3" /> {t('다시 듣기')}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                  {thinking ? <p className="text-[11px] font-semibold text-slate-400">{t('하나 쌤이 듣고 있어요…')}</p> : null}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startListening((text) => sendChat(text))}
                    data-testid="korean-hana-mic"
                    className={cn('inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-white', listening ? 'animate-pulse' : '')}
                    style={{ backgroundColor: listening ? '#DC2626' : accent }}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    {listening ? t('듣는 중…') : t('마이크')}
                  </button>
                  <input
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }}
                    placeholder={t('한국어로 대답해 보세요')}
                    data-testid="korean-hana-input"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-[14px] outline-none focus:border-rose-300"
                  />
                  <button type="button" onClick={() => sendChat()} disabled={thinking || !answer.trim()} data-testid="korean-hana-send" className="rounded-xl px-3 py-2 text-white disabled:opacity-40" style={{ backgroundColor: accent }}>
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                {error ? <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{error}</p> : null}
              </>
            )}

            {done ? (
              <div className="mt-3 rounded-2xl bg-emerald-50 px-3 py-2.5 text-center" data-testid="korean-hana-done">
                <p className="text-[13px] font-bold text-emerald-700">🎉 {t('이번 주 아바타 말하기 완료!')}</p>
                <p className="mt-0.5 text-[11px] text-emerald-700/80">
                  {isIntermediate ? t('5분 대화 {n}턴을 마쳤습니다.', { n: turns }) : t('5문장 자기소개를 완성했습니다.')} · {t('원장 화면 [아바타 5분] 칸에 표시됩니다.')}
                </p>
              </div>
            ) : null}
          </div>

          {/* 발 */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-2.5 sm:justify-between">
            <p className="hidden min-w-0 flex-1 text-[10.5px] text-slate-400 sm:block">
              {isIntermediate ? t('5분이 지나면 자동 완료 · 언제든 마칠 수 있어요') : t('5문장을 다 말하거나, 오늘은 여기까지 눌러도 기록됩니다')}
            </p>
            <div className="flex items-center gap-1.5">
              {running ? (
                <button type="button" onClick={() => setRunning(false)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-bold text-slate-500">
                  <Square className="h-3 w-3" /> {t('잠시 멈춤')}
                </button>
              ) : (
                <button type="button" onClick={() => setRunning(true)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-bold text-slate-600">
                  <Play className="h-3 w-3" /> {t('계속')}
                </button>
              )}
              {!done ? (
                <button type="button" onClick={() => finish(false)} data-testid="korean-hana-finish" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-[11.5px] font-bold text-white" style={{ backgroundColor: accent }}>
                  <Sparkles className="mr-1 inline h-3 w-3" /> {t('연습 마치기')}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
