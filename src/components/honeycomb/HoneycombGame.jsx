import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play, RotateCcw, Timer, Trophy, Users, User, Wifi, Copy, Check,
  ArrowLeft, Loader2, Zap, Volume2, Crown, AlertCircle,
} from 'lucide-react';
import {
  ALPHABET, ALPHABET_LESSONS, HONEYCOMB_WORDS, buildHexBoard, pickSpread, shuffle,
  letterLabel, formatClock, GAME_LIMIT_MS, DEFAULT_LESSON_ID,
} from '@/data/honeycomb';
import { speakEnglish } from '@/lib/speech';
import { trackLiveActivity } from '@/lib/liveActivityTracker';
import { createRoom, findRoomByCode, getRoom, updateRoom, removeRoom, purgeStaleRooms } from '@/lib/honeycombRooms';
import { useKLang } from '@/lib/koreanI18n.jsx';
import GameTutorialOverlay from '@/components/tutorial/GameTutorialOverlay';
import { tutorialUi } from '@/lib/gameTutorials';

const MODES = [
  { id: 'solo', label: '혼자 연습', icon: User, desc: '내 기록에 도전' },
  { id: 'duo', label: '한 폰 2인 대결', icon: Users, desc: '같은 폰으로 번갈아' },
  { id: 'online', label: '온라인 1:1', icon: Wifi, desc: '방 코드로 학원 친구와' },
];

/**
 * 벌집 단어 맞추기 단어 묶음 — 유치원(짧은 단어) → 초등(긴 단어) 순서로 이어진다.
 */
export const WORD_SETS = [
  { id: 'step1', label: '1단계 · 짧은 단어', desc: '3~4글자', words: HONEYCOMB_WORDS.filter((w) => w.word.length <= 4) },
  { id: 'step2', label: '2단계 · 긴 단어', desc: '5글자 이상', words: HONEYCOMB_WORDS.filter((w) => w.word.length >= 5) },
  { id: 'all', label: '전체 단어', desc: '26단어', words: HONEYCOMB_WORDS },
];

function buzz() {
  try {
    if (navigator.vibrate) navigator.vibrate(40);
  } catch (e) { /* noop */ }
}

/**
 * HoneycombGame — 벌집 알파벳·단어 1:1 대결
 *
 * · 원형 판에 흩어진 육각 조각을 알파벳 순서대로 톡톡 찍는다. (유치원·초등)
 * · 칸을 누를 때마다 원어민 발음(TTS)이 나온다. ("A!", 단어 완성 시 "Apple!")
 * · 혼자 연습 / 한 폰 2인 / 온라인 학원 친구 1:1(방 코드, Firestore, 추가 과금 0원)
 */
