import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, CheckCircle2, XCircle, RotateCcw, Trophy,
  Volume2, Headphones, Keyboard, ListOrdered, Hand, Image as ImageIcon,
  Timer, Search, BookOpen, Layers, Mic, Zap, FileText, TrendingUp, SpellCheck2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import PostGameReview from '@/components/student/PostGameReview';
import PictureCard from '@/components/game/PictureCard';
import { playEnglishAudio, stopEnglishAudio, unlockGameAudio, gameAudioSupported } from '@/lib/gameAudio';
import { gameNumberLabel } from '@/lib/gameMeta';
import { clearRunnerState, readRunnerState, writeRunnerState } from '@/lib/demoSession';

const GAME_ICON = {
  'GAME-001': Keyboard,
  'GAME-002': SpellCheck2,
  'GAME-003': Hand,
  'GAME-004': ListOrdered,
  'GAME-005': Keyboard,
  'GAME-006': Hand,
  'GAME-007': ImageIcon,
  'GAME-008': Layers,
  'GAME-009': Headphones,
  'GAME-010': Timer,
  'GAME-011': Search,
  'GAME-012': BookOpen,
  'GAME-013': RotateCcw,
  'GAME-014': ListOrdered,
  'GAME-015': TrendingUp,
  'GAME-016': FileText,
  'GAME-017': Mic,
  'GAME-018': Zap,
};

const GAME_HINT = {
  'GAME-001': '우리말에 맞는 영어 단어를 입력하고 Enter',
  'GAME-002': '철자를 완성하세요 (첫 글자와 글자 수 힌트)',
  'GAME-003': '빈칸에 알맞은 말을 고르세요',
  'GAME-004': '단어 카드를 눌러 올바른 어순으로 배열하세요',
  'GAME-005': '우리말 문장을 영어로 완성하세요',
  'GAME-006': '알맞은 답을 고르세요',
  'GAME-007': '카드를 보고 알맞은 단어를 고르세요',
  'GAME-008': '카드를 뒤집어 우리말과 영어 짝을 찾으세요',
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

/** 보기(객관식) 계열 문제 유형 */
const CHOICE_TYPES = [
  'MULTIPLE_CHOICE', 'VISUAL_CHOICE', 'LISTENING_CHOICE', 'GRAMMAR_FILL',
  'TIMED_CHOICE', 'SPEED_CHOICE', 'SYNONYM_CHOICE', 'CONTEXT_CHOICE', 'MOCK_CHOICE',
];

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

function LevelBadge({ level }) {
  if (!level) return null;
  const tone = {
    초등: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    중등: 'bg-sky-50 text-sky-700 border-sky-200',
    고등: 'bg-violet-50 text-violet-700 border-violet-200',
    수능: 'bg-rose-50 text-rose-700 border-rose-200',
    '초등 교재용': 'bg-teal-50 text-teal-700 border-teal-200',
    '수능시험 교재용': 'bg-amber-50 text-amber-700 border-amber-200',
  }[level] || 'bg-slate-50 text-slate-600 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${tone}`}>
      {level}
    </span>
  );
}

