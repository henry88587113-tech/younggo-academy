import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Gamepad2, Lightbulb, RotateCcw, Volume2, XCircle,
} from 'lucide-react';
import { KOREAN_STAGES } from '@/data/koreanCourse.js';
import { KOREAN_LEVELS, unitsForLevel, unitCheckQuestions, koreanStepLabel } from '@/data/koreanWebzine.js';
import { recordUnitComplete, unitProgress, syncLearnerRemote } from '@/lib/koreanStudy.js';
import { speakKorean } from '@/lib/koreanSpeech.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';
import { WebzineBoard } from './KoreanCards.jsx';
import KoreanStepRoadmap from './KoreanStepRoadmap.jsx';

/**
 * KoreanWebzine — 초보 1~5 · 중급 1~5 카드형 웹진 교재 + 꼼수 방지 예습 추적
 *
 * 성헌님 지시
 *  · 2026-12-17: 한글 낱자 카드가 아니라 **웹진 기사**로 읽는다.
 *  · 2026-12-18: 참고 이미지 4장(자연&날씨 20단어 · 쉬운 한국어 51문장 · 자모 결합표 · 일상 장소 20단어)의
 *    파스텔 카드 디자인과 초직관 구성을 그대로 살린다. 단계는 초보 1~5 + 중급 1~5 딱 10단계.
 *  · 스크롤만 내리는 꼼수를 막기 위해, 단원 끝 **이해 확인 3문제를 모두 맞혀야** `✅ 예습 완료`가 찍힌다.
 */

const ITEM_MAP = (() => {
  const map = {};
  for (const stage of KOREAN_STAGES) for (const item of stage.items) map[item.id] = item;
  return map;
})();

const BOARD_TYPES = ['jamo', 'cards', 'sentences', 'verbs', 'tense', 'tenses', 'table', 'dialogue', 'compare', 'reading'];

