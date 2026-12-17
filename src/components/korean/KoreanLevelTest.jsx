import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, Clock, Loader2, RotateCcw, Sparkles, UserRound, GraduationCap, Globe2, Zap, Target,
} from 'lucide-react';
import { KOREAN_LEVEL_TEST, KOREAN_DOMAINS, levelTestQuestions, scoreDiagnostic } from '@/data/koreanLevelTest.js';
import { KOREAN_LEVELS } from '@/data/koreanWebzine.js';
import { loadLearner, saveLearner } from '@/lib/koreanCourse.js';
import { recordLevelTest, saveEnrollment, syncLearnerRemote } from '@/lib/koreanStudy.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanLevelTest — 통합 입학진단 (초급 6문항 → 기준 통과 시 중급 6문항) → 반 자동 배정
 *
 * 성헌님 확정(2026-12-17 추가)
 *  · 초급/중급을 고르게 하지 않는다. 한 번의 진단으로 초급 6문항을 풀고,
 *    기준(4문항) 이상이면 중급 6문항이 자동으로 이어진다.
 *  · 결과 화면에서 "한국인처럼 말하기" 5영역 점수표를 보여 주고 저장한다.
 *    (① 시제 ② 의문문·부정문 ③ 어순 ④ 핵심 표현 ⑤ 즉문즉답)
 *
 * 화면 원칙: 한 화면에 한 가지 행동, 큰 글씨, 짧은 1줄 안내.
 */