export default function HoneycombGame({ variant = 'student', academyName = '' }) {
  const [screen, setScreen] = useState('setup'); // setup | board | result | lobby | join
  // 🎮 벌집 대결은 실시간 1:1 대결 게임 → 자동 팝업 없이 [?] 버튼으로만 게임 방법을 연다
  const { lang: hcLang } = useKLang();
  const [tutOpen, setTutOpen] = useState(false);
  const [mode, setMode] = useState('solo');
  const [roundType, setRoundType] = useState('alphabet'); // alphabet | word
  const [lessonId, setLessonId] = useState(DEFAULT_LESSON_ID); // 기본 A~Z 26칸
  const [lowercase, setLowercase] = useState(false);
  const [wordSetId, setWordSetId] = useState('step1'); // step1 | step2 | all
  const [wordIndex, setWordIndex] = useState(0);
  const [wordObj, setWordObj] = useState(WORD_SETS[0].words[0]); // 1단계 첫 단어
  const [hintCount, setHintCount] = useState(0);

  const [cells, setCells] = useState([]);
  const [sequence, setSequence] = useState([]);
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [wrongCell, setWrongCell] = useState('');
  const [doneCells, setDoneCells] = useState({});
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [limitMs, setLimitMs] = useState(45000);
  const [lastTap, setLastTap] = useState('');

  const [duoPlayer, setDuoPlayer] = useState(0); // 0 = 1P, 1 = 2P
  const [duoResults, setDuoResults] = useState([]);
  const [result, setResult] = useState(null);

  const [playerName, setPlayerName] = useState('플레이어 1');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState('');
  const [netRole, setNetRole] = useState('solo'); // solo | host | guest
  const pollRef = useRef(null);
  const finishedRef = useRef(false);
  const screenRef = useRef('setup');

  const lesson = ALPHABET_LESSONS.find((l) => l.id === lessonId) || ALPHABET_LESSONS[0];
  const wordSet = WORD_SETS.find((s) => s.id === wordSetId) || WORD_SETS[0];
  const wordList = wordSet.words;
  const nextWordNo = (Math.max(0, wordList.findIndex((w) => w.word === wordObj.word)) + 1) % Math.max(1, wordList.length);

  useEffect(() => { screenRef.current = screen; }, [screen]);

  const clearPoll = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  };

  useEffect(() => () => clearPoll(), []);

  useEffect(() => {
    if (screen !== 'board') return undefined;
    const t = setInterval(() => {
      // 판이 끝났으면(결과 화면으로 넘어가는 중) 타이머를 더 흘리지 않는다.
      if (finishedRef.current) return;
      setNow(Date.now());
    }, 100);
    return () => clearInterval(t);
  }, [screen]);

  /** 남은 시간 — 끝난 판은 결과에 기록된 시간으로 고정한다(종료 후 타이머가 계속 흐르지 않게) */
  const remaining = finishedRef.current
    ? Math.max(0, limitMs - (result?.ms ?? 0))
    : Math.max(0, limitMs - (now - startedAt));

  const buildRound = useCallback(({ type, lessonItem, lower, word }) => {
    const place = (layout, labels) => {
      const picked = pickSpread(layout, labels.length);
      const map = new Map(picked.map((c, i) => [c.key, labels[i]]));
      return layout.map((c) => ({
        key: c.key,
        left: c.left,
        top: c.top,
        w: c.w,
        h: c.h,
        label: map.get(c.key) || '',
      }));
    };
    if (type === 'word') {
      // 벌집 단어 맞추기 — 판에는 A~Z 26글자가 모두 깔리고, 아이가 직접 스펠링을 찾아 누른다.
      const target = String(word?.word || HONEYCOMB_WORDS[0].word).split('');
      return {
        sequence: target,
        // 긴 단어(UMBRELLA 등)는 글자당 15초를 더 준다 — 최소 60초 보장
        limit: Math.max(GAME_LIMIT_MS.word, target.length * 15000),
        cells: place(buildHexBoard(3).cells, shuffle(ALPHABET)),
      };
    }
    const letters = lessonItem.letters;
    const radius = letters.length > 10 ? 3 : 2;
    return {
      sequence: letters,
      limit: GAME_LIMIT_MS[letters.length > 10 ? 26 : 10],
      cells: place(buildHexBoard(radius).cells, shuffle(letters)),
    };
  }, []);

  const startRound = useCallback((round, opts = {}) => {
    const built = round || buildRound({ type: roundType, lessonItem: lesson, lower: lowercase, word: wordObj });
    finishedRef.current = false;
    setCells(built.cells);
    setSequence(built.sequence);
    setLimitMs(built.limit);
    setStep(0);
    setWrong(0);
    setHintCount(0);
    setDoneCells({});
    setWrongCell('');
    setResult(null);
    if (!opts.keepDuo) setDuoResults([]);
    setStartedAt(Date.now());
    setNow(Date.now());
    setScreen('board');
  }, [buildRound, roundType, lesson, lowercase, wordObj]);

  const finishRound = useCallback((finalWrong) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const ms = Date.now() - startedAt;
    const w = finalWrong === undefined ? wrong : finalWrong;
    const total = sequence.length;
    const accuracy = Math.max(0, Math.round((total / (total + w)) * 100));
    setResult({ ms, wrong: w, accuracy, total });
    setScreen('result');
    // 👥 관제탑 「실제 사람 실시간 활동」 — 허니콤 한 판을 마치고 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
    try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ }
    if (mode === 'duo') {
      setDuoResults((prev) => [...prev, { player: duoPlayer + 1, ms, wrong: w, accuracy }]);
    }
    if (mode === 'online' && room) {
      const patch = netRole === 'host'
        ? { host_ms: ms, host_wrong: w, host_done: true }
        : { guest_ms: ms, guest_wrong: w, guest_done: true };
      updateRoom(room.id, patch).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, wrong, sequence, mode, room, netRole]);

  // 제한 시간 종료
  useEffect(() => {
    if (screen !== 'board') return;
    if (remaining <= 0 && !finishedRef.current) finishRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, screen]);

  const onTap = (cell) => {
    if (screen !== 'board' || finishedRef.current) return;
    if (doneCells[cell.key]) return;
    const expected = sequence[step];
    const say = roundType === 'word' && cell.label === expected && step === sequence.length - 1
      ? wordObj.word
      : cell.label;
    if (String(cell.label).toUpperCase() === String(expected).toUpperCase()) {
      setLastTap(say);
      speakEnglish(String(say), 'en-US');
      const next = step + 1;
      // 같은 글자가 단어에 다시 나오면(APPLE 의 P 두 개) 그 칸은 남겨 둔다.
      const neededLater = sequence.slice(next).some((ch) => String(ch).toUpperCase() === String(cell.label).toUpperCase());
      setDoneCells((prev) => (neededLater ? prev : { ...prev, [cell.key]: true }));
      setWrongCell('');
      setStep(next);
      if (next >= sequence.length) {
        // 마지막 글자 발음이 끝난 뒤 결과로 (아이가 소리를 듣고 끝나도록)
        setTimeout(() => finishRound(wrong), 620);
      }
    } else {
      buzz();
      setWrong((w) => w + 1);
      setWrongCell(cell.key);
      setTimeout(() => setWrongCell((k) => (k === cell.key ? '' : k)), 500);
    }
  };

  /** 단어 모드: 다음 단어로 이어서 (연속 플레이) */
  const nextWord = () => {
    const i = Math.max(0, wordList.findIndex((w) => w.word === wordObj.word));
    const nw = wordList[(i + 1) % Math.max(1, wordList.length)];
    setWordObj(nw);
    setWordIndex((n) => n + 1);
    setResult(null);
    startRound(buildRound({ type: 'word', word: nw }));
  };

  const retry = () => startRound();
  // 화면을 떠나도(헤더의 '홈으로' 등) 내가 만든 온라인 방은 지운다 — 빈 방이 코드를 막지 않게.
  const roomIdRef = useRef('');
  useEffect(() => { roomIdRef.current = room?.id || ''; }, [room?.id]);
  useEffect(() => () => {
    if (roomIdRef.current) removeRoom(roomIdRef.current).catch(() => {});
  }, []);
  const backToSetup = () => {
    clearPoll();
    // 온라인 1:1 방은 한 명이라도 나가면 끝난 방이다 — 문서를 지워 빈 방이 남지 않게 한다.
    // (예전에는 방이 남아 같은 코드로 다시 들어가면 '정원이 가득 찼어요 (2/2)'가 됐다 — 뮤즈 검수 FAIL)
    if (mode === 'online' && room?.id) removeRoom(room.id).catch(() => {});
    setScreen('setup');
    setRoom(null);
    setResult(null);
    setStep(0);
  };

  /* ---------------- 온라인 방 ---------------- */
  const startPoll = (roomId, isHost) => {
    clearPoll();
    pollRef.current = setInterval(async () => {
      try {
        const fresh = await getRoom(roomId);
        if (!fresh) {
          // 상대가 나가면서 방이 지워졌다 — 남은 사람도 로비로 돌아간다(빈 방이 남지 않음)
          clearPoll();
          setRoom(null);
          setScreen('setup');
          setNotice('친구가 방을 나가서 대결이 끝났어요.');
          return;
        }
        setRoom(fresh);
        if (isHost && fresh.guest_name && fresh.status === 'waiting') setNotice('');
        if (fresh.status === 'playing' && screenRef.current === 'lobby') {
          // 상대가 시작 → 게스트도 같은 판으로 시작
          const isWord = fresh.play_mode === 'word';
          const guestWord = isWord ? (HONEYCOMB_WORDS.find((x) => x.word === fresh.word) || wordObj) : wordObj;
          const guestLesson = ALPHABET_LESSONS.find((l) => l.id === fresh.lesson) || lesson;
          const built = buildRound({ type: isWord ? 'word' : 'alphabet', lessonItem: guestLesson, lower: !!fresh.lowercase, word: guestWord });
          setCells(built.cells);
          setSequence(built.sequence);
          setLimitMs(built.limit);
          setStep(0);
          setWrong(0);
          setDoneCells({});
          setResult(null);
          setStartedAt(Date.now());
          setNow(Date.now());
          setScreen('board');
        }
        if (fresh.status === 'playing' && fresh.host_done && fresh.guest_done && screenRef.current === 'result') {
          setResult((prev) => (prev ? { ...prev, online: { host_ms: fresh.host_ms, guest_ms: fresh.guest_ms, host_wrong: fresh.host_wrong, guest_wrong: fresh.guest_wrong, host_name: fresh.host_name, guest_name: fresh.guest_name } } : prev));
        }
      } catch (e) { /* 폴링 실패는 무시하고 다음 주기에 재시도 */ }
    }, 1500);
  };

  const createOnlineRoom = async () => {
    setBusy(true);
    setNotice('');
    try {
      await purgeStaleRooms(); // 탭을 닫아 남은 옛 방을 먼저 치운다
      const created = await createRoom({
        lesson: roundType === 'word' ? wordObj.word : lessonId,
        playMode: roundType,
        lowercase,
        word: roundType === 'word' ? wordObj.word : '',
        hostName: playerName.trim() || '플레이어 1',
      });
      setRoom(created);
      setRoomCode(created.code);
      setNetRole('host');
      setScreen('lobby');
      startPoll(created.id, true);
    } catch (e) {
      setNotice('방을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  const joinOnlineRoom = async () => {
    if (joinCode.trim().length !== 4) { setNotice('방 코드 4자리를 입력해 주세요.'); return; }
    setBusy(true);
    setNotice('');
    try {
      const found = await findRoomByCode(joinCode);
      if (!found) { setNotice('그 코드의 방을 찾지 못했어요. 코드를 다시 확인해 주세요.'); setBusy(false); return; }
      if (found.guest_name) { setNotice('이미 친구가 들어온 방이에요.'); setBusy(false); return; }
      if (found.status !== 'waiting') { setNotice('이미 시작된 방이에요.'); setBusy(false); return; }
      await updateRoom(found.id, { guest_name: playerName.trim() || '플레이어 2' });
      setRoom({ ...found, guest_name: playerName.trim() || '플레이어 2' });
      setRoomCode(found.code);
      setNetRole('guest');
      // 방 설정과 같은 판으로 플레이한다 (호스트가 고른 코스·단어)
      setRoundType(found.play_mode === 'word' ? 'word' : 'alphabet');
      setLowercase(!!found.lowercase);
      if (found.play_mode === 'word') {
        const w = HONEYCOMB_WORDS.find((x) => x.word === found.word);
        if (w) setWordObj(w);
      } else if (found.lesson && ALPHABET_LESSONS.some((l) => l.id === found.lesson)) {
        setLessonId(found.lesson);
      }
      setScreen('lobby');
      startPoll(found.id, false);
    } catch (e) {
      setNotice('방에 들어가지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  const hostStartOnline = async () => {
    if (!room) return;
    const nowIso = new Date().toISOString();
    await updateRoom(room.id, { status: 'playing', started_at: nowIso }).catch(() => {});
    setRoom((r) => ({ ...r, status: 'playing', started_at: nowIso }));
    startRound();
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(roomCode);
      setTimeout(() => setCopied(''), 1500);
    } catch (e) {
      setNotice('복사가 막혔어요. 코드를 직접 알려 주세요.');
    }
  };

  /* ---------------- 화면 ---------------- */
  const cellStyle = (cell, index) => {
    const isDone = doneCells[cell.key];
    const isWrong = wrongCell === cell.key;
    const isNext = roundType !== 'word' && !isDone && String(cell.label).toUpperCase() === String(sequence[step] || '').toUpperCase();
    return {
      left: `${cell.left}%`,
      top: `${cell.top}%`,
      width: `${cell.w}%`,
      height: `${cell.h}%`,
      transform: 'translate(-50%, -50%)',
      animationDelay: `${(index % 7) * 40}ms`,
      zIndex: isDone ? 5 : 2,
      ...(isNext ? { boxShadow: '0 0 0 3px rgba(250,204,21,0.85), 0 0 24px rgba(250,204,21,0.45)' } : {}),
      ...(isWrong ? { filter: 'drop-shadow(0 0 12px rgba(244,63,94,0.9))' } : {}),
    };
  };

  const nextLabel = sequence[step] ? letterLabel(sequence[step], lowercase && roundType === 'alphabet') : '';

  return (
    <div className="w-full" data-testid="honeycomb-game">
      <style>{`
        @keyframes hc-pop { from { opacity: 0; transform: translate(-50%,-50%) scale(.55) rotate(6deg); } to { opacity: 1; transform: translate(-50%,-50%) scale(1) rotate(0); } }
        .hc-cell { animation: hc-pop .35s ease both; }
        @keyframes hc-shake { 10%,90% { transform: translate(-50%,-50%) translateX(-2px); } 30%,70% { transform: translate(-50%,-50%) translateX(2px); } 50% { transform: translate(-50%,-50%) translateX(-1px); } }
        .hc-wrong { animation: hc-shake .4s ease; }
      `}</style>

      {tutOpen && <GameTutorialOverlay gameKey="HONEYCOMB" open={tutOpen} onClose={() => setTutOpen(false)} />}
      {screen === 'setup' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#0b1020] p-5 text-white shadow-[0_20px_60px_-30px_rgba(30,64,175,0.8)] ring-1 ring-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-sky-300">
                  <Zap className="h-3.5 w-3.5" /> HONEYCOMB ALPHABET BATTLE
                </p>
                <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">벌집 알파벳 1:1 대결</h2>
                <button
                  type="button"
                  data-testid="tutorial-help-btn"
                  aria-label={tutorialUi('help', hcLang)}
                  onClick={() => setTutOpen(true)}
                  className="mt-1 rounded-full border border-amber-300/60 bg-amber-400/15 px-3 py-0.5 text-[11.5px] font-extrabold text-amber-200 hover:bg-amber-400/25"
                >
                  ? {tutorialUi('help', hcLang)}
                </button>
                <p className="mt-1 text-xs leading-relaxed text-white/60">
                  원형 판에 흩어진 벌집 조각을 순서대로 톡톡! 기본은 A~Z 26칸이고, 누를 때마다 원어민 발음이 나요.
                </p>
              </div>
              <div className="relative h-24 w-24 shrink-0 sm:h-28 sm:w-28">
                {buildHexBoard(2).cells.map((c, i) => (
                  <span
                    key={c.key}
                    className="absolute flex items-center justify-center text-[13px] font-black"
                    style={{
                      left: `${c.left}%`, top: `${c.top}%`,
                      width: `${c.w * 1.55}%`, height: `${c.h * 1.55}%`, transform: 'translate(-50%,-50%)',
                      clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                      background: i < 5 ? 'linear-gradient(160deg,#f472b6,#a855f7)' : 'rgba(255,255,255,0.14)',
                      color: i < 5 ? '#fff' : 'rgba(255,255,255,0.55)',
                    }}
                  >
                    {i < 5 ? ['A', 'P', 'P', 'L', 'E'][i] : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 게임 종류 — 1) A~Z 알파벳 순서 / 2) 벌집 단어 맞추기 */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-500">① 게임 종류</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRoundType('alphabet')}
                data-testid="hc-type-alphabet"
                className={`relative rounded-2xl border-2 p-3 text-left transition ${
                  roundType === 'alphabet' ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 bg-white hover:border-indigo-200'
                }`}
              >
                <span className={`absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                  roundType === 'alphabet' ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                }`}>1</span>
                <p className="text-sm font-extrabold text-slate-900">A~Z 알파벳 순서</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">26칸 벌집을 A부터 Z까지</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoundType('word');
                  // 지금 고른 단어가 그 단계 목록에 없으면 그 단계 첫 단어로 맞춘다.
                  if (!wordSet.words.some((w) => w.word === wordObj.word)) {
                    setWordObj(wordSet.words[0]);
                    setWordIndex(0);
                  }
                }}
                data-testid="hc-type-word"
                className={`relative rounded-2xl border-2 p-3 text-left transition ${
                  roundType === 'word' ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 bg-white hover:border-indigo-200'
                }`}
              >
                <span className={`absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                  roundType === 'word' ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                }`}>2</span>
                <p className="text-sm font-extrabold text-slate-900">벌집 단어 맞추기</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">그림 보고 스펠링 직접 찾기</p>
              </button>
            </div>
          </div>

          {/* 대결 방식 */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-500">② 대결 방식</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {MODES.map(({ id, label, icon: Icon, desc }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  data-testid={`hc-mode-${id}`}
                  className={`rounded-2xl border-2 p-3 text-left transition ${
                    mode === id ? 'border-indigo-500 bg-indigo-50/60' : 'border-slate-200 bg-white hover:border-indigo-200'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${mode === id ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <p className="mt-1 text-sm font-bold text-slate-900">{label}</p>
                  <p className="text-[11px] text-slate-500">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 학습 내용 */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-500">
              ③ {roundType === 'word' ? '단어 단계' : '학습 내용'}
            </p>
            {roundType === 'alphabet' ? (
              <div className="flex flex-wrap gap-1.5">
                {ALPHABET_LESSONS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLessonId(l.id)}
                    data-testid={`hc-lesson-${l.id}`}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                      lessonId === l.id
                        ? 'bg-slate-900 text-white ring-slate-900'
                        : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {l.label}
                    {l.id === DEFAULT_LESSON_ID ? <span className="ml-1 text-[10px] font-black text-indigo-500">26칸</span> : null}
                  </button>
                ))}
                <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-500">
                  <input type="checkbox" checked={lowercase} onChange={(e) => setLowercase(e.target.checked)} className="h-3.5 w-3.5 accent-indigo-600" />
                  소문자로 연습 (a b c …)
                </label>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {WORD_SETS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setWordSetId(s.id);
                        setWordObj(s.words[0]);
                        setWordIndex(0);
                      }}
                      data-testid={`hc-wordset-${s.id}`}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                        wordSetId === s.id
                          ? 'bg-slate-900 text-white ring-slate-900'
                          : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {s.label} <span className={`text-[10px] ${wordSetId === s.id ? 'text-white/60' : 'text-slate-400'}`}>{s.desc}</span>
                    </button>
                  ))}
                </div>
                <div className="flex max-h-[92px] flex-wrap gap-1.5 overflow-y-auto pr-1">
                  {wordSet.words.map((w) => (
                    <button
                      key={w.word}
                      type="button"
                      onClick={() => { setWordObj(w); setWordIndex(Math.max(0, wordSet.words.findIndex((x) => x.word === w.word))); }}
                      className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                        wordObj.word === w.word ? 'bg-indigo-50 text-indigo-700 ring-indigo-300' : 'bg-white text-slate-600 ring-slate-200'
                      }`}
                    >
                      <span className="text-sm">{w.emoji}</span> {w.ko}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  한 단어를 끝내면 결과에서 <b className="text-slate-600">다음 단어</b>를 눌러 목록을 이어서 풀 수 있어요.
                </p>
              </div>
            )}
          </div>

          {/* 이름 + 시작 */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-500">④ 내 이름</label>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.slice(0, 12))}
              data-testid="hc-name"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400"
              placeholder="이름 또는 닉네임"
            />
          </div>

          {mode === 'online' ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={createOnlineRoom}
                disabled={busy}
                data-testid="hc-create-room"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-200 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />} 방 만들기 (코드로 친구 초대)
              </button>
              <div className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 4))}
                  data-testid="hc-join-code"
                  placeholder="친구에게 받은 4자리 코드"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-black tracking-[0.3em] outline-none focus:border-indigo-400"
                />
                <button
                  type="button"
                  onClick={joinOnlineRoom}
                  disabled={busy}
                  data-testid="hc-join-room"
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  입장
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => startRound()}
              data-testid="hc-start"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-200"
            >
              <Play className="h-4 w-4" /> 대결 시작
            </button>
          )}
          {notice && <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600"><AlertCircle className="h-3.5 w-3.5" />{notice}</p>}
          <p className="text-[11px] text-slate-400">
            {variant === 'guest' && academyName ? `${academyName} 체험 · ` : ''}
            유치원·초등 눈높이에 맞춘 순서 찾기 게임입니다. 기본 A~Z 26칸 한 판은 약 90초, 서버 비용은 0원(브라우저 음성)입니다.
          </p>
        </div>
      )}

      {(screen === 'lobby') && (
        <div className="rounded-3xl bg-[#0b1020] p-6 text-center text-white ring-1 ring-white/10" data-testid="hc-lobby">
          <p className="text-[11px] font-bold tracking-wider text-sky-300">ONLINE 1:1 ROOM</p>
          <h2 className="mt-1 text-lg font-extrabold">방 코드</h2>
          <p className="mt-3 text-4xl font-black tracking-[0.35em] text-white" data-testid="hc-room-code">{roomCode}</p>
          <button type="button" onClick={copyCode} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? '복사됨' : '코드 복사'}
          </button>
          <div className="mt-4 space-y-1 text-xs text-white/60">
            <p>호스트: <b className="text-white">{room?.host_name || playerName}</b></p>
            <p>친구: <b className="text-white">{room?.guest_name || '아직 입장 전…'}</b></p>
          </div>
          {room?.guest_name ? (
            <button
              type="button"
              onClick={hostStartOnline}
              data-testid="hc-room-start"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-extrabold text-white"
            >
              <Play className="h-4 w-4" /> 대결 시작
            </button>
          ) : (
            <p className="mt-4 flex items-center justify-center gap-1 text-xs text-white/50"><Loader2 className="h-3.5 w-3.5 animate-spin" /> 친구가 코드를 입력하면 시작할 수 있어요</p>
          )}
        </div>
      )}

      {screen === 'board' && (
        <div className="space-y-3">
          <div className="rounded-3xl bg-[#0b1020] p-3 text-white ring-1 ring-white/10 sm:p-4">
            {/* 상단 타이머 + 진행 */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-black/40 px-3 py-1.5 ring-1 ring-white/10">
                <Timer className={`h-4 w-4 ${remaining < 10000 ? 'text-rose-400' : 'text-sky-300'}`} />
                <span className={`font-mono text-lg font-black tabular-nums ${remaining < 10000 ? 'text-rose-400' : 'text-white'}`} data-testid="hc-timer">
                  {formatClock(remaining)}
                </span>
              </div>
              <div className="min-w-0 text-center">
                <p className="text-[10px] font-bold tracking-wider text-white/40">NOW</p>
                <p className="text-xl font-black text-amber-300" data-testid="hc-next">
                  {roundType === 'word' ? (step >= sequence.length ? '끝' : '· ? ·') : (nextLabel || '끝')}
                </p>
              </div>
              <div className="rounded-xl bg-black/40 px-3 py-1.5 text-right ring-1 ring-white/10">
                <p className="text-[10px] font-bold text-white/40">진행</p>
                <p className="font-mono text-sm font-black" data-testid="hc-progress">{step}/{sequence.length}</p>
              </div>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-fuchsia-500 transition-all" style={{ width: `${(step / Math.max(1, sequence.length)) * 100}%` }} />
            </div>

            {roundType === 'word' && (
              <div className="mt-2 rounded-2xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
                <div className="flex items-center justify-center gap-3">
                  <span className="text-3xl leading-none" data-testid="hc-word-emoji">{wordObj.emoji}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white">
                      {wordObj.ko}{' '}
                      <span className="text-[11px] font-bold text-white/40" data-testid="hc-word-progress">
                        {step}/{sequence.length}글자 · {wordIndex + 1}번째 단어
                      </span>
                    </p>
                    {/* 정답 스펠링은 가리고 빈칸으로만 — 힌트를 쓰면 한 글자씩 열린다 */}
                    <p className="mt-0.5 font-mono text-base font-black tracking-[0.35em] text-amber-300" data-testid="hc-blanks">
                      {sequence.map((ch, i) => (i < step || i < hintCount ? ch : '_')).join(' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHintCount((n) => Math.max(n, step + 1))}
                    data-testid="hc-hint"
                    disabled={step >= sequence.length}
                    className="ml-auto shrink-0 rounded-xl bg-amber-400/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 ring-1 ring-inset ring-amber-300/30 disabled:opacity-40"
                  >
                    💡 힌트
                  </button>
                </div>
              </div>
            )}

            {/* 판 */}
            <div className="relative mx-auto mt-3 aspect-square w-full max-w-[520px]" data-testid="hc-board">
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-sky-500/20 to-indigo-900/30 ring-1 ring-white/10" />
              <div className="absolute inset-[3%] rounded-full border border-white/10" />
              {cells.map((cell, i) => {
                const blank = !cell.label;
                const isDone = !!doneCells[cell.key];
                const isWrong = wrongCell === cell.key;
                const isNext = roundType !== 'word' && !blank && !isDone && String(cell.label).toUpperCase() === String(sequence[step] || '').toUpperCase();
                if (blank) {
                  return (
                    <span
                      key={cell.key}
                      aria-hidden="true"
                      className="hc-cell absolute"
                      style={{
                        left: `${cell.left}%`,
                        top: `${cell.top}%`,
                        width: `${cell.w}%`,
                        height: `${cell.h}%`,
                        transform: 'translate(-50%, -50%)',
                        clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                        background: 'rgba(255,255,255,0.05)',
                        animationDelay: `${(i % 7) * 40}ms`,
                      }}
                    />
                  );
                }
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => onTap(cell)}
                    data-testid={`hc-cell-${cell.label}`}
                    data-hc-label={cell.label}
                    data-done={isDone ? '1' : '0'}
                    className={`hc-cell absolute flex items-center justify-center font-black transition-colors ${
                      isDone
                        ? 'text-white'
                        : isNext
                          ? 'text-slate-900'
                          : 'text-slate-700 hover:text-slate-900'
                    } ${isWrong ? 'hc-wrong' : ''}`}
                    style={{
                      ...cellStyle(cell, i),
                      clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                      background: isDone
                        ? 'linear-gradient(160deg,#f472b6,#a855f7)'
                        : isNext
                          ? 'linear-gradient(160deg,#fde68a,#fca5a5)'
                          : 'linear-gradient(160deg, rgba(255,255,255,0.95), rgba(226,232,240,0.85))',
                      fontSize: cells.length > 15 ? 'clamp(14px, 4.2vw, 24px)' : 'clamp(18px, 5.4vw, 32px)',
                    }}
                  >
                    {letterLabel(cell.label, lowercase && roundType === 'alphabet')}
                  </button>
                );
              })}

            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-white/50">
              <span>실수 <b className="text-rose-300">{wrong}</b></span>
              <span className="flex items-center gap-1"><Volume2 className="h-3.5 w-3.5" /> {lastTap ? `“${lastTap}”` : '발음 재생 중'}</span>
              <button type="button" onClick={backToSetup} className="inline-flex items-center gap-1 text-white/60 hover:text-white">
                <ArrowLeft className="h-3.5 w-3.5" /> 그만하기
              </button>
            </div>
          </div>
          {mode === 'online' && room && (
            <p className="text-center text-[11px] font-semibold text-slate-500">방 {room.code} · {room.host_name} vs {room.guest_name || '친구'}</p>
          )}
        </div>
      )}

      {screen === 'result' && result && (
        <div className="rounded-3xl bg-[#0b1020] p-6 text-center text-white ring-1 ring-white/10" data-testid="hc-result">
          <Trophy className="mx-auto h-10 w-10 text-amber-300" />
          {roundType === 'word' ? (
            <>
              <p className="mt-2 text-4xl leading-none" data-testid="hc-result-emoji">{wordObj.emoji}</p>
              <h2 className="mt-2 text-xl font-extrabold">단어 완성! <span className="font-mono text-amber-300" data-testid="hc-result-word">{wordObj.word}</span></h2>
              <p className="mt-0.5 text-xs text-white/50">{wordObj.ko}</p>
            </>
          ) : (
            <h2 className="mt-2 text-xl font-extrabold" data-testid="hc-result-title">
              {mode === 'duo' && duoPlayer === 0
                ? '1P 기록 완료!'
                : mode === 'online'
                  ? '내 기록 완료!'
                  : `${result.total}칸 완주!`}
            </h2>
          )}
          <p className="mt-1 text-3xl font-black tabular-nums">{formatClock(result.ms)}</p>
          <p className="mt-1 text-xs text-white/60">
            {roundType === 'alphabet' ? `${result.total}칸 · ` : ''}실수 {result.wrong} · 정확도 {result.accuracy}%
          </p>

          {mode === 'duo' && duoPlayer === 0 && (
            <button
              type="button"
              onClick={() => { setDuoPlayer(1); startRound(null, { keepDuo: true }); }}
              data-testid="hc-duo-next"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-sm font-extrabold"
            >
              <Users className="h-4 w-4" /> 2P 차례로 넘기기
            </button>
          )}

          {mode === 'duo' && duoPlayer === 1 && duoResults.length >= 2 && (
            <div className="mt-4 rounded-2xl bg-white/5 p-3 text-left text-xs ring-1 ring-white/10">
              {duoResults.map((r) => (
                <p key={r.player} className={`flex justify-between py-0.5 ${duoResults.length === 2 ? '' : ''}`}>
                  <span>{r.player}P</span>
                  <span className="font-mono">{formatClock(r.ms)} · 실수 {r.wrong}</span>
                </p>
              ))}
              <p className="mt-1 flex items-center justify-center gap-1 border-t border-white/10 pt-1.5 text-sm font-extrabold text-amber-300">
                <Crown className="h-4 w-4" />
                {duoResults[0].ms === duoResults[1].ms
                  ? '무승부!'
                  : `${duoResults[0].ms < duoResults[1].ms ? '1P' : '2P'} 승리!`}
              </p>
            </div>
          )}

          {mode === 'online' && (
            <div className="mt-4 rounded-2xl bg-white/5 p-3 text-left text-xs ring-1 ring-white/10" data-testid="hc-online-result">
              <p className="flex justify-between py-0.5"><span>나</span><span className="font-mono">{formatClock(result.ms)} · 실수 {result.wrong}</span></p>
              {result.online ? (
                <>
                  <p className="flex justify-between py-0.5"><span>친구 ({result.online.guest_name || result.online.host_name})</span><span className="font-mono">{formatClock(result.online.guest_ms ?? result.online.host_ms)} · 실수 {result.online.guest_wrong ?? result.online.host_wrong}</span></p>
                  <p className="mt-1 border-t border-white/10 pt-1.5 text-center text-sm font-extrabold text-amber-300">
                    {result.online.host_ms === result.online.guest_ms ? '무승부!' : (result.online.host_ms < result.online.guest_ms ? `${result.online.host_name} 승리!` : `${result.online.guest_name} 승리!`)}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-center text-[11px] text-white/50">친구 기록을 기다리는 중…</p>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {roundType === 'word' && mode === 'solo' && (
              <button
                type="button"
                onClick={nextWord}
                data-testid="hc-next-word"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-xs font-extrabold"
              >
                다음 단어 ({nextWordNo + 1}번째) <Play className="h-3.5 w-3.5" />
              </button>
            )}
            <button type="button" onClick={backToSetup} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold ring-1 ring-inset ring-white/15 hover:bg-white/15">
              <ArrowLeft className="h-3.5 w-3.5" /> 모드 바꾸기
            </button>
            <button type="button" onClick={retry} data-testid="hc-retry" className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-extrabold">
              <RotateCcw className="h-3.5 w-3.5" /> 다시 하기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
