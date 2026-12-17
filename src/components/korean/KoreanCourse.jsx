import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, RotateCcw, Volume2, Trophy, Sparkles, Loader2,
  Flame, Play, BookOpen, Save, UserRound, Gamepad2,
} from 'lucide-react';
import { KOREAN_STAGES, getKoreanStage, koreanSpeechText } from '@/data/koreanCourse.js';
import {
  KOREAN_ACADEMY_CODE, emptyStageProgress, loadGuestProgress, saveGuestProgress,
  normalizeStageProgress, progressMap, knownCount, masteryPercent, courseTotals,
  korean_getMyProgress, korean_saveProgress, korean_saveLearnerProgress,
  loadLearner, saveLearner, buildStageQuiz, quizScore,
} from '@/lib/koreanCourse.js';
import { playEnglishAudio, stopEnglishAudio, gameAudioSupported } from '@/lib/gameAudio.js';
import { useToast } from '@/components/ui/use-toast';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanCourse — 코리언클릭 국제교육원 왕초보 6단계 (카훗처럼 전자동 수업의 1·2·3단계)
 *
 *  1) 교재 카드로 먼저 외우기 — 아는 카드는 [알아요(통과)]로 패스, 모르는 것만 [더 외우기]
 *  2) 단계별 진행이 자동 저장 — 로그인 학생이면 Firestore(학생 마이페이지·원장 대시보드),
 *     로그인 전이면 이 브라우저에만 저장
 *  3) 방금 외운 카드로 바로 게임(4지선다·듣기) → 점수가 이력에 남는다
 *
 * 이 컴포넌트는 공개 사이트(#/a/koreanclick/korean)와 학생 포털(#/student/korean)에서 함께 쓴다.
 */
export default function KoreanCourse({
  academyCode = KOREAN_ACADEMY_CODE,
  academyName = '코리언클릭 국제교육원',
  primaryColor = '#B4232A',
  secondaryColor = '#FFF5F2',
  student = null,
  embedded = false,
  onGameDone = null,
  initialPlayStage = null,
}) {
  const { toast } = useToast();
  const { t, lang } = useKLang();
  const accent = primaryColor || '#B4232A';
  const soft = secondaryColor || '#FFF5F2';

  const [loading, setLoading] = useState(true);
  const [map, setMap] = useState(() => progressMap([]));
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error | local
  const [learner, setLearner] = useState(() => loadLearner());
  const [nameDraft, setNameDraft] = useState('');
  const [nameOpen, setNameOpen] = useState(false);
  const [view, setView] = useState('stages'); // stages | cards | summary | quiz
  const [activeStageId, setActiveStageId] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [quiz, setQuiz] = useState(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPicked, setQuizPicked] = useState(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizResult, setQuizResult] = useState(null);
  const dirtyRef = useRef({});
  const mapRef = useRef({});
  const saveTimer = useRef(null);
  const quizStartedAt = useRef(null);
  const wrongRef = useRef([]);

  const studentId = student?.student_id || null;
  const studentName = student?.student_name || null;

  /* ---------------- 진행 불러오기 ---------------- */
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      if (studentId) {
        const res = await korean_getMyProgress();
        if (!active) return;
        if (res.success) {
          mapRef.current = progressMap(res.data?.progress || []);
          setMap(mapRef.current);
          setSaveState('idle');
        } else {
          setMap(progressMap([]));
          setSaveState('error');
        }
      } else {
        mapRef.current = loadGuestProgress(academyCode);
        setMap(mapRef.current);
        setSaveState('local');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [studentId, academyCode]);

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try { stopEnglishAudio(); } catch { /* noop */ }
  }, []);


  /* ---------------- 저장 ---------------- */
  const flushSave = useCallback(async () => {
    const pending = dirtyRef.current;
    dirtyRef.current = {};
    const rows = Object.values(pending);
    if (!rows.length) return;
    for (const row of rows) saveGuestProgress(academyCode, row); // 이 기기에는 항상 남긴다
    if (!studentId && !learner.name) {
      setSaveState('local');
      return;
    }
    setSaveState('saving');
    let ok = true;
    for (const row of rows) {
      const res = studentId
        ? await korean_saveProgress(row)
        : await korean_saveLearnerProgress({ academyCode, learnerId: learner.id, learnerName: learner.name, stageProgress: row });
      if (!res?.success) ok = false;
    }
    setSaveState(ok ? 'saved' : 'error');
  }, [academyCode, learner.id, learner.name, studentId]);

  const queueSave = useCallback((nextProgress) => {
    // 이 브라우저에는 즉시 쓴다 — 새로고침·닫기로 잃지 않게
    saveGuestProgress(academyCode, nextProgress);
    // 로그인도, 이름도 없으면 여기까지 (이 기기에만 저장)
    if (!studentId && !learner.name) {
      setSaveState('local');
      return;
    }
    dirtyRef.current[nextProgress.stage_id] = nextProgress;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { flushSave(); }, 450);
  }, [academyCode, flushSave, learner.name, studentId]);

  // 탭을 닫거나 다른 화면으로 갈 때 남은 저장을 흘리지 않는다
  useEffect(() => {
    const onLeave = () => { if (Object.keys(dirtyRef.current).length) flushSave(); };
    window.addEventListener('pagehide', onLeave);
    document.addEventListener('visibilitychange', onLeave);
    return () => {
      window.removeEventListener('pagehide', onLeave);
      document.removeEventListener('visibilitychange', onLeave);
    };
  }, [flushSave]);

  /** 단계 진행 갱신 (+ 저장) — 화면 상태와 저장 대기열을 한 번에 다룬다 */
  const patchStage = useCallback((stageId, patch) => {
    const base = mapRef.current[stageId] || emptyStageProgress(stageId);
    const next = normalizeStageProgress({ ...base, ...patch, last_at: new Date().toISOString() }, stageId);
    mapRef.current = { ...mapRef.current, [stageId]: next };
    setMap(mapRef.current);
    queueSave(next);
  }, [queueSave]);

  // 숙제 '게임 다시 도전'에서 바로 게임을 열 때
  useEffect(() => {
    if (!initialPlayStage) return;
    const timer = setTimeout(() => { playStage(initialPlayStage); }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPlayStage]);

  const totals = useMemo(() => courseTotals(map), [map]);
  const activeStage = activeStageId ? getKoreanStage(activeStageId) : null;
  const activeProgress = activeStageId ? (map[activeStageId] || emptyStageProgress(activeStageId)) : null;

  /* ---------------- 소리 ---------------- */
  const speak = useCallback((text) => {
    const value = String(text || '').trim();
    if (!value) return;
    if (!gameAudioSupported()) {
      toast({ title: t('이 브라우저에서는 소리를 낼 수 없습니다.'), description: t('글자와 발음을 보고 따라 읽어 주세요.') });
      return;
    }
    playEnglishAudio(value, { lang: 'ko-KR', rate: '-10%' });
  }, [toast, t]);

  /* ---------------- 카드 학습 ---------------- */
  function openStage(stageId) {
    setActiveStageId(stageId);
    setCardIndex(0);
    setQuiz(null);
    setQuizResult(null);
    setView('cards');
  }

  /** 단원 통과 — 낱개 글자를 하나씩 "알아요" 하지 않고, 이 단원은 이미 안다고 표시한다 */
  function passUnit(stageId) {
    const stage = getKoreanStage(stageId);
    if (!stage) return;
    patchStage(stageId, { known_ids: stage.items.map((i) => i.id), review_ids: [] });
    setCardIndex(0);
    setView('stages');
    toast({ title: t('{title} 단원을 통과했습니다.', { title: stage.title }), description: t('이미 아는 단원은 게임으로 바로 확인하세요.') });
  }

  /** 단계 목록에서 바로 게임 시작 — 카드를 다 보지 않아도 게임으로 확인할 수 있다 */
  function playStage(stageId) {
    const stage = getKoreanStage(stageId);
    if (!stage) return;
    const questions = buildStageQuiz(stage, { count: 10, seed: Date.now() % 100000 });
    if (questions.length < 3) {
      toast({ title: t('이 단원은 게임 문항을 만들 수 없습니다.') });
      return;
    }
    setActiveStageId(stageId);
    wrongRef.current = [];
    setQuiz(questions);
    setQuizIndex(0);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizResult(null);
    quizStartedAt.current = Date.now();
    setCardIndex(0);
    setView('quiz');
  }

  function startQuiz() {
    if (!activeStage) return;
    quizStartedAt.current = Date.now();
    const questions = buildStageQuiz(activeStage, { count: 10, seed: Date.now() % 100000 });
    if (questions.length < 3) {
      toast({ title: t('이 단원은 게임 문항을 만들 수 없습니다.'), description: t('카드가 4장 이상 있어야 게임을 만들 수 있습니다.') });
      return;
    }
    wrongRef.current = [];
    setQuiz(questions);
    setQuizIndex(0);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizResult(null);
    setView('quiz');
  }

  function pickOption(option) {
    if (quizPicked) return;
    const q = quiz?.[quizIndex];
    if (!q) return;
    setQuizPicked(option);
    if (option === q.answer) setQuizCorrect((c) => c + 1);
    else if (q.item_id && !wrongRef.current.includes(q.item_id)) wrongRef.current.push(q.item_id);
  }

  function nextQuestion() {
    if (!quiz) return;
    if (quizIndex + 1 >= quiz.length) {
      finishQuiz();
      return;
    }
    setQuizIndex((i) => i + 1);
    setQuizPicked(null);
  }

  function finishQuiz() {
    if (!activeStage || !quiz) return;
    const finalScore = quizScore(quizCorrect, quiz.length);
    const best = Math.max(activeProgress?.game_best || 0, finalScore);
    const plays = (activeProgress?.game_plays || 0) + 1;
    const minutes = Math.max(1, Math.min(20, Math.ceil((Date.now() - (quizStartedAt.current || Date.now())) / 60000)));
    patchStage(activeStage.id, { game_best: best, game_plays: plays });
    if (onGameDone) onGameDone(activeStage.id, finalScore, minutes, [...wrongRef.current]);
    setQuizResult({ score: finalScore, best, correct: quizCorrect, total: quiz.length });
    setView('result');
  }

  /* ---------------- 화면 ---------------- */
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  const saveBadge = (() => {
    if (saveState === 'saving') return { label: t('저장 중…'), Icon: Loader2, tone: 'text-slate-500', spin: true };
    if (saveState === 'saved') return { label: studentId ? t('학습 이력 저장됨') : t('학원에 이력 저장됨'), Icon: Save, tone: 'text-emerald-600' };
    if (saveState === 'error') return { label: t('저장 실패 — 다시 시도'), Icon: Save, tone: 'text-rose-600' };
    if (saveState === 'local') return { label: t('이 기기에만 저장'), Icon: Save, tone: 'text-amber-600' };
    return { label: t('자동 저장'), Icon: Save, tone: 'text-slate-400' };
  })();

  return (
    <div className={cn('space-y-6', !embedded && 'mx-auto w-full max-w-4xl px-4 py-6 sm:px-6')} data-testid="korean-course">
      {/* 머리 — 학원 이름 · 전체 진행률 · 저장 상태 */}
      <header className="overflow-hidden rounded-3xl p-5 text-white shadow-sm sm:p-6" style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent}CC 60%, #1F2937 100%)` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.2em] text-white/70">KOREAN STARTER · 6 STEPS</p>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl">{t('{name} 왕초보 한국어', { name: academyName })}</h1>
            <p className="mt-1 text-xs text-white/80">
              {t('웹진 교재로 단원을 읽고, 이미 아는 단원은 단원 통과로 넘기세요. 외운 단원은 바로 게임으로 확인합니다.')}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {studentName ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
                <UserRound className="h-3.5 w-3.5" /> {studentName}
              </span>
            ) : null}
            <div className="text-right">
              <p className="text-[11px] text-white/70">{t('내 진행률')}</p>
              <p className="text-2xl font-bold leading-none" data-testid="korean-total-percent">{totals.percent}%</p>
              <p className="mt-0.5 text-[11px] text-white/70">{t('{a} / {b} 카드', { a: totals.known, b: totals.total })}</p>
            </div>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${totals.percent}%` }} data-testid="korean-total-bar" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className={cn('inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-white/85')} data-testid="korean-save-state">
            <saveBadge.Icon className={cn('h-3 w-3', saveBadge.spin && 'animate-spin')} /> {saveBadge.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-white/85">
            <Check className="h-3 w-3" /> {t('6단계 중 {n}단계 통과', { n: totals.passedStages })}
          </span>
          {!studentId && learner.name ? (
            <button
              type="button"
              onClick={() => { setNameDraft(learner.name); setNameOpen(true); }}
              data-testid="korean-learner-name"
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-semibold text-white underline-offset-2 hover:bg-white/25"
            >
              <UserRound className="h-3 w-3" /> {t('{name} · 이름 변경', { name: learner.name })}
            </button>
          ) : null}
          {!studentId && !learner.name ? (
            <button
              type="button"
              onClick={() => { setNameDraft(''); setNameOpen(true); }}
              data-testid="korean-name-open"
              className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 font-semibold text-white hover:bg-white/30"
            >
              <UserRound className="h-3 w-3" /> {t('이름을 넣으면 학원에 이력이 저장돼요')}
            </button>
          ) : null}
        </div>
      </header>

      {nameOpen && !studentId ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="korean-name-form">
          <p className="text-sm font-bold text-slate-900">{t('이름을 알려 주세요')}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {t('로그인 없이도 선생님이 학생별 진행을 볼 수 있게 이름만 저장합니다. (비밀번호 없음)')}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder={t('예) Lina')}
              maxLength={20}
              data-testid="korean-name-input"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
            />
            <button
              type="button"
              onClick={() => {
                const next = saveLearner({ id: learner.id, name: nameDraft });
                setLearner(next);
                setNameOpen(false);
                if (next.name) {
                  // 지금까지 이 기기에 쌓인 진행을 학원에 올린다
                  Object.assign(dirtyRef.current, mapRef.current);
                  flushSave();
                }
              }}
              data-testid="korean-name-save"
              className="rounded-lg px-4 py-2 text-sm font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              {t('저장')}
            </button>
            <button type="button" onClick={() => setNameOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600">
              {t('닫기')}
            </button>
          </div>
        </div>
      ) : null}

      {view === 'stages' ? (
        <StageList totals={totals} map={map} accent={accent} soft={soft} onOpen={openStage} onPassUnit={passUnit} onPlay={playStage} />
      ) : null}

      {view === 'cards' && activeStage ? (
        <CardDeck
          stage={activeStage}
          progress={activeProgress}
          index={cardIndex}
          accent={accent}
          soft={soft}
          onSpeak={speak}
          onPassUnit={passUnit}
          onBack={() => { flushSave(); setView('stages'); }}
          onPrev={() => setCardIndex((i) => Math.max(0, i - 1))}
          onNext={() => setCardIndex((i) => Math.min(activeStage.items.length - 1, i + 1))}
        />
      ) : null}

      {view === 'summary' && activeStage ? (
        <StageSummary
          stage={activeStage}
          progress={activeProgress}
          accent={accent}
          soft={soft}
          onQuiz={startQuiz}
          onReview={() => { setCardIndex(0); setView('cards'); }}
          onBack={() => { flushSave(); setView('stages'); }}
        />
      ) : null}

      {view === 'quiz' && activeStage && quiz ? (
        <QuizView
          question={quiz[quizIndex]}
          index={quizIndex}
          total={quiz.length}
          picked={quizPicked}
          correct={quizCorrect}
          accent={accent}
          soft={soft}
          onSpeak={speak}
          onPick={pickOption}
          onNext={nextQuestion}
          onBack={() => { setView('stages'); }}
        />
      ) : null}

      {view === 'result' && activeStage && quizResult ? (
        <ResultView
          stage={activeStage}
          progress={activeProgress}
          result={quizResult}
          accent={accent}
          onQuiz={startQuiz}
          onStages={() => { flushSave(); setView('stages'); }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 단계 목록                                                          */
/* ------------------------------------------------------------------ */

function StageList({ totals, map, accent, soft, onOpen, onPassUnit, onPlay }) {
  const { t, lang } = useKLang();
  return (
    <section className="space-y-3" data-testid="korean-stage-grid">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('왕초보 6단계')}</h2>
          <p className="text-xs text-slate-500">{t('1단계부터 순서대로 — 이미 아는 단원은 단원 통과로 한 번에 넘기세요.')}</p>
        </div>
        <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
          {t('{a} / {b} 카드 외움', { a: totals.known, b: totals.total })}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {KOREAN_STAGES.map((stage) => {
          const p = map[stage.id];
          const known = knownCount(p);
          const percent = masteryPercent(p, stage);
          const done = known >= stage.items.length;
          return (
            <div
              key={stage.id}
              data-testid={`korean-stage-card-${stage.id}`}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <button type="button" onClick={() => onOpen(stage.id)} className="flex flex-1 flex-col text-left">
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {stage.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: accent }}>
                      STEP {stage.no}
                      {done ? <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700" data-testid={`korean-stage-done-${stage.id}`}>{t('통과')}</span> : null}
                      {p.game_plays > 0 ? <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700"><Trophy className="h-2.5 w-2.5" />{t('{n}점', { n: p.game_best })}</span> : null}
                    </p>
                    <h3 className="mt-0.5 truncate text-base font-bold text-slate-900">{lang === 'ko' ? stage.title : (stage.title_en || stage.title)}</h3>
                    <p className="truncate text-[11px] text-slate-500">{stage.subtitle}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full transition-all" style={{ width: `${percent}%`, backgroundColor: accent }} />
                  </div>
                  <span className="w-16 shrink-0 text-right text-[11px] font-semibold text-slate-500" data-testid={`korean-stage-count-${stage.id}`}>
                    {known}/{stage.items.length}
                  </span>
                </div>
              </button>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onPassUnit(stage.id)}
                  data-testid={`korean-stage-pass-${stage.id}`}
                  disabled={done}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 text-[10.5px] font-bold text-emerald-700 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" /> {done ? t('단원 통과 완료') : t('이미 알아요 · 단원 통과')}
                </button>
                <button
                  type="button"
                  onClick={() => onPlay(stage.id)}
                  data-testid={`korean-stage-play-${stage.id}`}
                  className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[10.5px] font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  <Play className="h-3.5 w-3.5" /> {t('게임하기')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-4 text-xs leading-relaxed text-slate-500">
        <b className="text-slate-700">{t('수업에서 이렇게 씁니다.')}</b> {t('학생은 이 6단계와 웹진 교재만 따라 하면 되고, 선생님은 통합관리 화면에서 많이 틀린 단계만 확인해 3분만 짚어 주면 됩니다. 단계를 끝내면 그 카드로 바로 게임(10문항)이 열리고 점수·횟수가 이력·랭킹에 합산됩니다.')}
      </div>
    </section>
  );
}

function CardDeck({ stage, progress, index, accent, soft, onSpeak, onPassUnit, onBack, onPrev, onNext }) {
  const { t, lang } = useKLang();
  const card = stage.items[index];
  const total = stage.items.length;
  const known = new Set(progress.known_ids);
  const review = new Set(progress.review_ids);
  const state = known.has(card.id) ? 'known' : review.has(card.id) ? 'review' : 'new';

  return (
    <section className="space-y-4" data-testid="korean-deck">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('단계 목록')}
        </button>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <span>STEP {stage.no} · {lang === 'ko' ? stage.title : (stage.title_en || stage.title)}</span>
          <span className="rounded-full px-2 py-0.5 text-[11px]" style={{ backgroundColor: soft, color: accent }} data-testid="korean-deck-counter">
            {index + 1} / {total}
          </span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" data-testid="korean-card">
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
            {state === 'known' ? t('통과한 카드') : state === 'review' ? t('더 외우는 중') : t('새 카드')}
          </span>
          <button
            type="button"
            onClick={() => onSpeak(koreanSpeechText(card))}
            data-testid="korean-listen-btn"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            <Volume2 className="h-3.5 w-3.5" /> {t('듣기')}
          </button>
        </div>

        <div className="py-8 text-center">
          <p className="text-5xl font-bold leading-tight text-slate-900 sm:text-6xl" data-testid="korean-card-ko">{card.ko}</p>
          <p className="mt-3 text-sm font-semibold" style={{ color: accent }} data-testid="korean-card-rom">{card.rom}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600" data-testid="korean-card-en">{card.en}</p>
          {card.note ? <p className="mt-2 text-xs text-slate-400">{card.note}</p> : null}
          {card.tense ? (
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
              <Flame className="h-3 w-3" /> {t('{tense} · 기본형 {base}', { tense: card.tense, base: card.base })}
            </span>
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => { onPassUnit(stage.id); onBack(); }}
            data-testid="korean-unit-pass-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Check className="h-4 w-4" /> {t('이 단원은 이미 알아요 (단원 통과)')}
          </button>
          <button
            type="button"
            onClick={onBack}
            data-testid="korean-review-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" /> {t('더 외우기 (웹진·카드 다시)')}
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          {t('낱개 글자를 하나씩 ‘알아요’ 하지 않습니다. 이 단원 전체가 이미 아는 수준이면 단원 통과로 한 번에 넘기고, 아직이면 웹진 교재를 읽고 게임으로 확인하세요.')}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onPrev} disabled={index === 0} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('이전 카드')}
        </button>
        <div className="flex flex-wrap justify-center gap-1">
          {stage.items.map((item, i) => (
            <span
              key={item.id}
              className={cn(
                'h-1.5 w-4 rounded-full',
                i === index ? 'bg-slate-800' : known.has(item.id) ? 'bg-emerald-400' : review.has(item.id) ? 'bg-amber-400' : 'bg-slate-200'
              )}
            />
          ))}
        </div>
        <button type="button" onClick={onNext} disabled={index + 1 >= total} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40">
          {t('다음 카드')} <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 단계 정리                                                          */
/* ------------------------------------------------------------------ */

function StageSummary({ stage, progress, accent, soft, onQuiz, onReview, onBack }) {
  const { t, lang } = useKLang();
  const known = knownCount(progress);
  const percent = masteryPercent(progress, stage);
  const review = progress.review_ids.length;
  return (
    <section className="space-y-4" data-testid="korean-summary">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <p className="text-[11px] font-bold tracking-[0.2em]" style={{ color: accent }}>STEP {stage.no} · {stage.title_en}</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{t('이 단원 카드를 다 봤어요!')}</h2>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl p-3" style={{ backgroundColor: soft }}>
            <p className="text-[11px] font-semibold text-slate-500">{t('통과')}</p>
            <p className="text-xl font-bold" style={{ color: accent }} data-testid="korean-summary-known">{known}</p>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3">
            <p className="text-[11px] font-semibold text-slate-500">{t('더 외우기')}</p>
            <p className="text-xl font-bold text-amber-600" data-testid="korean-summary-review">{review}</p>
          </div>
          <div className="rounded-2xl bg-slate-100 p-3">
            <p className="text-[11px] font-semibold text-slate-500">{t('외운 비율')}</p>
            <p className="text-xl font-bold text-slate-700">{percent}%</p>
          </div>
        </div>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onQuiz}
            data-testid="korean-quiz-start"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            <Gamepad2 className="h-4 w-4" /> {t('이 단원으로 게임하기 (10문항)')}
          </button>
          <button
            type="button"
            onClick={onReview}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" /> {t('카드 한 번 더 보기')}
          </button>
        </div>
        <button type="button" onClick={onBack} className="mt-3 text-xs font-semibold text-slate-500 underline-offset-2 hover:underline">
          {t('단계 목록으로')}
        </button>
      </div>
      {review > 0 ? (
        <p className="rounded-2xl bg-amber-50/70 p-3 text-center text-xs text-amber-800">
          {t('‘더 외우기’ 카드 {n}장은 게임에서 틀리면 바로 오답으로 다시 나옵니다.', { n: review })}
        </p>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 게임(퀴즈)                                                         */
/* ------------------------------------------------------------------ */

function QuizView({ question, index, total, picked, correct, accent, soft, onSpeak, onPick, onNext, onBack }) {
  const { t } = useKLang();
  const isRight = picked === question.answer;

  // 듣기 문제는 글자를 화면에 쓰지 않는다(보이면 듣기 문제가 아니게 된다) — 대신 소리를 바로 들려준다.
  const isListen = question.kind === 'listen';
  useEffect(() => {
    if (isListen) onSpeak(question.speakText);
  }, [question.id]);
  return (
    <section className="space-y-4" data-testid="korean-quiz">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('그만두기')}
        </button>
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
          <span className="rounded-full px-2 py-0.5 text-[11px]" style={{ backgroundColor: soft, color: accent }} data-testid="korean-quiz-counter">{index + 1} / {total}</span>
          <span className="inline-flex items-center gap-1 text-emerald-600"><Check className="h-3.5 w-3.5" />{correct}</span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-bold tracking-[0.18em]" style={{ color: accent }}>
          {question.kind === 'korean' ? 'ENGLISH → KOREAN' : question.kind === 'listen' ? 'LISTENING' : 'KOREAN → ENGLISH'}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p
            className={cn('font-bold leading-tight text-slate-900', question.kind === 'korean' ? 'text-2xl' : 'text-4xl')}
            data-testid="korean-quiz-prompt"
          >
            {isListen ? t('🔊 소리를 듣고 뜻을 고르세요') : question.prompt}
          </p>
          {question.kind !== 'korean' ? (
            <button
              type="button"
              onClick={() => onSpeak(question.speakText)}
              data-testid="korean-quiz-listen"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              <Volume2 className="h-3.5 w-3.5" /> {t('듣기')}
            </button>
          ) : null}
        </div>
        {question.kind === 'korean' ? (
          <p className="mt-2 text-xs text-slate-500">{t('영어 뜻에 맞는 한국어를 고르세요.')}</p>
        ) : null}

        <div className="mt-5 grid gap-2">
          {question.options.map((option) => {
            const chosen = picked === option;
            const showRight = !!picked && option === question.answer;
            const showWrong = chosen && !showRight;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onPick(option)}
                data-testid="korean-quiz-option"
                data-answer={option === question.answer ? 'true' : 'false'}
                className={cn(
                  'rounded-xl border px-4 py-3 text-left text-sm font-semibold transition',
                  showRight ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : showWrong ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                )}
              >
                {option}
              </button>
            );
          })}
        </div>

        {picked ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className={cn('text-sm font-bold', isRight ? 'text-emerald-600' : 'text-rose-600')} data-testid="korean-quiz-feedback">
              {isRight ? t('정답!') : t('정답은 {ans}', { ans: question.answer })}
            </p>
            <button
              type="button"
              onClick={onNext}
              data-testid="korean-quiz-next"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              {index + 1 >= total ? t('결과 보기') : t('다음 문제')} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 결과                                                               */
/* ------------------------------------------------------------------ */

function ResultView({ stage, progress, result, accent, onQuiz, onStages }) {
  const { t, lang } = useKLang();
  return (
    <section className="space-y-4" data-testid="korean-result">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <p className="text-[11px] font-bold tracking-[0.2em]" style={{ color: accent }}>STEP {stage.no} · {lang === 'ko' ? stage.title : (stage.title_en || stage.title)}</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{t('게임 결과')}</h2>
        <p className="mt-4 text-5xl font-bold" style={{ color: accent }} data-testid="korean-result-score">{result.score}<span className="text-lg">{t('점')}</span></p>
        <p className="mt-1 text-xs text-slate-500">{t('맞힌 문항 {a} / {b} · 최고 {best}점 · {plays}회 도전', { a: result.correct, b: result.total, best: result.best, plays: progress.game_plays })}</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onQuiz} data-testid="korean-result-retry" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
            <Play className="h-4 w-4" /> {t('한 번 더')}
          </button>
          <button type="button" onClick={onStages} data-testid="korean-result-stages" className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold text-white" style={{ backgroundColor: accent }}>
            <BookOpen className="h-4 w-4" /> {t('다음 단계 고르기')}
          </button>
        </div>
        <p className="mt-4 inline-flex items-center gap-1 text-[11px] text-slate-400">
          <Sparkles className="h-3 w-3" /> {t('점수와 도전 횟수는 저장되어 학생 마이페이지 · 원장 대시보드에 남습니다.')}
        </p>
      </div>
    </section>
  );
}
