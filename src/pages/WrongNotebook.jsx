import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Trash2, RotateCcw, ArrowLeft, BookOpen, Play, CalendarClock } from 'lucide-react';
import GameStageShell, {
  GameOptionButton, GameQuestionCard, GameFeedbackBanner, GameStageButton,
} from '@/components/games/GameStageShell';
import WrongAnswerNotebook from '@/components/games/WrongAnswerNotebook';
import UsageGuideButton from '@/components/help/UsageGuide';
import { useKLang } from '@/lib/koreanI18n.jsx';
import {
  loadWrongNotebook, removeWrongAnswer, clearWrongNotebook, gameTypeLabel,
  WRONG_NOTEBOOK_EVENT,
} from '@/lib/wrongAnswerNotebook';
import {
  syncReviewCards, dueItems, dueCount, nextDueAt, gradeReview, previewReview,
  formatReviewWhen, formatInterval, fsrsText, gradeLabel,
  forgetReviewCard, REVIEW_GRADES,
} from '@/lib/fsrsReview';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function optionsFor(item) {
  const correct = item.correct;
  const pool = (item.choices || []).filter((c) => c && c !== correct);
  const myWrong = item.userAnswer && item.userAnswer !== correct && !/무응답|시간|timeout/i.test(item.userAnswer)
    ? item.userAnswer : '';
  const uniq = Array.from(new Set([...pool, myWrong].filter(Boolean))).slice(0, 3);
  if (uniq.length === 0) return [];
  return shuffle([correct, ...uniq]);
}

/** 오답 항목 key → 목록에 보여 줄 복습 예정 라벨("3일 뒤") */
function dueLabelsFor(items, cards, now, lang) {
  const out = {};
  for (const it of items) {
    const row = cards[it.key];
    if (!row || !row.due) continue;
    const at = Date.parse(row.due) || 0;
    out[it.key] = at <= now ? fsrsText(lang).today : formatInterval(at, now, lang);
  }
  return out;
}

/**
 * WrongNotebook — 누적 오답노트 (#/wrong-notebook)
 *
 * 게임에서 틀린 문제가 자동으로 모인다. 게임별로 골라 보고,
 * [틀린 문제만 다시 풀기]로 한 문제씩 다시 풀면 맞힌 문제는 오답노트에서 졸업한다.
 *
 * 2026-12-17 성헌님 승인 — 오답노트에 FSRS(망각곡선) 자동 복습을 붙였다.
 *  · 문제마다 '언제 다시 보여 줄지'를 ts-fsrs 가 계산해 저장한다(1일 뒤 · 3일 뒤 …).
 *  · 상단 [📅 오늘 복습할 문제 N개 → 지금 복습 시작] 으로 그날 볼 문제만 모아 푼다.
 *  · 평가(다시/어려움/좋음/쉬움 또는 정답·오답 자동 평가)하면 다음 복습일이 다시 잡힌다.
 *  · 3번 이상 맞혀 간격이 14일 넘게 벌어지면 '오답노트 졸업'으로 목록에서 빠진다.
 */