/**
 * GameRunner — 18종 게임 공통 플레이 엔진 (표현 컴포넌트)
 *
 * 세션 생성/채점/저장은 부모가 책임진다.
 *  - onAnswer(question, submittedText, responseTimeMs) → { is_correct, correct_answer, explanation? }
 *  - onFinish(summary) 선택
 *  - renderResult(summary, { restart }) 를 주면 결과 화면을 부모가 그린다.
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
  // 새로고침 이어하기 — 값이 있으면 문항 번호·채점 결과를 브라우저에 저장하고 복원한다.
  resumeKey = '',
}) {
  const resumedRef = useRef(null);
  if (resumedRef.current === null) resumedRef.current = readRunnerState(resumeKey) || {};
  const resumed = resumedRef.current;
  const [idx, setIdx] = useState(() => {
    const saved = Number(resumed?.idx) || 0;
    return Math.max(0, Math.min(saved, Math.max(0, questions.length - 1)));
  });
  const [typed, setTyped] = useState('');
  const [built, setBuilt] = useState([]); // SENTENCE_ORDER: 화면에 놓인 단어 카드 key 배열
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null); // { is_correct, correct_answer, explanation }
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState(() => (Array.isArray(resumed?.results) ? resumed.results : []));
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState(null);
  const [spoken, setSpoken] = useState(false);
  const [audioState, setAudioState] = useState(''); // '' | voice | browser | error
  // 카드 뒤집기 (GAME-008)
  const [picked, setPicked] = useState([]); // 뒤집은 카드 key
  const [matchedPairs, setMatchedPairs] = useState([]); // 맞힌 카드 key
  const [cardWrong, setCardWrong] = useState(false);
  // 따라 말하기 (GAME-017)
  const [speak, setSpeak] = useState({ listening: false, transcript: '', similarity: 0, error: '' });
  // 제한 시간 (시간 제한 퀴즈 · 단어 빠르게 · 카드 뒤집기 · 모의고사)
  const [secondsLeft, setSecondsLeft] = useState(null);
  const timeoutSentRef = useRef(-1);
  const startRef = useRef(Number(resumed?.startedAt) || Date.now());
  const questionStartRef = useRef(Date.now());
  const inputRef = useRef(null);

  const current = questions[idx];
  const total = questions.length;
  const Icon = GAME_ICON[gameCode] || Keyboard;

  const options = useMemo(() => (current ? shuffle(questionOptions(current)) : []), [current]);

  /**
   * 어순 배열(GAME-004) — 단어 카드는 반드시 섞어서 놓는다.
   *
   * 문제은행에는 정답 순서 그대로 저장돼 있어(예: I go to school), 화면이 그대로 그리면
   * 왼쪽부터 차례대로 누르기만 해도 만점이 났다. 그래서 화면에서 한 번 더 섞고,
   * 섞은 결과가 정답 순서와 같으면 다시 섞는다. (같은 단어만 있는 문장은 섞을 수 없으니 예외)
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

  /* ---------------- 카드 뒤집기 (GAME-008) ---------------- */
  const cardPairs = current?.extra_data?.pairs || [];
  const cardTargetGroup = useMemo(() => {
    const found = cardPairs.findIndex((p) => p.ko === current?.question_text);
    return found >= 0 ? found : 0;
  }, [cardPairs, current?.question_text]);

  const flipCards = useMemo(() => {
    if (!cardPairs.length) return [];
    const cards = [];
    cardPairs.forEach((pair, group) => {
      cards.push({ key: `en-${group}`, text: pair.en, group, kind: 'en' });
      cards.push({ key: `ko-${group}`, text: pair.ko, group, kind: 'ko' });
    });
    return shuffle(cards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  /**
   * 한 장씩 뒤집어 같은 단어의 우리말·영어 짝을 만든다.
   *  · 정답(문제의 우리말) 짝을 먼저 찾으면 정답 처리
   *  · 다른 단어 짝을 먼저 찾으면 그 짝만 공개되고 계속 찾는다(시간 초과면 오답)
   */
  const handleCardClick = useCallback((card) => {
    if (feedback || submitting) return;
    if (matchedPairs.includes(card.key) || picked.includes(card.key)) return;
    if (picked.length === 0) {
      setPicked([card.key]);
      return;
    }
    const first = flipCards.find((c) => c.key === picked[0]);
    if (!first) { setPicked([card.key]); return; }
    if (first.group === card.group && first.kind !== card.kind) {
      setMatchedPairs((prev) => [...prev, first.key, card.key]);
      setPicked([]);
      if (card.group === cardTargetGroup) {
        const pair = cardPairs[card.group];
        submitAnswer(pair?.en || '');
      }
    } else {
      setPicked([picked[0], card.key]);
      setCardWrong(true);
      setTimeout(() => {
        setPicked([]);
        setCardWrong(false);
      }, 650);
    }
  }, [feedback, submitting, matchedPairs, picked, flipCards, cardTargetGroup, cardPairs]);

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
        setSpeak({ listening: false, transcript: '', similarity: 0, error: '음성을 듣지 못했어요. 마이크를 확인하고 다시 시도해 주세요.' });
      };
      rec.onend = () => setSpeak((prev) => ({ ...prev, listening: false }));
      rec.start();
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
    setSpeak({ listening: false, transcript: '', similarity: 0, error: '' });
    questionStartRef.current = Date.now();
  }, []);

  useEffect(() => {
    resetForQuestion();
    // 문제를 넘기면 이전 문제 음성은 즉시 끊는다.
    stopEnglishAudio();
    setAudioState('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  /* ---------------- 제한 시간 (시간 제한 퀴즈 · 단어 빠르게 · 카드 뒤집기) ---------------- */
  const timedSeconds = useMemo(() => {
    if (!current || !TIMED_TYPES.includes(current.question_type)) return 0;
    const value = Number(current.extra_data?.seconds || 0);
    return value > 0 ? value : 0;
  }, [current]);

  useEffect(() => {
    if (!timedSeconds || finished) {
      setSecondsLeft(null);
      return undefined;
    }
    // 문제가 바뀌거나 피드백이 끝나면 그 문제의 제한 시간으로 다시 시작한다.
    const deadline = Date.now() + timedSeconds * 1000;
    setSecondsLeft(timedSeconds);
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, timedSeconds, finished, feedback]);

  // 제한 시간이 끝나면 그 문제만 오답으로 제출하고 넘어간다 (문제당 한 번만)
  useEffect(() => {
    if (secondsLeft !== 0 || !timedSeconds || feedback || finished) return;
    if (timeoutSentRef.current === idx) return;
    timeoutSentRef.current = idx;
    submitAnswer('', { timeout: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, idx, feedback, finished]);

  // 듣기·따라 말하기 문제: 문제가 바뀌면 자동 재생 (브라우저가 막으면 버튼으로 다시 재생)
  useEffect(() => {
    if (!current || feedback || finished) return undefined;
    if (!['LISTENING_CHOICE', 'SPEAK_REPEAT'].includes(current.question_type)) return undefined;
    const text = current.extra_data?.speak_text;
    if (!text) return;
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

  // 나가기·다시 하기에서 재생 중인 음성을 남기지 않는다
  useEffect(() => () => stopEnglishAudio(), []);

  useEffect(() => {
    if (['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD'].includes(current?.question_type) && !feedback && inputRef.current) {
      inputRef.current.focus();
    }
  }, [idx, feedback, current]);

  async function submitAnswer(value, options = {}) {
    const isTimeout = !!options.timeout;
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
    };
  }

  async function handleNext() {
    if (idx + 1 >= total) {
      const summary = buildSummary();
      setFinished(true);
      if (onFinish) await onFinish(summary);
    } else {
      setIdx((i) => i + 1);
    }
  }

  function restart() {
    if (resumeKey) clearRunnerState(resumeKey);
    if (onRestart) {
      onRestart();
      return;
    }
    setIdx(0);
    setResults([]);
    setFinished(false);
    setFeedback(null);
    setTyped('');
    setBuilt([]);
    setSelected(null);
    startRef.current = Date.now();
  }

  // 새로고침 이어하기 — 문항 번호·채점 결과를 브라우저에 남긴다(끝나면 지운다).
  useEffect(() => {
    if (!resumeKey) return;
    if (finished || !questions.length) {
      clearRunnerState(resumeKey);
      return;
    }
    writeRunnerState(resumeKey, { idx, results, startedAt: startRef.current });
  }, [resumeKey, finished, idx, results, questions.length]);

  if (!questions.length) {
    return (
      <div className="text-center py-16 text-sm text-slate-500">플레이할 문제가 없습니다.</div>
    );
  }

  if (finished) {
    const summary = buildSummary();
    if (renderResult) return renderResult(summary, { restart });
    return (
      <div className={`mx-auto text-center space-y-4 ${compact ? 'max-w-sm py-6' : 'max-w-md py-12'}`}>
        <Trophy className={`mx-auto text-amber-400 ${compact ? 'w-10 h-10' : 'w-14 h-14'}`} />
        <h2 className={`font-bold ${compact ? 'text-xl' : 'text-2xl'}`}>게임 종료!</h2>
        <p className="text-sm text-slate-600">
          맞힌 문제 <span className="font-bold text-indigo-600">{summary.correct}</span> / {summary.total}
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-400">정확도</p>
            <p className="text-lg font-bold text-slate-900">{summary.accuracy}%</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-400">풀이 시간</p>
            <p className="text-lg font-bold text-slate-900">{summary.duration}초</p>
          </div>
        </div>
        <div className="flex justify-center gap-2 pt-1">
          {onExit && (
            <Button variant="outline" onClick={onExit}>{exitLabel}</Button>
          )}
          <Button onClick={restart}>
            <RotateCcw className="w-4 h-4 mr-1" /> 다시 하기
          </Button>
        </div>
        <PostGameReview reviewList={summary.results} />
      </div>
    );
  }

  const type = current.question_type;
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
  // 그림책·교재 사진에서 만든 문제 — 그림과 문제를 함께 보여 준다 (PC: 왼쪽 그림 / 오른쪽 문제, 폰: 위 그림 / 아래 문제)
  const questionImage = current.extra_data?.image_url || current.image_url || '';
  const rawImageLabel = current.extra_data?.image_label || current.image_label || '';
  // 그림 설명이 정답을 그대로 담고 있으면(예: 낱말 칸에 umbrella) 화면에 쓰지 않는다 — 정답 노출 방지
  const labelText = rawImageLabel.toLowerCase();
  const answerText = String(current.answer || '').toLowerCase();
  const labelSpoils = !!labelText && (
    labelText === answerText
    || (answerText.length >= 3 && (labelText.includes(answerText) || answerText.includes(labelText)))
  );
  const imageLabel = labelSpoils ? '' : rawImageLabel;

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

  function optionClass(opt) {
    const isCorrect = feedback && opt.text === feedback.correct_answer;
    const isWrong = feedback && selected?.key === opt.key && !feedback.is_correct;
    if (isCorrect) return 'border-green-500 bg-green-50';
    if (isWrong) return 'border-red-500 bg-red-50';
    if (feedback) return 'border-slate-200 opacity-50';
    return 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50';
  }

  return (
    <div className={`mx-auto space-y-5 ${compact ? 'max-w-md' : 'max-w-2xl'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className={`font-bold truncate ${compact ? 'text-base' : 'text-xl'}`}>{gameName}</h1>
              <LevelBadge level={level} />
            </div>
            <p className="text-[11px] text-slate-400">
              {current.extra_data?.unit ? `${current.extra_data.unit} · ` : ''}
              {current.extra_data?.section ? `${current.extra_data.section} · ` : ''}
              {GAME_HINT[gameCode] || ''} · <span title={gameCode}>{gameNumberLabel(gameCode)}</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-sm text-slate-500">
          {timedSeconds > 0 && !feedback && !finished && (
            <span
              data-testid="game-timer"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                secondsLeft <= 3 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}초
            </span>
          )}
          {idx + 1} / {total}
        </div>
      </div>

      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all duration-300"
          style={{ width: `${((idx + (feedback ? 1 : 0)) / total) * 100}%` }}
        />
      </div>

      {/* 문제 본문 */}
      <Card>
        <CardContent className={`text-center ${compact ? 'p-5' : 'p-7'}`}>
          <div
            className={
              questionImage && !compact
                ? 'grid gap-4 text-center sm:grid-cols-[minmax(0,42%)_minmax(0,1fr)] sm:items-center'
                : questionImage
                  ? 'space-y-3'
                  : ''
            }
          >
            {questionImage ? (
              <figure className="mx-auto w-full" data-testid="game-question-figure">
                <img
                  src={questionImage}
                  alt={imageLabel || '교재 그림'}
                  data-testid="game-question-image"
                  className="mx-auto max-h-[34vh] w-full rounded-xl border border-slate-200 bg-white object-contain shadow-sm"
                />
                {imageLabel ? (
                  <figcaption className="mt-1 text-[11px] font-semibold text-slate-400">{imageLabel}</figcaption>
                ) : null}
              </figure>
            ) : null}
            <div className="min-w-0">
          {type === 'LISTENING_CHOICE' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={replayListening}
                disabled={!!feedback}
                data-testid="listening-play"
                className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 disabled:opacity-40"
                aria-label="영어 음성 재생"
              >
                <Volume2 className="w-7 h-7" />
              </button>
              <p className="text-sm text-slate-500" data-testid="listening-hint">
                {audioState === 'error'
                  ? '이 기기에서 소리를 재생하지 못했어요. 음량을 올리고 다시 눌러 주세요.'
                  : spoken
                    ? '다시 듣기 버튼을 누르면 반복 재생됩니다.'
                    : '재생 버튼을 눌러 음성을 들어 보세요.'}
              </p>
              {audioState === 'browser' && (
                <p className="text-[11px] text-slate-400">기기 음성으로 재생 중이에요.</p>
              )}
              {!gameAudioSupported() && (
                <p className="text-xs text-rose-500">
                  이 브라우저에서는 소리를 재생할 수 없어요. Chrome·Edge에서 열어 주세요.
                </p>
              )}
            </div>
          )}

          {type === 'VISUAL_CHOICE' && (
            <div className={`flex flex-col items-center justify-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
              {!questionImage && (
                <PictureCard
                  emoji={picture}
                  size={compact ? 'md' : 'lg'}
                  ariaLabel={`그림 카드 ${picture || ''}`}
                />
              )}
              {questionImage && current.question_text ? (
                <p className={`font-bold leading-snug text-slate-900 ${compact ? 'text-lg' : 'text-2xl'}`}>
                  {current.question_text}
                </p>
              ) : null}
              <p className="text-[11px] font-semibold text-slate-400">그림을 보고 알맞은 답을 고르세요</p>
            </div>
          )}

          {type === 'SPELLING' && (
            <div className="space-y-2">
              <p className={`font-bold text-slate-900 ${compact ? 'text-2xl' : 'text-4xl'}`}>{current.question_text}</p>
              <p className="text-sm font-mono text-indigo-600 tracking-widest">
                {current.extra_data?.hint || ''}
              </p>
              <p className="text-xs text-slate-400">{current.extra_data?.word_length || '?'}글자</p>
            </div>
          )}

          {type === 'GRAMMAR_FILL' && (
            <div className="space-y-2">
              <p className={`font-semibold text-slate-900 leading-relaxed ${compact ? 'text-base' : 'text-xl'}`}>
                {String(current.question_text).split('___').map((part, i, arr) => (
                  <React.Fragment key={i}>
                    {part}
                    {i < arr.length - 1 && (
                      <span className="inline-block min-w-[64px] mx-1 border-b-2 border-indigo-400 text-indigo-600">　</span>
                    )}
                  </React.Fragment>
                ))}
              </p>
            </div>
          )}

          {passage && (
            <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-left">
              <p className="text-[10px] font-semibold text-slate-400 mb-1">지문</p>
              <p className="text-sm text-slate-700 leading-relaxed">{passage}</p>
            </div>
          )}

          {translation && (
            <p className="mt-3 text-sm text-slate-500" data-testid="context-translation">
              우리말: <span className="font-semibold text-slate-700">{translation}</span>
            </p>
          )}

          {prevSentence && (
            <p className="mt-2 text-xs text-slate-500" data-testid="prev-sentence">
              앞 문장: <span className="font-semibold text-slate-700">{prevSentence}</span>
            </p>
          )}

          {!['VISUAL_CHOICE', 'SPELLING', 'GRAMMAR_FILL', 'LISTENING_CHOICE', 'CARD_MATCH'].includes(type) && (
            <div className={`space-y-1 ${passage || translation ? 'mt-4' : ''}`}>
              {type === 'SENTENCE_ORDER' && (
                <p className="text-xs text-slate-400 mb-1">우리말과 같은 뜻의 영어 문장을 만드세요</p>
              )}
              {type === 'SPEAK_REPEAT' && (
                <p className="text-xs text-slate-400 mb-1">문장을 듣고 그대로 따라 말하세요</p>
              )}
              <p className={`font-bold text-slate-900 ${compact ? 'text-xl' : type === 'WORD_TYPING' ? 'text-4xl' : 'text-2xl'} leading-snug`}>
                {current.question_text}
              </p>
              {type === 'SENTENCE_BUILD' && current.extra_data?.word_count ? (
                <p className="text-xs text-slate-400">{current.extra_data.word_count}단어</p>
              ) : null}
              {type === 'SENTENCE_BUILD' && current.extra_data?.pattern && (
                <p className="text-[11px] text-slate-400">
                  패턴: <span className="font-mono text-indigo-600">{current.extra_data.pattern}</span>
                  {current.extra_data.word_ko ? ` · 넣을 말: ${current.extra_data.word_ko}` : ''}
                </p>
              )}
              {type === 'SPEAK_REPEAT' && current.extra_data?.ko && (
                <p className="text-xs text-slate-400">{current.extra_data.ko}</p>
              )}
            </div>
          )}

          {type === 'CARD_MATCH' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-400">카드를 뒤집어 우리말과 영어 짝을 찾으세요</p>
              <p className="text-3xl font-black text-slate-900">‘{current.question_text}’</p>
              <p className="text-[11px] text-slate-400">이 단어의 영어 카드를 먼저 찾으면 정답!</p>
            </div>
          )}

          {(type === 'MULTIPLE_CHOICE' || type === 'TIMED_CHOICE' || type === 'SPEED_CHOICE' || type === 'MOCK_CHOICE') && !passage && (
            <p className="text-[11px] text-slate-400 mt-1">알맞은 답을 고르세요</p>
          )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 입력 영역 */}
      {!feedback && (
        <>
          {isTyping && (
            <div className="space-y-2">
              <Input
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submitAnswer(typed);
                  }
                }}
                disabled={submitting}
                placeholder={type === 'SENTENCE_BUILD' ? '영어 문장을 입력하세요' : '영어 단어를 입력하세요'}
                className="text-center text-lg h-12"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
              />
              <Button className="w-full h-11" onClick={() => submitAnswer(typed)} disabled={submitting || !typed.trim()}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : '정답 제출'}
              </Button>
            </div>
          )}

          {isChoice && (
            <div className={`grid gap-2.5 ${type === 'GRAMMAR_FILL' ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
              {options.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleChoice(opt)}
                  disabled={submitting}
                  className="flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all border-slate-200 hover:border-indigo-400 hover:bg-indigo-50"
                >
                  <span className={`text-slate-800 ${type === 'GRAMMAR_FILL' ? 'text-sm' : 'text-base font-medium'}`}>
                    {opt.text}
                  </span>
                </button>
              ))}
            </div>
          )}

          {isOrder && (
            <div className="space-y-3">
              <div className="min-h-[64px] rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-3 flex flex-wrap gap-2 items-center">
                {built.length === 0 && <span className="text-xs text-slate-400">단어 카드를 눌러 문장을 만드세요</span>}
                {built.map((key, pos) => (
                  <button
                    key={`${key}-${pos}`}
                    type="button"
                    onClick={() => setBuilt((prev) => prev.filter((_, i) => i !== pos))}
                    className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
                  >
                    {cardByKey.get(key)?.text}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2" data-testid="order-cards">
                {tokenCards.map((card) => {
                  const used = built.includes(card.key);
                  return (
                    <button
                      key={card.key}
                      type="button"
                      disabled={used}
                      onClick={() => setBuilt((prev) => [...prev, card.key])}
                      className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                        used
                          ? 'border-slate-200 text-slate-300 bg-slate-50'
                          : 'border-slate-300 text-slate-700 bg-white hover:border-indigo-400 hover:bg-indigo-50'
                      }`}
                    >
                      {card.text}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setBuilt([])} disabled={!built.length}>
                  처음부터
                </Button>
                <Button className="flex-1" onClick={handleOrderSubmit} disabled={submitting || !built.length}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : '정답 제출'}
                </Button>
              </div>
            </div>
          )}

          {isCard && (
            <div className="grid grid-cols-2 gap-3" data-testid="flip-cards">
              {flipCards.map((card) => {
                const open = picked.includes(card.key) || matchedPairs.includes(card.key);
                const isMatched = matchedPairs.includes(card.key);
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => handleCardClick(card)}
                    disabled={submitting || isMatched}
                    data-testid={`flip-card-${card.key}`}
                    className={`flex h-24 items-center justify-center rounded-2xl border-2 px-2 text-center text-base font-bold transition-all ${
                      isMatched
                        ? 'border-green-400 bg-green-50 text-green-700'
                        : open
                          ? cardWrong
                            ? 'border-rose-300 bg-rose-50 text-slate-800'
                            : 'border-indigo-400 bg-white text-slate-900'
                          : 'border-slate-300 bg-gradient-to-br from-indigo-500 to-violet-600 text-white/80 hover:from-indigo-600 hover:to-violet-700'
                    }`}
                  >
                    {open ? card.text : <span className="text-2xl font-black tracking-widest">?</span>}
                  </button>
                );
              })}
            </div>
          )}

          {isSpeak && (
            <div className="space-y-2.5" data-testid="speak-area">
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={replayListening}>
                  <Volume2 className="mr-1 h-4 w-4" /> 듣기
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={startListening}
                  disabled={speak.listening}
                  data-testid="speak-mic"
                >
                  {speak.listening ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Mic className="mr-1 h-4 w-4" />}
                  말하기
                </Button>
              </div>
              {speak.transcript && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-left">
                  <p className="text-[10px] font-semibold text-slate-400">인식된 말</p>
                  <p className="text-sm text-slate-700">{speak.transcript}</p>
                  <p className="text-[11px] text-indigo-600">일치도 {speak.similarity}%</p>
                </div>
              )}
              {speak.error && <p className="text-xs text-rose-500">{speak.error}</p>}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setSpeak({ listening: false, transcript: '', similarity: 0, error: '' })}>
                  다시 말할게요
                </Button>
                <Button className="flex-1" onClick={() => submitAnswer(current.question_text)} disabled={submitting} data-testid="speak-done">
                  정확히 말했어요
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {error && <p className="text-sm text-rose-600 text-center">{error}</p>}

      {/* 피드백 */}
      {feedback && (
        <div className="space-y-3">
          <div
            className={`p-4 rounded-xl border-2 text-center space-y-1 ${
              feedback.is_correct ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              {feedback.is_correct ? (
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600" />
              )}
              <span className={`font-bold ${feedback.is_correct ? 'text-green-700' : 'text-red-700'}`}>
                {feedback.is_correct ? '정답!' : '오답'}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              내 답: <span className="font-mono font-semibold">{feedback.student_answer}</span>
            </p>
            {!feedback.is_correct && (
              <p className="text-sm text-slate-700">
                정답: <span className="font-semibold text-green-700">{feedback.correct_answer}</span>
              </p>
            )}
          </div>

          {(current.question_type === 'LISTENING_CHOICE' || current.question_type === 'SPEAK_REPEAT') && speakText && (
            <button
              type="button"
              onClick={replayListening}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              <Volume2 className="w-3.5 h-3.5" /> 정답 음성 다시 듣기
            </button>
          )}

          {current.explanation && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500 mb-1">해설</p>
              <p className="text-sm text-slate-700 whitespace-pre-line">{current.explanation}</p>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleNext}>
              {idx + 1 >= total ? '결과 보기' : '다음 문제'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
