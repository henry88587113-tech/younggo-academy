import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, RotateCcw, BookOpen, ArrowRight, Volume2, Mic,
} from 'lucide-react';
import GameStageShell, {
  GameOptionButton, GameQuestionCard, GameFeedbackBanner, GameStageButton,
} from '@/components/games/GameStageShell';
import WrongAnswerNotebook from '@/components/games/WrongAnswerNotebook';
import UsageGuideButton from '@/components/help/UsageGuide';
import QuestionReportButton from '@/components/game/QuestionReportButton';
import PictureCard from '@/components/game/PictureCard';
import { playEnglishAudio, stopEnglishAudio, unlockGameAudio, gameAudioSupported } from '@/lib/gameAudio';
import { gameNumberLabel } from '@/lib/gameMeta';
import { clearRunnerState, readRunnerState, writeRunnerState } from '@/lib/demoSession';
import { fireWinConfetti, fireComboConfetti } from '@/lib/confetti';
import { recordGameBest } from '@/lib/gameBestRecord';
import { trackLiveActivity } from '@/lib/liveActivityTracker';
import { vocabPairsFor } from '@/data/questionBank';
import {
  recordWrongAnswers, pushWrongAnswersRemote, loadWrongNotebook, gameTypeLabel,
} from '@/lib/wrongAnswerNotebook';
import { useStudentPlayOptional } from '@/contexts/StudentPlayContext';
import { useKLang } from '@/lib/koreanI18n.jsx';
import GameTutorialOverlay from '@/components/tutorial/GameTutorialOverlay';
import { TutorialContext } from '@/components/tutorial/TutorialContext';
import { hasGameTutorial, shouldAutoShowTutorial, tutorialUi } from '@/lib/gameTutorials';

const GAME_EMOJI = {
  'KG-001': '🎯',
  'KG-002': '⌨️',
  'KG-003': '🧱',
  'GAME-001': '⌨️',
  'GAME-002': '🔤',
  'GAME-003': '🧩',
  'GAME-004': '🧱',
  'GAME-005': '✍️',
  'GAME-006': '🎯',
  'GAME-007': '🖼️',
  'GAME-008': '🃏',
  'GAME-009': '🎧',
  'GAME-010': '⏱️',
  'GAME-011': '🔍',
  'GAME-012': '📖',
  'GAME-013': '🔁',
  'GAME-014': '🧱',
  'GAME-015': '📈',
  'GAME-016': '📝',
  'GAME-017': '🎙️',
  'GAME-018': '⚡',
};

const GAME_HINT = {
  'KG-001': '알맞은 한국어 답을 고르세요',
  'KG-002': '뜻에 맞는 한국어 단어를 쓰세요',
  'KG-003': '단어 칩을 눌러 바른 문장을 만드세요',
  'GAME-001': '우리말에 맞는 영어 단어를 입력하고 Enter',
  'GAME-002': '철자를 완성하세요 (첫 글자와 글자 수 힌트)',
  'GAME-003': '빈칸에 알맞은 말을 고르세요',
  'GAME-004': '단어 카드를 눌러 올바른 어순으로 배열하세요',
  'GAME-005': '우리말 문장을 영어로 완성하세요',
  'GAME-006': '알맞은 답을 고르세요',
  'GAME-007': '그림을 보고 알맞은 단어를 고르세요',
  'GAME-008': '카드를 2장씩 뒤집어 4쌍을 모두 맞추세요',
  'GAME-009': '음성을 듣고 알맞은 답을 고르세요',
  'GAME-010': '10초 안에 뜻을 고르세요',
  'GAME-011': '뜻이 가장 가까운 단어를 고르세요',
  'GAME-012': '빈칸에 알맞은 단어를 고르세요',
  'GAME-013': '패턴에 단어를 넣어 문장을 완성하세요',
  'GAME-014': '단어 카드를 눌러 문장을 만드세요',
  'GAME-015': '앞 문장보다 한 단계 긴 문장을 써 보세요',
  'GAME-016': '모의고사 · 문법 · 독해 · 어휘',
  'GAME-017': '듣고 그대로 따라 말해 보세요',
  'GAME-018': '7초 안에 뜻을 고르세요',
};

/** 한국어 트랙 게임 이름 — 문제 카드 위 작은 칸에 쓴다(영어 게임은 기존 gameTypeLabel) */
const KOREAN_GAME_TYPE_LABEL = {
  'KG-001': '한국어 4지선다',
  'KG-002': '한국어 단어 타이핑',
  'KG-003': '한국어 문장 어순',
};

/** 보기(객관식) 계열 문제 유형 */
const CHOICE_TYPES = [
  'MULTIPLE_CHOICE', 'VISUAL_CHOICE', 'LISTENING_CHOICE', 'GRAMMAR_FILL',
  'TIMED_CHOICE', 'SPEED_CHOICE', 'SYNONYM_CHOICE', 'CONTEXT_CHOICE', 'MOCK_CHOICE',
];

/** 카드 뒤집기(GAME-008) 바둑판 — 한 판에 4쌍(8장), 제한 시간은 최소 40초 */
const FLIP_PAIR_COUNT = 4;
const FLIP_MIN_SECONDS = 40;

/** 문제마다 제한 시간이 있는 유형 */
const TIMED_TYPES = ['TIMED_CHOICE', 'SPEED_CHOICE', 'CARD_MATCH'];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function questionOptions(q) {
  return [
    { key: 'option_1', text: q.option_1 },
    { key: 'option_2', text: q.option_2 },
    { key: 'option_3', text: q.option_3 },
    { key: 'option_4', text: q.option_4 },
  ].filter((o) => o.text);
}

function levelTone(level) {
  const map = {
    초등: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    중등: 'bg-sky-50 text-sky-700 border-sky-200',
    고등: 'bg-violet-50 text-violet-700 border-violet-200',
    수능: 'bg-rose-50 text-rose-700 border-rose-200',
    '초등 교재용': 'bg-teal-50 text-teal-700 border-teal-200',
    '수능시험 교재용': 'bg-amber-50 text-amber-700 border-amber-200',
  };
  return map[level] || 'bg-slate-50 text-slate-600 border-slate-200';
}

/**
 * GameRunner — 18종 게임 공통 플레이 엔진 (표현 컴포넌트)
 *
 * 2026-12-16 성헌님 승인으로 모든 학습게임을 공통 게임창(GameStageShell)으로 통일했다.
 *  · 테마 A(클린 화이트, 기본)·B(전자칠판)·C(프리미엄 네이비)의 색·글씨 크기가 그대로 적용된다.
 *  · 틀린 문항은 바로 오답노트에 기록되고, 게임이 끝나면 오답노트 요약과
 *    [틀린 문제만 다시 풀기]가 나온다.
 *  · 그림책·교재에서 만든 문제는 그림과 문제를 함께 보여 준다(PC: 왼쪽 그림/오른쪽 문제, 폰: 위 그림/아래 문제).
 *
 * 세션 생성/채점/저장은 부모가 책임진다.
 *  - onAnswer(question, submittedText, responseTimeMs) → { is_correct, correct_answer, explanation? }
 *  - onFinish(summary) 선택
 *  - renderResult(summary, { restart, retryWrong }) 를 주면 결과 화면을 부모가 그린다.
 */