export default function WrongNotebook() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang } = useKLang();
  const T = fsrsText(lang);
  const ko = String(lang || 'ko').toLowerCase().startsWith('ko');
  const [items, setItems] = useState(() => loadWrongNotebook());
  const [cards, setCards] = useState(() => syncReviewCards(loadWrongNotebook()));
  const [now, setNow] = useState(() => Date.now());
  const [filter, setFilter] = useState(searchParams.get('game') || 'all');
  const [mode, setMode] = useState('list'); // list | quiz | done
  const [queueKind, setQueueKind] = useState('all'); // all(틀린 문제만 다시 풀기) | due(오늘 복습)
  const [queue, setQueue] = useState([]);
  const [qi, setQi] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(null); // 'correct' | 'wrong'
  const [revealed, setRevealed] = useState(false);
  const [schedule, setSchedule] = useState(null); // { grade, dueAt, graduated }
  const [sessionStats, setSessionStats] = useState({
    correct: 0, wrong: 0, total: 0, wrongItems: [], graded: [],
  });
  const selectedRef = useRef(null);

  useEffect(() => {
    const reload = () => {
      const next = loadWrongNotebook();
      setItems(next);
      setCards(syncReviewCards(next));
    };
    window.addEventListener(WRONG_NOTEBOOK_EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(WRONG_NOTEBOOK_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  // 복습 예정 시각이 지나면 배지가 따라오도록 1분마다 현재 시각을 갱신한다.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(t);
  }, []);

  const gameTypes = useMemo(() => Array.from(new Set(items.map((it) => it.gameType).filter(Boolean))), [items]);
  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((it) => it.gameType === filter)),
    [items, filter],
  );

  const due = useMemo(() => dueCount(items, now, cards), [items, cards, now]);
  const dueList = useMemo(() => dueItems(items, now, cards), [items, cards, now]);
  const nextAt = useMemo(() => nextDueAt(items, now, cards), [items, cards, now]);
  const dueLabels = useMemo(() => dueLabelsFor(items, cards, now, lang), [items, cards, now, lang]);

  const current = queue[qi] || null;
  const currentOptions = useMemo(() => (current ? optionsFor(current) : []), [current]);
  const isMcq = currentOptions.length >= 2;
  // 정답을 보여 준 뒤 고를 수 있는 4버튼 — 다음 복습일을 미리 보여 준다.
  const gradePreview = useMemo(
    () => (current && !isMcq && revealed ? previewReview(current.key, now) : null),
    [current, isMcq, revealed, now],
  );

  function startQuiz(resumeItems, kind = 'all') {
    const source = Array.isArray(resumeItems) ? resumeItems : filtered;
    if (source.length === 0) return;
    setQueueKind(kind);
    setQueue(shuffle(source));
    setQi(0);
    setSelected(null);
    setAnswered(null);
    setRevealed(false);
    setSchedule(null);
    selectedRef.current = null;
    setSessionStats({ correct: 0, wrong: 0, total: 0, wrongItems: [], graded: [] });
    setMode('quiz');
  }

  /** 📅 오늘 복습할 문제만 모아 시작 (FSRS) */
  function startDueReview() {
    if (dueList.length === 0) return;
    startQuiz(dueList, 'due');
  }

  // ?start=1 로 들어오면 바로 복습 시작
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (searchParams.get('start') !== '1' || items.length === 0) return;
    autoStartedRef.current = true;
    startQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  function advance(nextStats) {
    const stats = nextStats || sessionStats;
    if (qi + 1 >= queue.length) {
      setSessionStats(stats);
      setMode('done');
    } else {
      setQi((n) => n + 1);
      setSelected(null);
      setAnswered(null);
      setRevealed(false);
      setSchedule(null);
      selectedRef.current = null;
      setSessionStats(stats);
    }
  }

  /** FSRS 평가 — 다음 복습일을 다시 잡는다(3번 이상 · 14일 이상이면 졸업) */
  function applyGrade(item, grade) {
    const res = gradeReview(item.key, grade, Date.now());
    setSchedule({ grade, dueAt: res.dueAt || 0, graduated: !!res.graduated });
    if (res.graduated) {
      removeWrongAnswer(item.key);
      forgetReviewCard(item.key);
    }
    setCards(syncReviewCards(loadWrongNotebook()));
    return res;
  }

  function pushStats({ ok, graded }) {
    setSessionStats((prev) => {
      const next = {
        ...prev,
        correct: prev.correct + (ok ? 1 : 0),
        wrong: prev.wrong + (ok ? 0 : 1),
        total: prev.total + 1,
        wrongItems: ok ? prev.wrongItems : [...prev.wrongItems, current],
        graded: [...prev.graded, graded],
      };
      return next;
    });
  }

  function chooseOption(opt) {
    if (answered || !current) return;
    selectedRef.current = opt;
    setSelected(opt);
    const ok = opt === current.correct;
    setAnswered(ok ? 'correct' : 'wrong');
    // 정답·오답 자동 평가 — 맞히면 '좋음', 틀리면 '다시'
    const grade = ok ? 'good' : 'again';
    const res = applyGrade(current, grade);
    pushStats({ ok, graded: { key: current.key, grade, dueAt: res.dueAt || 0, graduated: !!res.graduated } });
  }

  function gradeFlashcard(grade) {
    if (!current) return;
    const ok = grade === 'good' || grade === 'easy';
    const res = applyGrade(current, grade);
    setAnswered(ok ? 'correct' : 'wrong');
    pushStats({ ok, graded: { key: current.key, grade, dueAt: res.dueAt || 0, graduated: !!res.graduated } });
  }

  function handleClear() {
    if (!window.confirm('누적 오답노트를 모두 비울까요? (되돌릴 수 없어요)')) return;
    clearWrongNotebook();
    setItems([]);
    setCards(syncReviewCards([]));
    setFilter('all');
    setMode('list');
  }

  /* ── 목록 ── */
  if (mode === 'list') {
    return (
      <GameStageShell
        title="오답노트"
        emoji="📝"
        subtitle={`누적 오답 ${items.length}개 · 오늘 복습 ${due}개 · 틀린 문제만 모아 다시 풀어요`}
        backTo="/student/games"
        backLabel="게임 목록"
        current={Math.max(1, items.length)}
        total={Math.max(1, items.length)}
        headerExtra={<UsageGuideButton guideId="student-wrong-notebook" testId="wrong-usage-guide" />}
        testId="wrong-notebook-page"
      >
        {items.length === 0 ? (
          <div className="gcomp-perfect">
            <div className="big">🌟</div>
            <div className="t">아직 기록된 오답이 없어요</div>
            <div className="s">게임에서 틀리면 이곳에 자동으로 모여요.</div>
            <div style={{ marginTop: 18 }}>
              <Link to="/student/games" className="gbtn is-primary" style={{ textDecoration: 'none' }}>
                게임 하러 가기
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* 📅 FSRS 망각곡선 — 오늘 복습할 문제 */}
            <div className="fsrs-panel" data-testid="fsrs-due-badge">
              <div className="fsrs-panel-text">
                <div className="fsrs-panel-title">
                  <span aria-hidden="true">📅</span> {T.dueBadge}{' '}
                  <b data-testid="fsrs-due-count">{due}</b>{ko ? T.dueUnit : ''}
                </div>
                <div className="fsrs-panel-sub" data-testid="fsrs-next-label">
                  {due > 0
                    ? T.dueHint
                    : (nextAt
                      ? `${T.nextUp}: ${formatReviewWhen(nextAt, now, lang)}`
                      : T.noDue)}
                </div>
              </div>
              <button
                type="button"
                className="gbtn is-primary"
                data-testid="fsrs-start-review"
                disabled={due === 0}
                onClick={startDueReview}
              >
                <CalendarClock size={16} /> {T.start}{due > 0 ? ` (${due})` : ''}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
              <button
                type="button"
                className={`gq-chip ${filter === 'all' ? '' : 'is-plain'}`}
                style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                onClick={() => setFilter('all')}
              >
                전체 {items.length}
              </button>
              {gameTypes.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`gq-chip ${filter === g ? '' : 'is-plain'}`}
                  style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                  onClick={() => setFilter(g)}
                >
                  {gameTypeLabel(g)} {items.filter((it) => it.gameType === g).length}
                </button>
              ))}
            </div>

            <div className="gcomp-tools" style={{ marginTop: 0, marginBottom: 16 }}>
              <GameStageButton
                variant="primary"
                size="lg"
                onClick={() => startQuiz()}
                disabled={filtered.length === 0}
                data-testid="start-wrong-review"
              >
                <Play size={18} /> 틀린 문제만 다시 풀기 ({filtered.length})
              </GameStageButton>
              <GameStageButton variant="danger" onClick={handleClear} data-testid="clear-wrong-notebook">
                <Trash2 size={16} /> 오답노트 비우기
              </GameStageButton>
            </div>

            <WrongAnswerNotebook items={filtered} showGameType dueLabels={dueLabels} />
          </>
        )}
      </GameStageShell>
    );
  }

  /* ── 복습 퀴즈 ── */
  if (mode === 'quiz' && current) {
    const stateOf = (label) => {
      if (!answered) return 'idle';
      if (label === current.correct) return 'correct';
      if (label === selected) return 'wrong';
      return 'dim';
    };
    const totalQ = queue.length;
    const dueFlag = queueKind === 'due'; // FSRS '오늘 복습'으로 시작한 판
    return (
      <GameStageShell
        title={`오답 복습 · ${gameTypeLabel(current.gameType)}`}
        emoji="📝"
        subtitle={dueFlag ? T.dueBadge : '틀린 문제만 다시 풀기'}
        backTo="/wrong-notebook"
        backLabel="오답노트"
        current={qi + 1}
        total={totalQ}
        score={sessionStats.correct * 100}
        headerExtra={(
          <span className="gsh-pill" data-testid="game-stats">
            <span style={{ color: 'var(--g-success)' }}>✓</span> {sessionStats.correct}
            <span style={{ margin: '0 4px', opacity: 0.35 }}>·</span>
            <span style={{ color: 'var(--g-danger)' }}>✕</span> {sessionStats.wrong}
          </span>
        )}
        testId="wrong-review-quiz"
      >
        <GameQuestionCard
          chip={`Q${qi + 1} · ${gameTypeLabel(current.gameType)}`}
          chips={[{ label: isMcq ? '알맞은 답을 고르세요' : '떠올린 뒤 정답을 확인하세요', plain: true }]}
        >
          <p className="gq-prompt" data-testid="wrong-review-prompt">{current.prompt}</p>
        </GameQuestionCard>

        {isMcq ? (
          <div className="gopt-grid" data-testid="wrong-review-options">
            {currentOptions.map((opt, i) => (
              <GameOptionButton
                key={opt + i}
                label={opt}
                index={i}
                state={stateOf(opt)}
                showTag={answered && opt === current.correct ? '정답' : answered && opt === selected ? '내가 고른 답' : undefined}
                onClick={() => chooseOption(opt)}
                disabled={!!answered}
                testId={`wrong-review-option-${i}`}
              />
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            {!revealed ? (
              <GameStageButton variant="primary" size="lg" onClick={() => setRevealed(true)} data-testid="wrong-review-reveal">
                정답 보기
              </GameStageButton>
            ) : (
              <>
                <GameFeedbackBanner
                  type="info"
                  title={`정답: ${current.correct}`}
                  desc={current.explanation || undefined}
                />
                {!answered && (
                  <>
                    <p style={{ margin: '14px 0 8px', fontSize: 13, fontWeight: 800, color: 'var(--g-sub)' }} data-testid="fsrs-grade-hint">
                      {T.gradeHint}
                    </p>
                    <div className="fsrs-grade-grid" data-testid="fsrs-grade-buttons">
                      {REVIEW_GRADES.map((g) => (
                        <button
                          key={g}
                          type="button"
                          className={`fsrs-grade is-${g}`}
                          onClick={() => gradeFlashcard(g)}
                          data-testid={`fsrs-grade-${g}`}
                        >
                          <span className="g">{gradeLabel(g, lang)}</span>
                          <span className="i">{gradePreview ? formatInterval(gradePreview[g].dueAt, now, lang) : ''}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {answered && (
          <div style={{ marginTop: 16 }}>
            <GameFeedbackBanner
              type={answered === 'correct' ? 'success' : 'danger'}
              title={
                schedule?.graduated
                  ? `🎓 ${T.graduated}`
                  : (answered === 'correct'
                    ? (isMcq ? T.autoGood : T.nextReview)
                    : (isMcq ? T.autoAgain : T.nextReview))
              }
              desc={[
                `정답: ${current.correct}`,
                current.explanation || '',
              ].filter(Boolean).join(' · ')}
            />
            {schedule?.dueAt && !schedule.graduated ? (
              <p className="fsrs-next-line" data-testid="fsrs-next-review">
                📅 {T.nextReview} <b>{formatReviewWhen(schedule.dueAt, Date.now(), lang)}</b>
              </p>
            ) : null}
            <div style={{ marginTop: 12 }}>
              <GameStageButton variant="primary" size="lg" block onClick={() => advance()} data-testid="wrong-review-next">
                {qi + 1 >= queue.length ? '결과 보기' : '다음 문제'}
              </GameStageButton>
            </div>
          </div>
        )}
      </GameStageShell>
    );
  }

  /* ── 복습 결과 ── */
  const again = sessionStats.wrongItems || [];
  const total = sessionStats.total || 1;
  const accuracy = Math.round((sessionStats.correct / total) * 100);
  const nowMs = Date.now();
  const upcoming = (sessionStats.graded || [])
    .filter((g) => g && g.dueAt > nowMs && !g.graduated)
    .sort((a, b) => a.dueAt - b.dueAt);
  const earliest = upcoming[0] || null;
  const graduatedCount = (sessionStats.graded || []).filter((g) => g && g.graduated).length;
  return (
    <GameStageShell
      title="오답 복습 완료"
      emoji="🏆"
      subtitle="오늘의 복습 결과"
      backTo="/wrong-notebook"
      backLabel="오답노트"
      current={1}
      total={1}
      testId="wrong-review-done"
    >
      <div className="gcomp-tiles" style={{ marginTop: 0 }}>
        <div className="gcomp-tile"><div className="v ok">{sessionStats.correct}</div><div className="k">맞힌 문제</div></div>
        <div className="gcomp-tile"><div className="v bad">{sessionStats.wrong}</div><div className="k">다시 외울 문제</div></div>
        <div className="gcomp-tile"><div className="v acc">{accuracy}%</div><div className="k">정답률</div></div>
        <div className="gcomp-tile"><div className="v">{total}</div><div className="k">푼 문제</div></div>
      </div>

      {earliest ? (
        <div className="fsrs-panel" data-testid="fsrs-done-next">
          <div className="fsrs-panel-text">
            <div className="fsrs-panel-title">
              <span aria-hidden="true">📅</span> {T.nextSoon}
            </div>
            <div className="fsrs-panel-sub">
              {formatReviewWhen(earliest.dueAt, nowMs, lang)} · {upcoming.length}{ko ? '문제' : ' cards'}
              {graduatedCount > 0 ? ` · 🎓 ${T.graduated} ${graduatedCount}` : ''}
            </div>
          </div>
        </div>
      ) : null}

      {again.length > 0 && (
        <div className="gcomp-card">
          <h3>📝 아직 남은 오답</h3>
          <p className="hint">틀린 문제만 다시 풀어 볼 수 있어요.</p>
          <WrongAnswerNotebook items={again} showGameType />
        </div>
      )}

      <div className="gcomp-tools">
        {again.length > 0 && (
          <GameStageButton variant="primary" size="lg" onClick={() => startQuiz(again)} data-testid="wrong-review-retry">
            <RotateCcw size={18} /> 틀린 문제만 다시 풀기 ({again.length})
          </GameStageButton>
        )}
        <GameStageButton size="lg" onClick={() => { setItems(loadWrongNotebook()); setCards(syncReviewCards(loadWrongNotebook())); setMode('list'); }}>
          <BookOpen size={18} /> 오답노트로 돌아가기
        </GameStageButton>
        <GameStageButton size="lg" onClick={() => navigate('/student/games')}>
          <ArrowLeft size={18} /> 게임 목록
        </GameStageButton>
      </div>
    </GameStageShell>
  );
}