export default function KoreanWebzine({
  academyCode = 'koreanclick',
  profile,
  accent = '#B4232A',
  soft = '#FFF5F2',
  onChanged,
  onGame,
  initialUnitId = null,
}) {
  const level = profile?.enrollment?.level || 'beginner';
  const levelInfo = KOREAN_LEVELS[level] || KOREAN_LEVELS.beginner;
  const { t } = useKLang();
  const ownUnits = useMemo(() => unitsForLevel(level), [level]);
  const otherUnits = useMemo(() => unitsForLevel(level === 'intermediate' ? 'beginner' : 'intermediate'), [level]);
  const allUnits = useMemo(() => [...ownUnits, ...otherUnits], [ownUnits, otherUnits]);
  const [openUnitId, setOpenUnitId] = useState(null);
  const [view, setView] = useState('list'); // list | read | check
  const [picks, setPicks] = useState({});
  const [checked, setChecked] = useState(false);
  const [passed, setPassed] = useState(false);
  const startedAt = useRef(null);
  const readRef = useRef(null);

  const unit = allUnits.find((u) => u.id === openUnitId) || null;
  const questions = useMemo(() => (unit ? unitCheckQuestions(unit) : []), [unit]);

  // 숙제에서 특정 단원으로 바로 들어올 때
  useEffect(() => {
    if (!initialUnitId) return;
    if (!allUnits.some((u) => u.id === initialUnitId)) return;
    setOpenUnitId(initialUnitId);
    setView('read');
    setPicks({});
    setChecked(false);
    setPassed(false);
    startedAt.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUnitId]);

  function openUnit(unitId) {
    setOpenUnitId(unitId);
    setView('read');
    setPicks({});
    setChecked(false);
    setPassed(false);
    startedAt.current = Date.now();
  }

  /* 단원 카드를 누르면 펼쳐진 본문 영역으로 부드럽게 자동 스크롤한다 */
  useEffect(() => {
    if (view !== 'read') return undefined;
    const id = window.setTimeout(() => {
      readRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(id);
  }, [view, openUnitId]);

  function beginCheck() {
    setView('check');
    setPicks({});
    setChecked(false);
    setPassed(false);
  }

  function submitCheck() {
    const allRight = questions.every((q) => picks[q.id] === q.answer);
    setChecked(true);
    setPassed(allRight);
    if (!allRight) return;
    const minutes = Math.max(1, Math.min(30, Math.ceil((Date.now() - (startedAt.current || Date.now())) / 60000)));
    const score = 100;
    recordUnitComplete(academyCode, { unitId: unit.id, minutes, checkScore: score });
    syncLearnerRemote({
      action: 'study',
      academy_code: academyCode,
      learner_id: profile?.enrollment?.learnerId || '',
      learner_name: profile?.enrollment?.name || '',
      level: unit.level,
      unit_id: unit.id,
      kind: 'prep',
      minutes,
      check_score: score,
    });
    onChanged?.();
  }

  const correctCount = questions.filter((q) => picks[q.id] === q.answer).length;
  const ownDone = ownUnits.filter((u) => unitProgress(profile?.study, u.id).done).length;

  /* ---------------- 단원 목록 ---------------- */
  if (view === 'list' || !unit) {
    const renderUnit = (u) => {
      const p = unitProgress(profile?.study, u.id);
      const isOther = u.level !== level;
      return (
        <div
          key={u.id}
          data-testid={`korean-unit-card-${u.id}`}
          data-done={p.done ? 'true' : 'false'}
          data-step={koreanStepLabel(u)}
          className={cn('flex flex-col rounded-2xl border bg-white p-3.5 shadow-sm', p.done ? 'border-emerald-200' : isOther ? 'border-slate-200/80' : 'border-slate-200')}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-black text-white"
              style={{ backgroundColor: isOther ? '#94A3B8' : accent }}
            >
              {u.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black tracking-[0.14em] text-slate-400">{koreanStepLabel(u)} · UNIT {u.no} · {t('{n}분', { n: u.minutes })}</p>
              <h3 className="mt-0.5 text-sm font-bold leading-snug text-slate-900">{u.title}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">{u.title_en}</p>
            </div>
            {p.done
              ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700" data-testid={`korean-unit-done-${u.id}`}><CheckCircle2 className="h-3 w-3" /> {t('예습 완료')}</span>
              : <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700"><Circle className="h-3 w-3" /> {t('미완료')}</span>}
          </div>
          <p className="mt-2 flex-1 text-[12.5px] leading-relaxed text-slate-600">{u.summary}</p>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openUnit(u.id)}
              data-testid={`korean-unit-open-${u.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: isOther ? '#64748B' : accent }}
            >
              {p.done ? t('복습하기') : t('읽고 예습하기')} <ArrowRight className="h-3.5 w-3.5" />
            </button>
            {p.done ? <span className="text-[10px] font-semibold text-slate-400">{t('이해 확인 {a}점 · {b}분', { a: p.checkScore, b: p.minutes })}</span> : null}
          </div>
        </div>
      );
    };

    return (
      <section className="space-y-4" data-testid="korean-webzine">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
              <BookOpen className="h-3 w-3" /> WEBZINE TEXTBOOK · {t(levelInfo.label)}
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900">{t('이번 주 웹진 교재')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {t('카드를 눌러 소리를 듣고 → 이해 확인 3문제를 모두 맞히면 ✅ 예습 완료가 찍힙니다. (스크롤만 내리면 통과되지 않습니다)')}
            </p>
          </div>
          <span className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-500">
            {t('{a} / {b}단계 완료', { a: ownDone, b: ownUnits.length })}
          </span>
        </div>

        {/* 초보 1~5 · 중급 1~5 로드맵 — 지금 내 단계가 한눈에 */}
        <KoreanStepRoadmap study={profile?.study} level={level} accent={accent} onOpen={openUnit} />

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-slate-600">
            <span className="h-3 w-1 rounded-full" style={{ backgroundColor: accent }} />
            {t(levelInfo.label)} · {t('내 단계 5개')}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {ownUnits.map(renderUnit)}
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-slate-500">
            <span className="h-3 w-1 rounded-full bg-slate-300" />
            {t(level === 'intermediate' ? '초급반 · 초보 1~5 (이어서 볼 수 있어요)' : '중급반 · 중급 1~5 (이어서 볼 수 있어요)')}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {otherUnits.map(renderUnit)}
          </div>
        </div>

        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          {t('예습을 하지 않은 학생은 원장·강사 화면에 ⚠️ 미완료 · 🔴 미달성으로 바로 표시됩니다. 그래서 수업 전에 단원 하나만 읽어도 큰 차이가 납니다.')}
        </p>
      </section>
    );
  }

  /* ---------------- 읽기 ---------------- */
  if (view === 'read') {
    const unitLevelInfo = KOREAN_LEVELS[unit.level] || levelInfo;
    return (
      <article ref={readRef} className="space-y-4 pb-2 scroll-mt-3" data-testid="korean-unit-read" data-unit={unit.id} data-step={koreanStepLabel(unit)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => setView('list')} data-testid="korean-unit-back" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
            <ArrowLeft className="h-3.5 w-3.5" /> {t('단원 목록')}
          </button>
          <span className="text-[11px] font-bold text-slate-400">{koreanStepLabel(unit)} · {t(unitLevelInfo.label)} · {t('약 {n}분', { n: unit.minutes })}</span>
        </div>

        <header className="rounded-3xl p-5 text-white shadow-sm sm:p-7" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
          <p className="text-[11px] font-bold tracking-[0.2em] text-white/70">KOREANCLICK WEBZINE · {koreanStepLabel(unit)}</p>
          <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{unit.title}</h1>
          <p className="mt-1 text-[13px] text-white/80">{unit.summary}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5 text-[10.5px]">
            {unit.goals.map((g) => <li key={g} className="rounded-full bg-white/15 px-2.5 py-1">{g}</li>)}
          </ul>
        </header>

        <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          {unit.blocks.map((block, i) => {
            const key = `b-${i}`;
            if (BOARD_TYPES.includes(block.type)) {
              return <div key={key} data-testid={`korean-board-${block.type}-${i + 1}`}><WebzineBoard block={block} accent={accent} /></div>;
            }
            if (block.type === 'lead') {
              return (
                <p key={key} className="border-l-4 pl-3 text-[15px] font-semibold leading-relaxed text-slate-800" style={{ borderColor: accent }}>
                  {block.text}
                  {block.text_en ? <span className="mt-1 block text-xs font-normal text-slate-400">{block.text_en}</span> : null}
                </p>
              );
            }
            if (block.type === 'section') {
              return (
                <section key={key} className="space-y-1">
                  <h2 className="text-[15.5px] font-bold text-slate-900">{block.h}</h2>
                  <p className="text-[14px] leading-relaxed text-slate-700">{block.p}</p>
                  {block.p_en ? <p className="text-[11px] leading-relaxed text-slate-400">{block.p_en}</p> : null}
                </section>
              );
            }
            if (block.type === 'example') {
              return (
                <div key={key} className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                  <button type="button" onClick={() => speakKorean(block.ko)} className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: accent }} aria-label={t('듣기')}>
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                  <div>
                    <p className="text-base font-bold text-slate-900" data-no-i18n>{block.ko}</p>
                    <p className="text-[11px] text-slate-500">{block.rom}</p>
                    <p className="text-[11px] text-slate-500">{block.en}</p>
                  </div>
                </div>
              );
            }
            if (block.type === 'phrase') {
              return (
                <div key={key} className="rounded-xl border px-3 py-2.5" style={{ borderColor: `${accent}55`, backgroundColor: soft }}>
                  <p className="text-[10px] font-bold tracking-[0.14em]" style={{ color: accent }}>{t('핵심 표현 · KEY EXPRESSION')}</p>
                  <div className="mt-1 flex items-start gap-2">
                    <button type="button" onClick={() => speakKorean(block.ko)} className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: accent }} aria-label={t('듣기')}>
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <div>
                      <p className="text-base font-bold text-slate-900" data-no-i18n>{block.ko}</p>
                      <p className="text-[11px] text-slate-500">{block.rom} · {block.en}</p>
                      {block.note ? <p className="mt-0.5 text-[11px] text-slate-400">{block.note}</p> : null}
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <p key={key} className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {block.text}
              </p>
            );
          })}

          {/* 이 단원의 교재 카드 — 소리로 듣고 넘어간다 (게임 문항과 같은 카드) */}
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t('이 단원 카드 {n}장', { n: unit.cards.length })}</h2>
            <p className="text-[11px] text-slate-500">{t('소리를 듣고 따라 읽어 보세요. 외운 카드는 수업 게임에서 바로 나옵니다.')}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {unit.cards.map((id) => {
                const item = ITEM_MAP[id];
                if (!item) return null;
                return (
                  <div key={id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2" data-testid={`korean-webzine-card-${id}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{item.ko} <span className="ml-1 text-[11px] font-semibold" style={{ color: accent }}>{item.rom}</span></p>
                      <p className="truncate text-[11px] text-slate-500">{item.en}</p>
                    </div>
                    <button type="button" onClick={() => speakKorean(item.tts || item.ko)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600" aria-label={t('{w} 듣기', { w: item.ko })}>
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">{t('다 읽었으면 3문제로 확인하세요. 3문제를 모두 맞혀야 예습 완료입니다.')}</p>
          <button
            type="button"
            onClick={beginCheck}
            data-testid="korean-unit-check-start"
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            <CheckCircle2 className="h-4 w-4" /> {t('이해 확인 3문제')}
          </button>
        </div>
      </article>
    );
  }

  /* ---------------- 이해 확인 ---------------- */
  return (
    <section className="space-y-4" data-testid="korean-unit-check" data-unit={unit.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setView('read')} data-testid="korean-check-read" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('본문 다시 읽기')}
        </button>
        <span className="text-[11px] font-bold text-slate-400">{koreanStepLabel(unit)} · {t('이해 확인 {n}문제', { n: questions.length })}</span>
      </div>

      {questions.map((q, qi) => {
        const picked = picks[q.id];
        return (
          <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid={`korean-check-q-${qi + 1}`}>
            <p className="text-[11px] font-bold tracking-[0.14em]" style={{ color: accent }}>Q{qi + 1}</p>
            <h3 className="mt-1 text-base font-bold text-slate-900">{q.q}</h3>
            <p className="text-[11px] text-slate-500">{q.q_en}</p>
            <div className="mt-2 grid gap-1.5">
              {q.options.map((option) => {
                const chosen = picked === option;
                const isAnswer = option === q.answer;
                const tone = checked
                  ? isAnswer ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : chosen ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-500'
                  : chosen ? 'border-slate-800 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => { if (!checked) setPicks((p) => ({ ...p, [q.id]: option })); }}
                    data-testid="korean-check-option"
                    data-answer={isAnswer ? 'true' : 'false'}
                    className={cn('flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm font-semibold transition', tone)}
                  >
                    <span>{option}</span>
                    {checked && isAnswer ? <CheckCircle2 className="h-4 w-4" /> : null}
                    {checked && chosen && !isAnswer ? <XCircle className="h-4 w-4" /> : null}
                  </button>
                );
              })}
            </div>
            {checked && picks[q.id] !== q.answer ? (
              <p className="mt-2 text-[11px] leading-relaxed text-rose-600">{t('정답은 {ans} — {why}', { ans: q.answer, why: q.why })}</p>
            ) : null}
          </div>
        );
      })}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur" data-testid="korean-check-result" data-passed={passed ? 'true' : 'false'}>
        <p className={cn('text-xs font-bold', passed ? 'text-emerald-700' : checked ? 'text-rose-600' : 'text-slate-500')}>
          {passed ? t('✅ 예습 완료! 3문제를 모두 맞혔습니다. (이해 확인 {a}/3)', { a: correctCount }) : checked ? t('아쉬워요 — {a}/3. 설명을 보고 다시 풀어 보세요.', { a: correctCount }) : t('3문제를 모두 풀고 채점을 눌러 주세요.')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {checked && !passed ? (
            <button
              type="button"
              onClick={() => { setChecked(false); setPicks({}); }}
              data-testid="korean-check-retry"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t('다시 풀기')}
            </button>
          ) : null}
          {!checked ? (
            <button
              type="button"
              onClick={submitCheck}
              disabled={questions.some((q) => !picks[q.id])}
              data-testid="korean-check-submit"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              {t('채점하기')}
            </button>
          ) : null}
          {passed ? (
            <>
              <button
                type="button"
                onClick={() => setView('list')}
                data-testid="korean-check-back"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600"
              >
                {t('단원 목록')}
              </button>
              {onGame ? (
                <button
                  type="button"
                  onClick={onGame}
                  data-testid="korean-check-game"
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  <Gamepad2 className="h-4 w-4" /> {t('게임으로 확인')}
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