export default function GameRunner({
  gameCode,
  gameName,
  level,
  questions = [],
  onAnswer,
  onFinish,
  renderResult,
  onExit,
  exitLabel = '나가기',
  onRestart,
  compact = false,
  resumeKey = '',
}) {
  const resumedRef = useRef(null);
  if (resumedRef.current === null) {
    const saved = readRunnerState(resumeKey) || {};
    // 이미 한 판을 끝낸 상태(문항 수만큼 결과가 쌓임)는 이어하지 않는다 —
    // 그대로 쓰면 첫 진입부터 5/5·✓5·500 으로 열린다(뮤즈 검수 FAIL).
    const savedResults = Array.isArray(saved.results) ? saved.results : [];
    const questionCount = Array.isArray(questions) ? questions.length : 0;
    // 2026-12-31 뮤즈 FAIL: 5/5까지 답한 뒤 [결과 보기] 전에 새로고침하면 1/5·0점으로 초기화됐다 →
    // 마지막 문항 피드백까지 저장해 두고 같은 상태로 되살린다(결과 보기 한 번이면 결과 화면).
    resumedRef.current = questionCount > 0 && savedResults.length > questionCount ? {} : saved;
  }
  const resumed = resumedRef.current;
  // 게임 문항 — [틀린 문제만 다시 풀기]에서 이 목록만 바꿔 다시 시작한다.
  const [queue, setQueue] = useState(() => (Array.isArray(questions) ? questions : []));
  // 🎮 처음 1번만 자동 실행 (localStorage playon.tutorial.v1.{gameCode}) — [건너뛰기]·완료 시 저장
  useEffect(() => {
    if (!hasGameTutorial(gameCode)) return;
    if (shouldAutoShowTutorial({ gameKey: gameCode })) setTutorialOpen(true);
  }, [gameCode]);
  useEffect(() => {
    setQueue(Array.isArray(questions) ? questions : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);
  const [idx, setIdx] = useState(() => {
    const saved = Number(resumed?.idx) || 0;
    const answered = Array.isArray(resumed?.results) ? resumed.results.length : 0;
    // 이어하기 — 이미 답한 문항 수보다 앞으로는 가지 않는다(5/5 인데 ✓4 같은 표시 방지).
    return Math.max(0, Math.min(Math.max(saved, answered), Math.max(0, questions.length - 1)));
  });
  const [typed, setTyped] = useState('');
  const [built, setBuilt] = useState([]);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(() => {
    if (resumed?.feedback) return resumed.feedback;
    const list = Array.isArray(resumed?.results) ? resumed.results : [];
    const qn = Array.isArray(questions) ? questions.length : 0;
    // 문항 수만큼 이미 답한 저장본(5/5 결과 보기 직전 새로고침)은 마지막 문항 피드백을 그대로 되살린다.
    if (qn > 0 && list.length >= qn) return list[list.length - 1] || null;
    return null;
  });
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState(() => (Array.isArray(resumed?.results) ? resumed.results : []));
  const [finished, setFinished] = useState(false);
  // 👥 관제탑 「실제 사람 실시간 활동」 — 한 판을 끝까지 마치고 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
  useEffect(() => {
    if (finished) { try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ } }
  }, [finished]);
  const [error, setError] = useState(null);
  const [spoken, setSpoken] = useState(false);
  const [audioState, setAudioState] = useState('');
  const [picked, setPicked] = useState([]);
  const [matchedPairs, setMatchedPairs] = useState([]);
  const [cardWrong, setCardWrong] = useState(false);
  const [speak, setSpeak] = useState({ listening: false, transcript: '', similarity: 0, error: '' });
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [retryRound, setRetryRound] = useState(0);
  // 🎉 기기 최고 기록 비교 결과(결과 화면 배지)
  const [bestInfo, setBestInfo] = useState(null);
  // 연속 정답 콤보(5문제마다 작은 폭죽)
  const streakRef = useRef(0);
  const timeoutSentRef = useRef(-1);
  const flipTimerRef = useRef(null);
  const startRef = useRef(Number(resumed?.startedAt) || Date.now());
  const questionStartRef = useRef(Date.now());
  const inputRef = useRef(null);
  const recordedRef = useRef(false);
  const studentPlay = useStudentPlayOptional();
  const { lang: uiLang } = useKLang();
  // 🎮 인터랙티브 튜토리얼 — 이 게임을 처음 하는 사람에게만 1번 자동으로 띄운다.
  const hasTutorial = hasGameTutorial(gameCode);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const secondsLeftRef = useRef(null);
  secondsLeftRef.current = secondsLeft;
  const timerRemainRef = useRef({ key: '', ms: null });
  const tutorialValue = useMemo(
    () => (hasTutorial ? { hasTutorial, openTutorial: () => setTutorialOpen(true), helpLabel: tutorialUi('help', uiLang) } : null),
    [hasTutorial, uiLang],
  );

  const current = queue[idx];
  const total = queue.length;
  const correctCount = results.filter((r) => r.is_correct).length;
  const incorrectCount = results.length - correctCount;
  const accuracy = results.length ? Math.round((correctCount / results.length) * 100) : 0;

  const options = useMemo(() => (current ? shuffle(questionOptions(current)) : []), [current]);

  /**
   * 어순 배열(GAME-004) — 단어 카드는 반드시 섞어서 놓는다.
   * (문제은행에는 정답 순서 그대로 저장돼 있어 화면이 그대로 그리면 왼쪽부터 눌러도 만점이 났다)
   */
  const tokenCards = useMemo(() => {
    const tokens = current?.extra_data?.tokens || [];
    const cards = tokens.map((text, i) => ({ key: `${i}\u0001${text}`, text }));
    if (cards.length < 2) return cards;
    const signature = (list) => list.map((c) => c.text).join('\u0001');
    const answerOrder = signature(cards);
    let shuffled = shuffle(cards);
    for (let attempt = 0; attempt < 16 && signature(shuffled) === answerOrder; attempt += 1) {
      shuffled = shuffle(cards);
    }
    return shuffled;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  const cardByKey = useMemo(() => new Map(tokenCards.map((c) => [c.key, c])), [tokenCards]);

  /* ---------------- 카드 뒤집기 (GAME-008) — 4쌍(8장) 바둑판 ---------------- */
  /**
   * 한 바둑판의 짝(4쌍 = 8장).
   *  · 정답 짝(question_text ↔ answer)은 반드시 들어간다.
   *  · 서버에 저장된 옛 문항이 2쌍뿐이면 같은 코스 어휘에서 중복 없는 짝을 채워
   *    8장 바둑판을 항상 만든다(뮤즈·성헌님 지적: 2×2 네 장짜리는 카드 뒤집기가 아니었다).
   */
  const cardPairs = useMemo(() => {
    const raw = Array.isArray(current?.extra_data?.pairs) ? current.extra_data.pairs : [];
    const pairs = [];
    const usedEn = new Set();
    const usedKo = new Set();
    raw.forEach((p) => {
      const en = String(p?.en || '').trim();
      const ko = String(p?.ko || '').trim();
      if (!en || !ko) return;
      const enKey = en.toLowerCase();
      if (usedEn.has(enKey) || usedKo.has(ko)) return; // 짝이 둘로 보이는 중복 카드는 버린다
      usedEn.add(enKey);
      usedKo.add(ko);
      pairs.push({ en, ko });
    });
    // 정답 짝이 카드에 없으면(정답 필드는 서버가 숨기고 내려준다) 제일 앞에 넣는다.
    const koText = String(current?.question_text || '').trim();
    const answerText = String(current?.answer || '').trim();
    if (koText && !pairs.some((p) => p.ko === koText)) {
      const en = answerText || `answer-${current?.id || '0'}`;
      pairs.unshift({ en, ko: koText });
      usedEn.add(en.toLowerCase());
      usedKo.add(koText);
    }
    // 2쌍짜리 옛 문항 — 같은 코스 어휘로 보충해 8장을 채운다.
    if (pairs.length < FLIP_PAIR_COUNT) {
      vocabPairsFor(level, pairs, FLIP_PAIR_COUNT - pairs.length, current?.id || koText)
        .forEach((p) => { pairs.push(p); });
    }
    // 정답 짝을 맨 앞으로 — 짝이 많아 잘라도 정답 짝은 남긴다. 한 바둑판은 최대 6쌍(12장).
    const targetAt = koText ? pairs.findIndex((p) => p.ko === koText) : -1;
    if (targetAt > 0) pairs.unshift(...pairs.splice(targetAt, 1));
    return pairs.slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, level]);

  /** 정답 짝(= 제출해야 하는 짝)의 위치 — 카드에서는 어느 장인지 따로 표시하지 않는다. */
  const cardTargetGroup = useMemo(() => {
    const koText = String(current?.question_text || '').trim();
    const answerText = String(current?.answer || '').trim().toLowerCase();
    let found = cardPairs.findIndex((p) => koText && p.ko === koText);
    if (found < 0 && answerText) found = cardPairs.findIndex((p) => p.en.toLowerCase() === answerText);
    return found >= 0 ? found : 0;
  }, [cardPairs, current?.question_text, current?.answer]);

  const flipCards = useMemo(() => {
    if (!cardPairs.length) return [];
    const cards = [];
    cardPairs.forEach((pair, group) => {
      cards.push({ key: `en-${group}`, text: pair.en, group, kind: 'en' });
      cards.push({ key: `ko-${group}`, text: pair.ko, group, kind: 'ko' });
    });
    return shuffle(cards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, cardPairs, retryRound]);

  const flipMatchedCount = Math.floor(matchedPairs.length / 2);
  const flipPairTotal = Math.max(1, flipCards.length / 2);

  const handleCardClick = useCallback((card) => {
    if (feedback || submitting || cardWrong) return;
    if (matchedPairs.includes(card.key) || picked.includes(card.key)) return;
    if (picked.length === 0) {
      setPicked([card.key]);
      return;
    }
    if (picked.length >= 2) return; // 두 장을 보여 주는 동안엔 세 번째 클릭을 받지 않는다
    const first = flipCards.find((c) => c.key === picked[0]);
    if (!first) { setPicked([card.key]); return; }
    if (first.group === card.group && first.kind !== card.kind) {
      // 영어 ↔ 우리말 짝 — 초록색으로 고정하고 영어 단어를 읽어 준다.
      const enText = card.kind === 'en' ? card.text : first.text;
      const nextMatched = [...matchedPairs, first.key, card.key];
      setMatchedPairs(nextMatched);
      setPicked([]);
      try {
        playEnglishAudio(enText, { lang: 'en-US' });
      } catch (e) { /* 소리 재생이 막혀도 게임은 계속된다 */ }
      // 바둑판의 모든 짝을 맞추면 그때 정답 처리한다.
      if (nextMatched.length >= flipCards.length) {
        submitAnswer(cardPairs[cardTargetGroup]?.en || '');
      }
    } else {
      setPicked([picked[0], card.key]);
      setCardWrong(true);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = window.setTimeout(() => {
        setPicked([]);
        setCardWrong(false);
        flipTimerRef.current = null;
      }, 700);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback, submitting, cardWrong, matchedPairs, picked, flipCards, cardPairs, cardTargetGroup]);

  /* ---------------- 따라 말하기 (GAME-017) ---------------- */
  const startListening = useCallback(() => {
    const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    if (!Recognition) {
      setSpeak((prev) => ({ ...prev, error: '이 브라우저는 음성 인식을 지원하지 않아요. 직접 따라 말한 뒤 버튼을 눌러 주세요.' }));
      return;
    }
    try {
      const rec = new Recognition();
      rec.lang = current?.extra_data?.speak_lang || 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setSpeak({ listening: true, transcript: '', similarity: 0, error: '' });
      rec.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript || '';
        const target = String(current?.question_text || '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
        const got = text.toLowerCase().replace(/[^a-z0-9 ]/g, '');
        const hit = target.split(' ').filter((word) => word && got.split(' ').includes(word)).length;
        const similarity = target ? Math.round((hit / target.split(' ').filter(Boolean).length) * 100) : 0;
        setSpeak({ listening: false, transcript: text, similarity, error: '' });
      };
      rec.onerror = () => {
        try { window.__bgm?.setMicActive?.(false); } catch (e) { /* noop */ }
        setSpeak({ listening: false, transcript: '', similarity: 0, error: '음성을 듣지 못했어요. 마이크를 확인하고 다시 시도해 주세요.' });
      };
      rec.onend = () => {
        try { window.__bgm?.setMicActive?.(false); } catch (e) { /* noop */ }
        setSpeak((prev) => ({ ...prev, listening: false }));
      };
      rec.start();
      // 🎵 마이크(음성 인식) 활성 중 → 배경음악 0% (완전 음소거)
      try { window.__bgm?.setMicActive?.(true); } catch (e) { /* noop */ }
    } catch (e) {
      setSpeak({ listening: false, transcript: '', similarity: 0, error: '음성 인식을 시작하지 못했어요.' });
    }
  }, [current?.question_text, current?.extra_data?.speak_lang]);

  const resetForQuestion = useCallback(() => {
    setTyped('');
    setBuilt([]);
    setSelected(null);
    setFeedback(null);
    setSpoken(false);
    setPicked([]);
    setMatchedPairs([]);
    setCardWrong(false);
    if (flipTimerRef.current) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    setSpeak({ listening: false, transcript: '', similarity: 0, error: '' });
    questionStartRef.current = Date.now();
  }, []);

  const didMountResetRef = useRef(false);
  useEffect(() => {
    // 첫 마운트에서 이어하기로 되살린 마지막 문항 피드백(5/5 → [결과 보기])은 지우지 않는다.
    if (!didMountResetRef.current) {
      didMountResetRef.current = true;
      if (feedback) return;
    }
    resetForQuestion();
    stopEnglishAudio();
    setAudioState('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  /* ---------------- 제한 시간 ---------------- */
  const timedSeconds = useMemo(() => {
    if (!current || !TIMED_TYPES.includes(current.question_type)) return 0;
    const value = Number(current.extra_data?.seconds || 0);
    // 카드 뒤집기(4쌍=8장)는 옛 문제의 10초로는 다 맞출 수 없다 — 최소 40초를 보장한다.
    if (current.question_type === 'CARD_MATCH') {
      return Math.max(FLIP_MIN_SECONDS, value > 0 ? value : 0);
    }
    return value > 0 ? value : 0;
  }, [current]);

  useEffect(() => {
    if (!timedSeconds || finished) {
      setSecondsLeft(null);
      timerRemainRef.current = { key: '', ms: null };
      return undefined;
    }
    const tkey = `${retryRound}:${idx}:${timedSeconds}`;
    // 🎮 튜토리얼이 열려 있는 동안에는 제한 시간 타이머를 멈춰 둔다 — 남은 시간을 기억해 두고, 닫히면 이어서 센다.
    if (tutorialOpen) {
      if (timerRemainRef.current.key !== tkey) {
        const leftSec = secondsLeftRef.current == null ? timedSeconds : secondsLeftRef.current;
        timerRemainRef.current = { key: tkey, ms: Math.max(0, leftSec) * 1000 };
      }
      return undefined;
    }
    const saved = timerRemainRef.current.key === tkey && timerRemainRef.current.ms != null ? timerRemainRef.current.ms : null;
    const remainMs = saved != null ? saved : timedSeconds * 1000;
    timerRemainRef.current = { key: '', ms: null };
    const deadline = Date.now() + remainMs;
    setSecondsLeft(Math.max(0, Math.ceil(remainMs / 1000)));
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, timedSeconds, finished, feedback, retryRound, tutorialOpen]);

  useEffect(() => {
    if (secondsLeft !== 0 || !timedSeconds || feedback || finished) return;
    if (timeoutSentRef.current === `${retryRound}-${idx}`) return;
    timeoutSentRef.current = `${retryRound}-${idx}`;
    submitAnswer('', { timeout: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, idx, feedback, finished]);

  // 듣기·따라 말하기 문제: 문제가 바뀌면 자동 재생
  useEffect(() => {
    if (!current || feedback || finished) return undefined;
    if (!['LISTENING_CHOICE', 'SPEAK_REPEAT'].includes(current.question_type)) return undefined;
    const text = current.extra_data?.speak_text;
    if (!text) return undefined;
    const timer = setTimeout(() => {
      playEnglishAudio(text, {
        lang: current.extra_data?.speak_lang || 'en-US',
        onState: (state) => {
          setAudioState(state);
          setSpoken(state === 'voice' || state === 'browser');
        },
      });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, finished]);

  useEffect(() => () => stopEnglishAudio(), []);

  useEffect(() => {
    if (['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD'].includes(current?.question_type) && !feedback && inputRef.current) {
      inputRef.current.focus();
    }
  }, [idx, feedback, current]);

  async function submitAnswer(value, opts = {}) {
    const isTimeout = !!opts.timeout;
    if (feedback || submitting || !current) return;
    const text = String(value ?? '').trim();
    if (!text && !isTimeout) return;
    setSubmitting(true);
    setError(null);
    try {
      const responseTime = questionStartRef.current ? Date.now() - questionStartRef.current : 0;
      const res = await onAnswer(current, text, responseTime);
      if (!res || res.error) {
        setError(res?.error || '채점에 실패했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const record = {
        key: current.id,
        question_text: current.question_text,
        student_answer: isTimeout ? '(시간 초과)' : text,
        correct_answer: res.correct_answer,
        is_correct: !!res.is_correct,
        explanation: res.explanation || current.explanation,
      };
      setFeedback(record);
      setResults((prev) => [...prev, record]);
      // 연속 정답 콤보 — 5문제마다 화면 위쪽에 작은 폭죽(게임을 가리지 않게).
      if (record.is_correct) {
        streakRef.current += 1;
        if (streakRef.current > 0 && streakRef.current % 5 === 0) fireComboConfetti();
      } else {
        streakRef.current = 0;
      }
      // 틀린 문제는 그 자리에서 오답노트에 남긴다(게임이 중간에 꺼져도 남는다).
      if (!record.is_correct) {
        try {
          recordWrongAnswers(gameCode || current.question_type, [{
            prompt: record.question_text,
            userAnswer: record.student_answer,
            correct: record.correct_answer,
            explanation: record.explanation,
            gameType: gameCode || current.question_type,
            choices: questionOptions(current).map((o) => o.text),
            image: current.extra_data?.image_url || current.image_url || '',
          }]);
        } catch (e) { /* 기록 실패해도 게임은 계속 */ }
      }
    } catch (e) {
      setError(e?.message || '채점에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleChoice(opt) {
    if (feedback || submitting) return;
    setSelected(opt);
    submitAnswer(opt.text);
  }

  function handleOrderSubmit() {
    if (!built.length) return;
    submitAnswer(built.map((key) => cardByKey.get(key)?.text || '').filter(Boolean).join(' '));
  }

  function buildSummary() {
    const correct = results.filter((r) => r.is_correct).length;
    const duration = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
    return {
      correct,
      total: results.length || total,
      accuracy: results.length ? Math.round((correct / results.length) * 100) : 0,
      duration,
      results,
      wrong: results.filter((r) => !r.is_correct),
    };
  }

  async function handleNext() {
    if (idx + 1 >= total) {
      const summary = buildSummary();
      // 🎉 고득점(정답률 90%+) 또는 이전 기기 기록을 깨면 폭죽 팡파레
      //    (첫 판은 '첫 기록' 배지만 — 18종 게임을 처음 열 때마다 터지지 않게)
      const best = recordGameBest(gameCode, level, summary);
      setBestInfo(best);
      if (summary.accuracy >= 90 || (best.isNew && best.prev !== null)) fireWinConfetti();
      setFinished(true);
      // 학원 학생이면 선생님 화면에도 오답을 남긴다(실패해도 조용히).
      if (summary.wrong.length > 0 && studentPlay?.student_id && studentPlay?.academy_id && !recordedRef.current) {
        recordedRef.current = true;
        pushWrongAnswersRemote({
          academyId: studentPlay.academy_id,
          studentId: studentPlay.student_id,
          studentName: studentPlay.student_name,
          className: studentPlay.class_name,
          gameCode,
          items: summary.wrong.map((r) => ({
            prompt: r.question_text,
            userAnswer: r.student_answer,
            correct: r.correct_answer,
            explanation: r.explanation,
            gameType: gameCode,
          })),
        }).catch(() => {});
      }
      if (onFinish) await onFinish(summary);
    } else {
      // 다음 문제로 넘어가는 순간 이전 문항의 피드백(내 답·정답 배너)·입력값을 같은 렌더에서 바로 비운다.
      // (idx 가 바뀐 뒤 effect 로 비우면, 새 문제 위에 이전 문항의 '정답: …' 배너가 한 프레임 겹쳐 보여
      //  문제↔정답이 어긋나 보일 수 있다 — 뮤즈 FAIL #9 재발 방지)
      resetForQuestion();
      setIdx((i) => i + 1);
    }
  }

  function resetRun(nextQueue) {
    if (resumeKey) clearRunnerState(resumeKey);
    setQueue(nextQueue);
    setIdx(0);
    setResults([]);
    setFinished(false);
    setFeedback(null);
    setTyped('');
    setBuilt([]);
    setSelected(null);
    setPicked([]);
    setMatchedPairs([]);
    setError(null);
    recordedRef.current = false;
    streakRef.current = 0;
    setBestInfo(null);
    startRef.current = Date.now();
    timeoutSentRef.current = -1;
    setRetryRound((n) => n + 1);
  }

  function restart() {
    if (resumeKey) clearRunnerState(resumeKey);
    if (onRestart) {
      onRestart();
      return;
    }
    resetRun(Array.isArray(questions) ? questions : queue);
  }

  /** 틀린 문제만 다시 풀기 — 같은 문항을 그대로 다시 낸다. */
  function retryWrongOnly() {
    const questionsById = new Map((Array.isArray(questions) ? questions : queue).map((q) => [q.id, q]));
    const wrongOnes = results.filter((r) => !r.is_correct).map((r) => questionsById.get(r.key)).filter(Boolean);
    if (wrongOnes.length === 0) return;
    resetRun(wrongOnes);
  }

  // 새로고침 이어하기
  useEffect(() => {
    if (!resumeKey) return;
    if (finished || !queue.length) {
      clearRunnerState(resumeKey);
      return;
    }
    writeRunnerState(resumeKey, { idx, results, feedback, startedAt: startRef.current });
  }, [resumeKey, finished, idx, results, feedback, queue.length]);

  if (!queue.length) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 14 }}>
        플레이할 문제가 없습니다.
      </div>
    );
  }

  /* ── 게임 종료 화면 — 오답노트 요약 + [틀린 문제만 다시 풀기] ────────── */
  if (finished) {
    const summary = buildSummary();
    if (renderResult) return renderResult(summary, { restart, retryWrong: retryWrongOnly });
    const wrongQuestions = summary.wrong;
    const noteCount = loadWrongNotebook().length;
    return (
      <div className={`gcomp-wrap ${compact ? 'is-compact' : ''}`} data-testid="game-result">
        <div className="gcomp-frame">
          <div className="gcomp-hero">
            <div className="gcomp-hero-row">
              <div>
                <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, letterSpacing: '0.08em', opacity: 0.72 }}>
                  {GAME_EMOJI[gameCode] || '🎮'} {gameTypeLabel(gameCode)} · {level || ''}
                </p>
                <h2>게임 끝! {summary.accuracy >= 80 ? '아주 잘했어요 🎉' : '한 번 더 하면 더 늘어요'}</h2>
                {bestInfo?.isNew ? (
                  <p style={{ margin: '6px 0 0' }}>
                    <span className="gq-chip" data-testid="game-best-badge">
                      🏆 {bestInfo.isFirst ? '이 기기 첫 기록!' : `기기 신기록! ${bestInfo.prev}% → ${bestInfo.best}%`}
                    </span>
                  </p>
                ) : null}
                <p>{gameName} · {summary.total}문제 · {summary.duration}초</p>
              </div>
              <div className="gcomp-score">
                {summary.accuracy}<small>%</small>
              </div>
            </div>
          </div>

          <div className="gcomp-tiles">
            <div className="gcomp-tile"><div className="v ok">{summary.correct}</div><div className="k">맞힌 문제</div></div>
            <div className="gcomp-tile"><div className="v bad">{summary.wrong.length}</div><div className="k">틀린 문제</div></div>
            <div className="gcomp-tile"><div className="v acc">{summary.accuracy}%</div><div className="k">정답률</div></div>
            <div className="gcomp-tile"><div className="v">{summary.duration}초</div><div className="k">풀이 시간</div></div>
          </div>

          {wrongQuestions.length > 0 ? (
            <div className="gcomp-card">
              <h3>📝 오답노트 <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--g-danger-text)' }}>{wrongQuestions.length}문제</span></h3>
              <p className="hint">
                내가 고른 답은 <b style={{ color: 'var(--g-danger-text)' }}>빨간 취소선</b>, 정답은{' '}
                <b style={{ color: 'var(--g-success-text)' }}>초록</b>으로 표시했습니다. 누적 오답노트에 {noteCount}문제가 쌓였어요.
              </p>
              <WrongAnswerNotebook items={wrongQuestions} showGameType={false} />
            </div>
          ) : (
            <div className="gcomp-card">
              <h3>🎉 모두 맞혔어요!</h3>
              <p className="hint">틀린 문제가 없어 오답노트에 쌓이지 않았습니다. 다음 게임에 도전해 보세요.</p>
            </div>
          )}

          <div className="gcomp-tools">
            {wrongQuestions.length > 0 && (
              <GameStageButton variant="primary" size="lg" onClick={retryWrongOnly} data-testid="retry-wrong-only">
                <RotateCcw size={18} /> 틀린 문제만 다시 풀기 ({wrongQuestions.length})
              </GameStageButton>
            )}
            <GameStageButton size="lg" onClick={restart} data-testid="game-restart">
              <RotateCcw size={18} /> 다시 하기
            </GameStageButton>
            <GameStageButton
              size="lg"
              onClick={() => { window.location.hash = '#/wrong-notebook'; }}
              data-testid="go-wrong-notebook"
            >
              <BookOpen size={18} /> 오답노트 전체 보기
            </GameStageButton>
            {onExit && (
              <GameStageButton size="lg" onClick={onExit} data-testid="game-exit">
                <ArrowRight size={18} /> {exitLabel}
              </GameStageButton>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ── 플레이 화면 ───────────────────────────────────────────────────── */
  const type = current.question_type;
  const isKoreanGame = String(gameCode || '').startsWith('KG-');
  const isTyping = ['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD'].includes(type);
  const isChoice = CHOICE_TYPES.includes(type);
  const isOrder = type === 'SENTENCE_ORDER';
  const isCard = type === 'CARD_MATCH';
  const isSpeak = type === 'SPEAK_REPEAT';
  const speakText = current.extra_data?.speak_text;
  const passage = current.extra_data?.passage;
  const translation = current.extra_data?.translation;
  const prevSentence = current.extra_data?.prev_en;
  const picture = current.extra_data?.card;
  // 그림책·교재 사진에서 만든 문제 — 그림과 문제를 함께 보여 준다
  const questionImage = current.extra_data?.image_url || current.image_url || '';
  const rawImageLabel = current.extra_data?.image_label || current.image_label || '';
  // 그림 설명이 정답을 그대로 담고 있으면 화면에 쓰지 않는다(정답 노출 방지)
  const labelText = rawImageLabel.toLowerCase();
  const answerText = String(current.answer || '').toLowerCase();
  const labelSpoils = !!labelText && (
    labelText === answerText
    || (answerText.length >= 3 && (labelText.includes(answerText) || answerText.includes(labelText)))
  );
  const imageLabel = labelSpoils ? '' : rawImageLabel;
  const unit = current.extra_data?.unit || '';
  const section = current.extra_data?.section || '';

  const replayListening = () => {
    if (!speakText) return;
    unlockGameAudio();
    playEnglishAudio(speakText, {
      lang: current.extra_data?.speak_lang || 'en-US',
      onState: (state) => {
        setAudioState(state);
        setSpoken(state === 'voice' || state === 'browser');
      },
    });
  };

  const optionState = (opt) => {
    if (!feedback) return 'idle';
    if (opt.text === feedback.correct_answer) return 'correct';
    if (selected?.key === opt.key) return 'wrong';
    return 'dim';
  };

  const headerExtra = (
    <>
      <span className="gsh-pill" data-testid="game-stats">
        <span style={{ color: 'var(--g-success)' }}>✓</span> {correctCount}
        <span style={{ margin: '0 4px', opacity: 0.35 }}>·</span>
        <span style={{ color: 'var(--g-danger)' }}>✕</span> {incorrectCount}
        <span style={{ margin: '0 4px', opacity: 0.35 }}>·</span> 🎯 {accuracy}%
      </span>
      {level ? (
        <span className={`hidden sm:inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${levelTone(level)}`}>
          {level}
        </span>
      ) : null}
      <UsageGuideButton guideId="games" testId="game-usage-guide" />
      {hasTutorial && (
        <button
          type="button"
          className="gsh-pill"
          data-testid="tutorial-help-btn"
          aria-label={tutorialUi('help', uiLang)}
          title={tutorialUi('help', uiLang)}
          onClick={() => setTutorialOpen(true)}
          style={{ cursor: 'pointer', fontWeight: 900 }}
        >
          ? {tutorialUi('help', uiLang)}
        </button>
      )}
      {/* 🐛 1초 문항 신고 — 지금 풀고 있는 문항 그대로 관제탑에 보낸다 */}
      <QuestionReportButton
        question={current}
        gameCode={gameCode}
        gameName={gameName}
        level={level}
        academyCode={studentPlay?.academy_code || ''}
        studentName={studentPlay?.student_name || ''}
        chosen={feedback ? String(feedback.student_answer || '') : (selected?.text || typed || '')}
      />
    </>
  );

  return (
    <TutorialContext.Provider value={tutorialValue}>
    <GameStageShell
      title={gameName}
      emoji={GAME_EMOJI[gameCode] || '🎮'}
      subtitle={[unit, section, GAME_HINT[gameCode], gameNumberLabel(gameCode)].filter(Boolean).join(' · ')}
      current={idx + 1}
      total={total}
      score={correctCount * 100}
      timer={timedSeconds ? secondsLeft : undefined}
      timerText={secondsLeft !== null ? `${secondsLeft}초` : undefined}
      onBack={onExit}
      backLabel={exitLabel}
      headerExtra={headerExtra}
      embedded={compact}
      narrow={compact}
      testId="game-stage"
      feedback={feedback ? (
        <GameFeedbackBanner
          type={feedback.is_correct ? 'success' : 'danger'}
          title={feedback.is_correct ? '정답!' : '오답'}
          desc={feedback.is_correct
            ? '정확해요! 이대로 다음 문제도 풀어 보세요.'
            : '내 답과 정답을 비교하고, 아래 해설을 한 번 읽어 보세요.'}
          testId="game-feedback-banner"
        >
          <p style={{ margin: '6px 0 0', fontSize: 15, fontWeight: 800, color: 'inherit' }}>
            내 답: <span style={{ textDecoration: feedback.is_correct ? 'none' : 'line-through' }}>{feedback.student_answer}</span>
            {!feedback.is_correct && (
              <> &nbsp;→ 정답: <b>{feedback.correct_answer}</b></>
            )}
          </p>
          {current.explanation && (
            <p style={{ margin: '6px 0 0', fontSize: 13.5, fontWeight: 600, opacity: 0.9, lineHeight: 1.5 }}>
              💡 {current.explanation}
            </p>
          )}
        </GameFeedbackBanner>
      ) : null}
    >
      <div data-tutorial="question-card">
      <GameQuestionCard
        chip={KOREAN_GAME_TYPE_LABEL[gameCode] || (type ? gameTypeLabel(type) : undefined)}
        chips={[
          unit ? { label: unit } : null,
          section ? { label: section, plain: true } : null,
          isChoice ? { label: '알맞은 답을 고르세요', plain: true } : null,
        ].filter(Boolean)}
      >
        <div
          className={questionImage ? 'question-with-image' : undefined}
          style={questionImage ? {
            display: 'grid',
            gap: 16,
            alignItems: 'center',
            gridTemplateColumns: 'minmax(0, 1fr)',
          } : undefined}
        >
          {questionImage ? (
            <figure style={{ margin: 0, width: '100%' }} data-testid="game-question-figure">
              <img
                src={questionImage}
                alt={imageLabel || '교재 그림'}
                data-testid="game-question-image"
                style={{
                  display: 'block',
                  width: '100%',
                  maxHeight: '38vh',
                  margin: '0 auto',
                  objectFit: 'contain',
                  borderRadius: 14,
                  border: '1.5px solid var(--g-border)',
                  background: '#fff',
                }}
              />
              {imageLabel ? (
                <figcaption style={{ marginTop: 6, fontSize: 11.5, fontWeight: 700, color: 'var(--g-sub)', textAlign: 'center' }}>
                  {imageLabel}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          <div style={{ minWidth: 0 }}>
            {type === 'LISTENING_CHOICE' && (
              <div style={{ textAlign: 'center', padding: '6px 0 2px' }}>
                <button
                  type="button"
                  onClick={replayListening}
                  disabled={!!feedback}
                  data-testid="listening-play"
                  data-tutorial="listen-btn"
                  aria-label="영어 음성 재생"
                  style={{
                    width: 76, height: 76, borderRadius: 999, border: 'none',
                    background: 'var(--g-btn-bg)', color: 'var(--g-btn-text)',
                    boxShadow: 'var(--g-btn-shadow)', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Volume2 size={32} />
                </button>
                <p className="gq-sub" data-testid="listening-hint">
                  {audioState === 'error'
                    ? '이 기기에서 소리를 재생하지 못했어요. 음량을 올리고 다시 눌러 주세요.'
                    : spoken
                      ? '다시 듣기 버튼을 누르면 반복 재생됩니다.'
                      : '재생 버튼을 눌러 음성을 들어 보세요.'}
                </p>
                {!gameAudioSupported() && (
                  <p style={{ fontSize: 12, color: 'var(--g-danger-text)', fontWeight: 700 }}>
                    이 브라우저에서는 소리를 재생할 수 없어요. Chrome·Edge에서 열어 주세요.
                  </p>
                )}
              </div>
            )}

            {type === 'VISUAL_CHOICE' && (
              <div style={{ textAlign: 'center' }}>
                {!questionImage && (
                  <PictureCard
                    emoji={picture}
                    size={compact ? 'md' : 'lg'}
                    ariaLabel={`그림 카드 ${picture || ''}`}
                  />
                )}
                {questionImage && current.question_text ? (
                  <p className="gq-prompt">{current.question_text}</p>
                ) : null}
                <p className="gq-sub">그림을 보고 알맞은 답을 고르세요</p>
              </div>
            )}

            {type === 'SPELLING' && (
              <div style={{ textAlign: 'center' }}>
                <p className="gq-big" style={{ fontSize: compact ? 34 : 52 }}>{current.question_text}</p>
                <p className="gq-sub" style={{ fontFamily: 'ui-monospace, monospace', letterSpacing: '0.18em', color: 'var(--g-accent-text)', fontWeight: 900 }}>
                  {current.extra_data?.hint || ''}
                </p>
                <p className="gq-sub">{current.extra_data?.word_length || '?'}글자</p>
              </div>
            )}

            {type === 'GRAMMAR_FILL' && (
              <p className="gq-prompt">
                {String(current.question_text).split('___').map((part, i, arr) => (
                  <React.Fragment key={i}>
                    {part}
                    {i < arr.length - 1 && <span className="gq-blank">　</span>}
                  </React.Fragment>
                ))}
              </p>
            )}

            {passage && (
              <div style={{
                marginTop: 12, borderRadius: 12, border: '1.5px solid var(--g-border)',
                background: 'var(--g-panel)', padding: '10px 12px',
              }}>
                <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 800, color: 'var(--g-sub)' }}>지문</p>
                <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600, color: 'var(--g-text)', lineHeight: 1.6 }}>{passage}</p>
              </div>
            )}

            {translation && (
              <p className="gq-sub" data-testid="context-translation">
                우리말: <span style={{ fontWeight: 800, color: 'var(--g-text)' }}>{translation}</span>
              </p>
            )}

            {prevSentence && (
              <p className="gq-sub" data-testid="prev-sentence">
                앞 문장: <span style={{ fontWeight: 800, color: 'var(--g-text)' }}>{prevSentence}</span>
              </p>
            )}

            {!['VISUAL_CHOICE', 'SPELLING', 'GRAMMAR_FILL', 'LISTENING_CHOICE', 'CARD_MATCH'].includes(type) && (
              <div style={{ marginTop: passage || translation ? 14 : 0 }}>
                {type === 'SENTENCE_ORDER' && (
                  <p className="gq-sub" style={{ marginTop: 0, fontSize: 13 }}>{isKoreanGame ? '단어 칩을 눌러 바른 한국어 문장을 만드세요' : '우리말과 같은 뜻의 영어 문장을 만드세요'}</p>
                )}
                {type === 'SPEAK_REPEAT' && (
                  <p className="gq-sub" style={{ marginTop: 0, fontSize: 13 }}>문장을 듣고 그대로 따라 말하세요</p>
                )}
                <p className="gq-prompt" style={type === 'WORD_TYPING' ? { fontSize: compact ? 30 : 'clamp(34px, 5vw, 52px)', textAlign: 'center' } : undefined}>
                  {current.question_text}
                </p>
                {type === 'SENTENCE_BUILD' && current.extra_data?.word_count ? (
                  <p className="gq-sub">{current.extra_data.word_count}단어</p>
                ) : null}
                {type === 'SENTENCE_BUILD' && current.extra_data?.pattern && (
                  <p className="gq-sub" style={{ fontSize: 12.5 }}>
                    패턴: <span style={{ fontFamily: 'monospace', color: 'var(--g-accent-text)', fontWeight: 900 }}>{current.extra_data.pattern}</span>
                    {current.extra_data.word_ko ? ` · 넣을 말: ${current.extra_data.word_ko}` : ''}
                  </p>
                )}
                {type === 'SPEAK_REPEAT' && current.extra_data?.ko && (
                  <p className="gq-sub" style={{ fontSize: 13 }}>{current.extra_data.ko}</p>
                )}
              </div>
            )}

            {type === 'CARD_MATCH' && (
              <div style={{ textAlign: 'center' }} data-testid="flip-instruction">
                <p className="gq-sub" style={{ marginTop: 0 }}>
                  카드를 2장씩 뒤집어 영어 단어와 우리말 뜻 짝을 모두 맞추세요! ({flipPairTotal}쌍)
                </p>
                <p className="gq-big" style={{ fontSize: 'clamp(30px, 6vw, 44px)' }} data-testid="flip-progress">
                  {flipMatchedCount} / {flipPairTotal}쌍
                </p>
                <p className="gq-sub" style={{ fontSize: 13.5 }}>
                  짝이 맞으면 초록색으로 고정됩니다 · 두 장이 다르면 잠시 뒤 다시 뒤집힙니다
                </p>
              </div>
            )}
          </div>
        </div>
      </GameQuestionCard>
      </div>

      {/* ── 입력 영역 ── */}
      {!feedback && (
        <>
          {isTyping && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                ref={inputRef}
                className="ginput"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submitAnswer(typed);
                  }
                }}
                disabled={submitting}
                placeholder={isKoreanGame
                  ? (type === 'SENTENCE_BUILD' ? '한국어 문장을 입력하세요' : '한국어 단어를 입력하세요')
                  : (type === 'SENTENCE_BUILD' ? '영어 문장을 입력하세요' : '영어 단어를 입력하세요')}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-testid="game-input"
                data-tutorial="answer-input"
              />
              <GameStageButton
                variant="primary"
                size="lg"
                block
                onClick={() => submitAnswer(typed)}
                disabled={submitting || !typed.trim()}
                data-testid="game-submit"
                data-tutorial="submit-btn"
              >
                {submitting ? <Loader2 size={18} className="animate-spin" /> : '정답 제출'}
              </GameStageButton>
            </div>
          )}

          {isChoice && (
            <div
              className="gopt-grid"
              style={type === 'GRAMMAR_FILL' && !compact ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}
              data-testid="game-options"
              data-tutorial="choices"
            >
              {options.map((opt, i) => (
                <GameOptionButton
                  key={opt.key}
                  label={opt.text}
                  index={i}
                  state={optionState(opt)}
                  onClick={() => handleChoice(opt)}
                  disabled={submitting}
                  testId={`game-option-${i}`}
                />
              ))}
            </div>
          )}

          {isOrder && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div data-tutorial="placed-area" style={{
                minHeight: 70, borderRadius: 16, border: '2px dashed var(--g-accent)',
                background: 'var(--g-accent-soft)', padding: 12,
                display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
              }}>
                {built.length === 0 && (
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--g-sub)' }}>단어 카드를 눌러 문장을 만드세요</span>
                )}
                {built.map((key, pos) => (
                  <button
                    key={`${key}-${pos}`}
                    type="button"
                    onClick={() => setBuilt((prev) => prev.filter((_, i) => i !== pos))}
                    className="gchip is-used"
                  >
                    {cardByKey.get(key)?.text}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} data-testid="order-cards" data-tutorial="word-bank">
                {tokenCards.map((card) => {
                  const used = built.includes(card.key);
                  return (
                    <button
                      key={card.key}
                      type="button"
                      disabled={used}
                      onClick={() => setBuilt((prev) => [...prev, card.key])}
                      className="gchip"
                    >
                      {card.text}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <GameStageButton style={{ flex: 1 }} onClick={() => setBuilt([])} disabled={!built.length}>
                  처음부터
                </GameStageButton>
                <GameStageButton
                  variant="primary"
                  style={{ flex: 1 }}
                  onClick={handleOrderSubmit}
                  disabled={submitting || !built.length}
                  data-testid="order-submit"
                  data-tutorial="order-submit"
                >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : '정답 제출'}
                </GameStageButton>
              </div>
            </div>
          )}
        </>
      )}

      {/* 카드 뒤집기 바둑판은 피드백 뒤에도 그대로 둔다 — 네 쌍이 모두 초록으로 남은 완성 화면을 보여 준다 */}
      {isCard && (
            <div className="gflip-grid" data-testid="flip-cards" data-tutorial="flip-cards">
              {flipCards.map((card) => {
                const open = picked.includes(card.key) || matchedPairs.includes(card.key);
                const isMatched = matchedPairs.includes(card.key);
                const isWrongOpen = cardWrong && picked.includes(card.key) && !isMatched;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => handleCardClick(card)}
                    disabled={submitting || isMatched}
                    data-testid={`flip-card-${card.key}`}
                    data-kind={card.kind}
                    data-state={isMatched ? 'matched' : open ? 'open' : 'hidden'}
                    className={`gflip-card${isMatched ? ' is-matched' : ''}${open ? ' is-open' : ''}${isWrongOpen ? ' is-wrong' : ''}`}
                    aria-label={open ? card.text : '뒤집지 않은 카드'}
                  >
                    {open
                      ? <span className="gflip-face">{card.text}</span>
                      : <span className="gflip-back" aria-hidden="true">?</span>}
                  </button>
                );
              })}
            </div>
          )}

      {!feedback && (
        <>
          {isSpeak && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="speak-area">
              <div style={{ display: 'flex', gap: 10 }}>
                <GameStageButton style={{ flex: 1 }} onClick={replayListening}>
                  <Volume2 size={18} /> 듣기
                </GameStageButton>
                <GameStageButton
                  style={{ flex: 1 }}
                  onClick={startListening}
                  disabled={speak.listening}
                  data-testid="speak-mic"
                  data-tutorial="speak-mic"
                >
                  {speak.listening ? <Loader2 size={18} className="animate-spin" /> : <Mic size={18} />}
                  말하기
                </GameStageButton>
              </div>
              {speak.transcript && (
                <div style={{
                  borderRadius: 12, border: '1.5px solid var(--g-border)',
                  background: 'var(--g-panel-2)', padding: '10px 12px',
                }}>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: 'var(--g-sub)' }}>인식된 말</p>
                  <p style={{ margin: '2px 0 0', fontSize: 14.5, fontWeight: 700 }}>{speak.transcript}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, fontWeight: 800, color: 'var(--g-accent-text)' }}>
                    일치도 {speak.similarity}%
                  </p>
                </div>
              )}
              {speak.error && <p style={{ margin: 0, fontSize: 12.5, color: 'var(--g-danger-text)', fontWeight: 700 }}>{speak.error}</p>}
              <div style={{ display: 'flex', gap: 10 }}>
                <GameStageButton
                  style={{ flex: 1 }}
                  onClick={() => setSpeak({ listening: false, transcript: '', similarity: 0, error: '' })}
                >
                  다시 말할게요
                </GameStageButton>
                <GameStageButton
                  variant="primary"
                  style={{ flex: 1 }}
                  onClick={() => submitAnswer(current.question_text)}
                  disabled={submitting}
                  data-testid="speak-done"
                  data-tutorial="speak-done"
                >
                  정확히 말했어요
                </GameStageButton>
              </div>
            </div>
          )}
        </>
      )}

      {error && (
        <p style={{ marginTop: 12, fontSize: 13, fontWeight: 700, color: 'var(--g-danger-text)', textAlign: 'center' }}>{error}</p>
      )}

      {/* ── 피드백 뒤: 다음 문제 ── */}
      {feedback && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(current.question_type === 'LISTENING_CHOICE' || current.question_type === 'SPEAK_REPEAT') && speakText && (
            <button
              type="button"
              onClick={replayListening}
              style={{
                alignSelf: 'center', border: 'none', background: 'transparent',
                color: 'var(--g-accent-text)', fontSize: 13, fontWeight: 800, cursor: 'pointer',
              }}
            >
              <Volume2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
              정답 음성 다시 듣기
            </button>
          )}
          <GameStageButton variant="primary" size="lg" block onClick={handleNext} data-testid="game-next">
            {idx + 1 >= total ? '결과 보기' : '다음 문제'} <ArrowRight size={18} />
          </GameStageButton>
        </div>
      )}
    </GameStageShell>
    {hasTutorial && tutorialOpen && (
      <GameTutorialOverlay gameKey={gameCode} open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
    )}
    </TutorialContext.Provider>
  );
}