export default function KoreanLevelTest({
  academyCode = 'koreanclick',
  academyName = '코리언클릭 국제교육원',
  accent = '#B4232A',
  onDone,
  embedded = false,
  nextLabel = '',
  nextHint = '',
}) {
  const allQuestions = useMemo(() => levelTestQuestions(), []);
  const { t } = useKLang();
  const aQuestions = useMemo(() => allQuestions.filter((q) => q.part === 'A'), [allQuestions]);
  const bQuestions = useMemo(() => allQuestions.filter((q) => q.part === 'B'), [allQuestions]);

  const [step, setStep] = useState('intro'); // intro | partA | partB | result
  const [name, setName] = useState('');
  const [nationality, setNationality] = useState('');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [partANote, setPartANote] = useState(null);
  const [result, setResult] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(KOREAN_LEVEL_TEST.minutes * 60);
  const [saving, setSaving] = useState(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    const learner = loadLearner();
    if (learner?.name) setName(learner.name);
    try {
      const saved = localStorage.getItem('playon_korean_nationality_v1');
      if (saved) setNationality(saved);
    } catch { /* noop */ }
  }, []);

  const questions = step === 'partB' ? bQuestions : aQuestions;

  const submit = useCallback(async (finalAnswers) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const scored = scoreDiagnostic(finalAnswers);
    const learner = saveLearner({ id: loadLearner().id, name: name.trim() });
    try { localStorage.setItem('playon_korean_nationality_v1', nationality.trim()); } catch { /* noop */ }
    const enrollment = saveEnrollment(academyCode, {
      learnerId: learner.id,
      name: learner.name,
      nationality: nationality.trim(),
      level: scored.level,
      levelScore: scored.score,
      bySection: scored.domains,
      domains: scored.domains,
      weak: scored.weak,
      partA: scored.partA,
      partB: scored.partB,
      testAt: new Date().toISOString(),
    });
    recordLevelTest(academyCode, { score: scored.score, level: scored.level });
    setResult({ ...scored, enrollment });
    setStep('result');
    setSaving(true);
    await syncLearnerRemote({
      action: 'enroll',
      academy_code: academyCode,
      learner_id: learner.id,
      learner_name: learner.name,
      nationality: nationality.trim(),
      level: scored.level,
      level_score: scored.score,
      by_section: scored.domains,
      weak_domains: scored.weak,
      part_a: scored.partA,
      part_b: scored.partB,
      test_at: new Date().toISOString(),
    });
    setSaving(false);
  }, [academyCode, name, nationality]);

  // 3분 타이머 — 끝나면 지금까지 고른 답으로 채점
  useEffect(() => {
    if (step !== 'partA' && step !== 'partB') return undefined;
    if (secondsLeft <= 0) { submit(answers); return undefined; }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, secondsLeft, answers, submit]);

  function start() {
    if (!name.trim() || !nationality.trim()) return;
    submittedRef.current = false;
    setAnswers({});
    setIndex(0);
    setPartANote(null);
    setSecondsLeft(KOREAN_LEVEL_TEST.minutes * 60);
    setResult(null);
    setStep('partA');
  }

  function pick(option) {
    const q = questions[index];
    setAnswers((prev) => ({ ...prev, [q.id]: option }));
  }

  function next() {
    if (index + 1 < questions.length) { setIndex((i) => i + 1); return; }
    if (step === 'partA') {
      const scored = scoreDiagnostic(answers);
      if (scored.advanced) {
        setPartANote(scored.partA);
        setIndex(0);
        setStep('partB');
        return;
      }
      submit(answers);
      return;
    }
    submit(answers);
  }

  const picked = questions[index] ? answers[questions[index].id] : undefined;
  const wrapper = cn('w-full', !embedded && 'mx-auto max-w-3xl px-4 py-8 sm:px-6');

  /* ───────── 시작 ───────── */
  if (step === 'intro') {
    return (
      <div className={wrapper} data-testid="korean-level-test">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="p-6 text-white sm:p-9" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[12px] font-bold tracking-[0.14em]">
              <Sparkles className="h-4 w-4" /> {t('입학진단 · 약 3분')}
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">{t(KOREAN_LEVEL_TEST.title)}</h1>
            <p className="mt-3 max-w-xl text-lg leading-relaxed text-white/90">
              {t('초급 6문제를 먼저 풀고, 잘하면 중급 6문제가 이어서 나옵니다.')}
            </p>
            <p className="mt-2 text-sm text-white/70">{KOREAN_LEVEL_TEST.intro_en}</p>
          </div>
          <div className="space-y-5 p-6 sm:p-9">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-700"><UserRound className="h-4 w-4" /> {t('이름 (Name) *')}</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('예) Lina')}
                  maxLength={20}
                  data-testid="korean-lt-name"
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-300 px-4 py-3.5 text-lg outline-none focus:border-slate-600"
                />
              </label>
              <label className="block">
                <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-700"><Globe2 className="h-4 w-4" /> {t('국적 (Nationality) *')}</span>
                <input
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder={t('예) Vietnam')}
                  maxLength={40}
                  list="korean-nationality-list"
                  data-testid="korean-lt-nationality"
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-300 px-4 py-3.5 text-lg outline-none focus:border-slate-600"
                />
                <datalist id="korean-nationality-list">
                  {['Vietnam', 'Indonesia', 'Thailand', 'Philippines', 'India', 'Japan', 'China', 'Brazil', 'Mexico', 'Egypt', 'Tunisia', 'Turkey', 'Russia', 'USA', 'France', 'Myanmar', 'Cambodia', 'Mongolia', 'Uzbekistan', 'Kazakhstan'].map((c) => <option key={c} value={c} />)}
                </datalist>
              </label>
            </div>
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
              {t('① 이름·국적 → ② 초급 6문제 → ③ 중급 6문제(자동) → ④ 반 배정')}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={start}
                disabled={!name.trim() || !nationality.trim()}
                data-testid="korean-lt-start"
                className="inline-flex items-center gap-2 rounded-xl px-7 py-4 text-lg font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                <Clock className="h-5 w-5" /> {t('진단 시작하기')} <ArrowRight className="h-5 w-5" />
              </button>
              {!onDone ? (
                <Link to={`/a/${academyCode}/recruit`} className="text-sm font-semibold text-slate-500 underline-offset-2 hover:underline">{t('모집공고로 돌아가기')}</Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ───────── 문항 ───────── */
  if (step === 'partA' || step === 'partB') {
    const q = questions[index];
    const domain = KOREAN_DOMAINS.find((d) => d.id === q.domain);
    return (
      <div className={wrapper} data-testid="korean-level-test" data-part={step === 'partB' ? 'B' : 'A'}>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setStep('intro')} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600">
              <ArrowLeft className="h-4 w-4" /> {t('처음으로')}
            </button>
            <div className="flex items-center gap-2 text-sm font-bold">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[12px]" style={{ color: accent }} data-testid="korean-lt-part">
                {step === 'partB' ? t('중급 6문제') : t('초급 6문제')} · {index + 1}/{questions.length}
              </span>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]', secondsLeft <= 30 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600')} data-testid="korean-lt-timer">
                <Clock className="h-3.5 w-3.5" /> {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
          </div>

          {step === 'partB' && index === 0 ? (
            <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800" data-testid="korean-lt-advanced">
              🎉 {t('초급 {a}/{b} 통과! 이제 중급 문제가 이어집니다.', { a: partANote?.correct, b: partANote?.total })}
            </div>
          ) : null}

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full transition-all" style={{ width: `${((index + 1) / questions.length) * 100}%`, backgroundColor: accent }} />
          </div>

          <p className="mt-6 text-sm font-bold tracking-[0.1em]" style={{ color: accent }}>
            {domain?.emoji} {t(domain?.label)} · {t(domain?.desc)}
          </p>
          <h2 className="mt-2 text-2xl font-bold leading-snug text-slate-900 sm:text-[28px]" data-testid="korean-lt-question">{q.q}</h2>
          <p className="mt-1.5 text-sm text-slate-500">{q.q_en}</p>

          <div className="mt-5 grid gap-2.5">
            {q.options.map((option) => {
              const chosen = picked === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pick(option)}
                  data-testid="korean-lt-option"
                  data-answer={option === q.answer ? 'true' : 'false'}
                  className={cn(
                    'flex items-center justify-between rounded-2xl border-2 px-5 py-4 text-left text-lg font-semibold transition',
                    chosen ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50',
                  )}
                >
                  <span>{option}</span>
                  {chosen ? <Check className="h-5 w-5" /> : null}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between gap-2">
            <p className="text-sm text-slate-400">{t('답한 문제 {a} / {b}', { a: Object.keys(answers).filter((k) => questions.some((x) => x.id === k)).length, b: questions.length })}</p>
            <button
              type="button"
              onClick={next}
              disabled={!picked}
              data-testid="korean-lt-next"
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-bold text-white disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              {index + 1 >= questions.length ? (step === 'partA' ? t('초급 채점') : t('채점하고 반 배정')) : t('다음 문제')} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ───────── 결과 · 5영역 점수표 ───────── */
  const level = KOREAN_LEVELS[result.level];
  return (
    <div className={wrapper} data-testid="korean-level-test">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="p-6 text-center text-white sm:p-9" style={{ background: `linear-gradient(135deg, ${level.color} 0%, #1F2937 100%)` }}>
          <p className="text-[12px] font-bold tracking-[0.18em] text-white/70">{t('배정 결과 · PLACEMENT')}</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-3" data-testid="korean-lt-level" data-level={result.level}>
            <GraduationCap className="h-6 w-6" />
            <span className="text-2xl font-bold">{level.emoji} {t(level.label)}</span>
            <span className="text-sm text-white/85">{t(level.slot)}</span>
          </div>
          <p className="mt-3 text-lg font-semibold" data-testid="korean-lt-score">
            {t('초급 {a}/{b}', { a: result.partA.correct, b: result.partA.total })}
            {result.partB.taken ? ` · ${t('중급 {a}/{b}', { a: result.partB.correct, b: result.partB.total })}` : ` · ${t('중급 문제는 다음에')}`}
          </p>
          <p className="mt-1 text-sm text-white/75">{t(level.desc)}</p>
        </div>

        <div className="space-y-5 p-5 sm:p-8">
          <div>
            <p className="flex items-center gap-1.5 text-base font-bold text-slate-900"><Target className="h-4 w-4" style={{ color: accent }} /> {t('한국인처럼 말하기 5영역')}</p>
            <p className="text-sm text-slate-500">{t('영역별 점수가 이번 주 맞춤 숙제의 기준이 됩니다.')}</p>
            <div className="mt-3 space-y-2" data-testid="korean-lt-domains">
              {KOREAN_DOMAINS.map((d) => {
                const row = result.domains[d.id] || { correct: 0, total: 0, score: 0 };
                const weak = result.weak.includes(d.id);
                return (
                  <div key={d.id} className={cn('rounded-xl border px-3 py-2.5', weak ? 'border-rose-200 bg-rose-50/60' : 'border-slate-200')} data-domain={d.id} data-score={row.score}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-800">{d.emoji} {t(d.label)}</span>
                      <span className={cn('text-sm font-bold', weak ? 'text-rose-600' : 'text-emerald-600')}>
                        {t('{n}점', { n: row.score })} <span className="text-[11px] font-normal text-slate-400">{row.correct}/{row.total}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${row.score}%`, backgroundColor: weak ? '#E11D48' : accent }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {result.weak.length ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
              <b>{t('약점 영역:')}</b> {result.weak.map((id) => t(KOREAN_DOMAINS.find((d) => d.id === id)?.label)).join(' · ')} — {t('이 영역으로 이번 주 맞춤 숙제를 자동으로 만들어 드립니다.')}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onDone?.(result.level, result)}
              data-testid="korean-lt-continue"
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-bold text-white shadow-sm"
              style={{ backgroundColor: accent }}
            >
              {nextLabel ? t(nextLabel) : t('{label} 예습 시작하기', { label: t(level.label) })} <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => { submittedRef.current = false; setStep('intro'); setAnswers({}); }}
              data-testid="korean-lt-retry"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-600"
            >
              <RotateCcw className="h-4 w-4" /> {t('다시 진단')}
            </button>
            {saving ? <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('학원에 저장 중…')}</span> : null}
          </div>
          <p className="flex items-center gap-1 text-xs text-slate-400"><Zap className="h-3.5 w-3.5" /> {nextHint ? t(nextHint) : t('다음: 이번 주 맞춤 숙제 → 웹진 예습 → 목요일 1시간 게임 수업')}</p>
        </div>
      </div>
    </div>
  );
}
