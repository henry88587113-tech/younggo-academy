import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Check, Copy, DoorOpen, Footprints, KeyRound,
  Loader2, Lock, LogOut, Play, Radio, RotateCcw, ShieldQuestion, Sparkles, Timer, Trophy,
  Users, User, Wifi, X, Crown, AlertCircle, Compass,
} from 'lucide-react';
import {
  ESCAPE_COURSES, buildEscapeLevel, canWalk, stepOf, doorAt, dirFromKey,
  formatEscapeClock, formatEscapeKorean, nextStepToward, sortEscapePlayers,
} from '@/lib/escapeMaze';
import {
  buildEscapeQuizPool, buildEscapeSetDeck, drawBossMission, drawEscapeQuiz, drawMissionQuestion,
  escapeMissionPlan, escapeQuizBreakdown, missionKindForDoor,
} from '@/lib/escapeQuiz';
import { getQuestionSet, listQuestionSets, setItemCount } from '@/lib/questionSets';
import { trackLiveActivity } from '@/lib/liveActivityTracker';
import {
  MISSION_BOSS, MISSION_CHOICE, MISSION_ORDER, MISSION_TYPING,
  bossProgress, isMissionCorrect, missionSeconds,
} from '@/lib/escapeMissions';
import {
  ESCAPE_MAX_PLAYERS, activeEscapePlayers, clearEscapeProgress, createEscapeRoom, finishEscapePlayer,
  getEscapePid, getEscapeRoom, joinEscapeRoom, leaveEscapeRoom, loadEscapeProgress,
  normalizeEscapeCode, purgeStaleEscapeRooms, saveEscapeProgress, setEscapeWatch, startEscapeRoom,
  touchEscapePresence,
  updateEscapeProgress, clearSoloEscape, loadSoloEscape, saveSoloEscape, closeEscapeRoom,
} from '@/lib/escapeRooms';
import { isFirestore } from '@/api/firestoreDb';
import EscapeMazeCanvas from '@/components/escape/EscapeMazeCanvas';
import EscapeStatusBoard from '@/components/escape/EscapeStatusBoard';
import PictureCard from '@/components/game/PictureCard';
import { useTypingFocusGate } from '@/lib/typingFocus';
import { useEscapeFocusMode } from '@/lib/escapeFocus';
import { fireEscapeConfetti } from '@/lib/confetti';
import { escape_saveRecord } from '@/lib/ranking';
import { recordWrongAnswers, pushWrongAnswersRemote } from '@/lib/wrongAnswerNotebook';
import { useStudentPlayOptional } from '@/contexts/StudentPlayContext';
import { useKLang } from '@/lib/koreanI18n.jsx';
import GameTutorialOverlay from '@/components/tutorial/GameTutorialOverlay';
import { shouldAutoShowTutorial, tutorialUi } from '@/lib/gameTutorials';

const SCORE_CORRECT = 100;
const SCORE_WRONG = -25;
const NAME_KEY = 'playon_escape_name_v1';

/** 내 닉네임 — 대기실을 새로고침해도 '학생'으로 바뀌지 않도록 브라우저에 남긴다. */
function loadEscapeName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
}
function saveEscapeName(name) {
  try {
    const v = String(name || '').trim().slice(0, 16);
    if (v) localStorage.setItem(NAME_KEY, v);
  } catch (e) { /* 저장소를 못 써도 게임은 된다 */ }
}
const WRONG_LOCK_MS = 1500; // 오답 시 문 잠금 1.5초 — 오답 피드백 창이 닫히는 시간과 같게 맞춰 바로 다시 도전할 수 있다
const STEP_GAP_MS = 55; // 한 칸 이동 사이 간격 (짧을수록 빠르게 걷는다)
const HOLD_GAP_MS = 80; // 누르고 있는 동안 자동으로 걷는 간격
const BEST_KEY = 'playon_escape_best_v1';

const MODES = [
  { id: 'solo', label: '혼자 연습', icon: User, desc: '로그인 없이 바로' },
  { id: 'duel', label: '1:1 대결', icon: Users, desc: '방 코드로 둘이 레이스' },
  { id: 'class', label: '학원 단체', icon: Wifi, desc: '방 코드 하나로 최대 30명' },
];

function buzz() {
  try {
    if (navigator.vibrate) navigator.vibrate(30);
  } catch (e) { /* noop */ }
}

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}

/** 방탈출 문제 → 플레이온 공통 오답노트 항목 (게임 구분: 미로 방탈출) */
function escapeWrongItem(q, choice) {
  const mine = Array.isArray(choice) ? choice.join(' ') : String(choice ?? '');
  return {
    key: q.id || q.prompt,
    gameType: 'ESCAPE',
    emoji: '🚪',
    prompt: q.prompt || '',
    userAnswer: mine.trim() || '(무응답)',
    correct: String(q.answer ?? ''),
    explanation: q.explanation || q.why || '',
    choices: Array.isArray(q.options) ? q.options : [],
    image: q.image || '',
  };
}

/**
 * 이번 판 응답 기록 → 결과 화면 오답지.
 *  · 같은 문제를 여러 번 풀었으면(오답 뒤 재도전) 하나로 묶고, 한 번이라도 틀렸으면 '틀린 문제'에 둔다.
 */
function buildEscapeSheet(log) {
  const map = new Map();
  for (const row of log || []) {
    const key = `${String(row.prompt || '')}::${String(row.answer || '')}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {
        ...row,
        attempts: 1,
        everWrong: !row.correct,
        wrongAnswer: row.correct ? '' : row.myAnswer,
        laterCorrect: false,
      });
    } else {
      prev.attempts += 1;
      if (!row.correct) {
        prev.everWrong = true;
        if (!prev.wrongAnswer) prev.wrongAnswer = row.myAnswer;
      } else if (prev.everWrong) {
        prev.laterCorrect = true;
      }
      prev.myAnswer = row.myAnswer;
    }
  }
  const all = [...map.values()];
  return {
    wrong: all.filter((r) => r.everWrong),
    correct: all.filter((r) => !r.everWrong),
  };
}

function saveBest(course, ms) {
  try {
    const best = loadBest();
    if (!best[course] || ms < best[course]) {
      best[course] = ms;
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
      return true;
    }
  } catch (e) { /* noop */ }
  return false;
}

/**
 * EscapeGame — 미로 방탈출 영어 퀴즈 (혼자 · 1:1 · 학원 단체)
 *
 * · 내 아바타로 미로를 걸어 잠긴 문(🔒)에 닿으면 플레이온 문제은행 4지선다 문제가 열린다.
 *   정답 = 열쇠 획득 + 문 열림 + 100점 / 오답 = 1.5초 문 잠금 + 25점 감점.
 * · 방장은 인원수(2~30명)와 코스(초등·중등·고등·수능)를 정해 방 코드를 발급하고,
 *   대기실에서 인원이 모이면 '시작' → 모두 3·2·1 카운트다운 뒤 각자 미로에서 동시 출발.
 * · 선생님(방장이 관전만 하는 경우) 화면은 2분할: 오른쪽 전체 현황판 + 왼쪽 학생 미로 생중계.
 */
export default function EscapeGame({
  variant = 'guest',
  academyName = '',
  initialJoinCode = '',
  // 학원 포털(학생·원장)에서 열면 그 학원이 올린 문제 세트를 고를 수 있다. (2026-12-16)
  academyId = '',
  initialSetId = '',
}) {
  const myPid = useMemo(() => getEscapePid(), []);
  // 학생 포털이면 오답을 학원 선생님 화면(학생 오답노트)에도 남긴다 — 공개 체험(guest)에서는 null
  const studentPlay = useStudentPlayOptional();
  const studentPlayRef = useRef(studentPlay);
  studentPlayRef.current = studentPlay;
  const roomLinkOf = (code) => {
    if (!code) return '';
    const { origin, pathname } = window.location;
    return `${origin}${pathname}#/escape?room=${code}`;
  };
  const [screen, setScreen] = useState('setup'); // setup | lobby | play | result | watch
  // 게임 집중 모드(2026-12-28) — 플레이 중에는 사이트 헤더·플로팅 버튼을 덮고 화면을 딱 고정한다.
  useEscapeFocusMode(screen === 'play');
  const screenRef = useRef('setup');
  const [mode, setMode] = useState(initialJoinCode ? 'class' : 'solo');
  const [course, setCourse] = useState('중등');
  // 문제 소스 — basic: 플레이온 문제은행 / set: 학원이 올린 문제 (기본 문제)
  const [sourceMode, setSourceMode] = useState(initialSetId ? 'set' : 'bank');
  const [activeSet, setActiveSet] = useState(null);
  const [setOptions, setSetOptions] = useState([]);
  const [setCodeInput, setSetCodeInput] = useState('');
  const [setError, setSetError] = useState('');
  // 방 만들기·입장 링크가 ?set= 을 함께 들고 다닌다 (학생에게 같은 문제로 뛰게 하려고)
  const [setId, setSetId] = useState(initialSetId || '');
  const [nickname, setNickname] = useState(() => loadEscapeName() || (variant === 'student' ? '학생' : '학생 1'));
  const [capacity, setCapacity] = useState(30);
  const [teacherWatch, setTeacherWatch] = useState(mode === 'class');
  const [joinCode, setJoinCode] = useState(initialJoinCode ? String(initialJoinCode).toUpperCase().slice(0, 6) : '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  // 🔑 방탈랭킹 저장 상태 — 학생 포털에서 탈출 완주하면 방탈출 전용 기록으로 저장한다
  const [rankSave, setRankSave] = useState(null); // null | {status:'saving'|'saved'|'error', rank, best_ms, escape_count}
  // 방이 닫혔을 때 학생 화면에 띄우는 종료 안내(모달)
  const [closedNotice, setClosedNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [best, setBest] = useState(() => loadBest());
  // 🎮 미로 방탈출 튜토리얼 — 이 브라우저에서 처음 열 때 1번 자동([?] 로 다시보기). 초대 코드로 바로 들어온 대결 참가는 자동 OFF
  const { lang: uiLang } = useKLang();
  const [tutOpen, setTutOpen] = useState(false);
  useEffect(() => {
    if (initialJoinCode) return;
    if (shouldAutoShowTutorial({ gameKey: 'ESCAPE' })) setTutOpen(true);
  }, [initialJoinCode]);

  const [room, setRoom] = useState(null);
  const roomRef = useRef(null);
  const [level, setLevel] = useState(null);
  const levelRef = useRef(null);
  // (예전 시계 보정값 skewMs 는 폐기 — 새로고침 카운트다운 재시작의 원인이었다)

  /* 다른 참가자의 실시간 위치 — 미로 위에 다른 색 마커 + 닉네임으로만 그린다.
     내 위치·열린 문·점수는 내 것만 쓰므로 상대 기록과 섞이지 않는다. */
  const [peers, setPeers] = useState([]);
  const peersListRef = useRef([]);
  useEffect(() => {
    const list = (room?.players || [])
      .filter((p) => !p.left && p.pid !== myPid)
      .map((p) => ({
        pid: p.pid,
        name: p.name,
        px: Number(p.px) || 0,
        py: Number(p.py) || 0,
        escaped: Number(p.escaped_ms) > 0,
      }));
    peersListRef.current = list;
    setPeers(list);
  }, [room, myPid]);

  const [pos, setPos] = useState({ x: 0, y: 0 });
  const posRef = useRef({ x: 0, y: 0 });
  const [openIds, setOpenIds] = useState([]);
  const openRef = useRef(new Set());
  const [doorsDone, setDoorsDone] = useState(0);
  const doorsRef = useRef(0);
  const [correct, setCorrect] = useState(0);
  const correctRef = useRef(0);
  const [wrong, setWrong] = useState(0);
  const wrongRef = useRef(0);
  const [quiz, setQuiz] = useState(null);
  const quizRef = useRef(null);
  const [cooldowns, setCooldowns] = useState({});
  const cooldownRef = useRef({});
  const [wrongFlash, setWrongFlash] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [startAtLocal, setStartAtLocal] = useState(0);
  const startRef = useRef(0);
  const [finished, setFinished] = useState(null);
  const finishedRef = useRef(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [showRank, setShowRank] = useState(false);
  const [canvasSize, setCanvasSize] = useState(340);
  const canvasWrapRef = useRef(null);
  const [sheetOpen, setSheetOpen] = useState(false); // 결과 화면 '오답지' 펼침
  // 이번 판 응답 기록 — 결과 화면 오답지 + 오답노트 저장에 쓴다
  const answersLogRef = useRef([]);
  const [answersLog, setAnswersLog] = useState([]);
  const [watchPid, setWatchPid] = useState('');
  const watchPidRef = useRef('');
  const lastStepRef = useRef(0);
  const lastSyncRef = useRef(0);
  const lastSigRef = useRef('');
  const usedIdsRef = useRef(new Set());
  const deckRef = useRef([]);
  const holdRef = useRef(null);

  /** 이번 판 응답 한 건을 오답지 기록에 남긴다(맞힘·틀림 모두) */
  const logAnswer = useCallback((st, choice, ok) => {
    const q = st?.q;
    if (!q) return;
    const mine = Array.isArray(choice) ? choice.join(' ') : String(choice ?? '');
    const entry = {
      doorId: st.doorId,
      step: st.step || 0,
      type: q.type || 'choice',
      prompt: q.prompt || '',
      myAnswer: mine,
      answer: String(q.answer ?? ''),
      explanation: q.explanation || q.why || '',
      correct: !!ok,
      choices: Array.isArray(q.options) ? q.options : [],
      image: q.image || '',
      at: Date.now(),
    };
    const next = [...answersLogRef.current, entry].slice(-160);
    answersLogRef.current = next;
    setAnswersLog(next);
  }, []);

  /** 틀린 문제를 플레이온 공통 오답노트(ts-fsrs 복습 · 마이페이지)에 저장한다 — 모든 모드에서 */
  const recordEscapeWrong = useCallback((q, choice) => {
    if (!q) return;
    const item = escapeWrongItem(q, choice);
    try { recordWrongAnswers('ESCAPE', [item]); } catch (e) { /* 오답노트 저장 실패해도 게임은 계속 */ }
    const sp = studentPlayRef.current;
    const academy = academyId || sp?.academy_id || '';
    if (academy && sp?.student_id) {
      pushWrongAnswersRemote({
        academyId: academy,
        studentId: sp.student_id,
        studentName: sp.student_name,
        className: sp.class_name,
        gameCode: 'ESCAPE',
        items: [item],
      }).catch(() => {});
    }
  }, [academyId]);

  /* 시간이 지나면 사라져야 하는 안내(문 잠금) — 같은 문구일 때만 스스로 지운다. */
  const noticeTimerRef = useRef(0);
  const flashNotice = useCallback((text, ms = 0) => {
    setNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = 0;
    if (ms > 0) {
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice((cur) => (cur === text ? '' : cur));
        noticeTimerRef.current = 0;
      }, ms);
    }
  }, []);
  useEffect(() => () => { if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current); }, []);

  /** 학원이 올린 문제 → 방탈출 문항(4지선다·타이핑·문장 나열) */
  const setSource = useMemo(
    () => (activeSet ? buildEscapeSetDeck(activeSet.items || []) : null),
    [activeSet]
  );
  const deck = useMemo(
    () => (setSource && setSource.choice.length ? setSource.choice : buildEscapeQuizPool(course)),
    [course, setSource]
  );
  useEffect(() => { deckRef.current = deck; }, [deck]);

  /** 세트 하나 불러오기 — 링크(?set=) · 방에 적힌 set_id · 목록에서 고르기 모두 이 길로 들어온다 */
  const loadSetById = useCallback(async (id) => {
    const clean = String(id || '').trim();
    if (!clean) return;
    setSetError('');
    const set = await getQuestionSet(clean, academyId);
    if (!set) {
      setSetError('그 문제 세트를 찾지 못했어요. 문제 업로드 화면에서 링크를 다시 복사해 주세요.');
      return;
    }
    setActiveSet(set);
    setSetId(set.id);
    setSourceMode('set');
    if (ESCAPE_COURSES.some((c) => c.id === set.level_tag)) setCourse(set.level_tag);
  }, [academyId]);

  /* 학원 포털이면 우리 학원 세트 목록 (없으면 기본 문제만) */
  useEffect(() => {
    if (!academyId) return undefined;
    let alive = true;
    (async () => {
      const rows = await listQuestionSets(academyId);
      if (alive) setSetOptions(rows);
    })();
    return () => { alive = false; };
  }, [academyId]);

  /* 선생님이 준 링크(#/escape?set=…)로 들어온 경우 */
  useEffect(() => {
    if (initialSetId) loadSetById(initialSetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSetId]);

  /* 방에 적힌 세트 — 들어온 사람도 방장과 같은 문제로 달린다 */
  useEffect(() => {
    const id = room?.set_id || '';
    if (!id || id === (activeSet?.id || '')) return;
    loadSetById(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.set_id]);

  const chooseBank = () => {
    setSourceMode('bank');
    setActiveSet(null);
    setSetId('');
    setSetError('');
  };

  useEffect(() => { screenRef.current = screen; }, [screen]);
  useEffect(() => { saveEscapeName(nickname); }, [nickname]);

  // 화면이 바뀌면 맨 위로 — 게임 시작 시 HUD·미로가 한눈에 들어오게 (모바일에서 특히)
  useEffect(() => {
    try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { /* noop */ }
  }, [screen]);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { watchPidRef.current = watchPid; }, [watchPid]);

  const spectatorHost = !!(room && room.host_plays === false && room.host_pid === myPid);
  const isHost = !!(room && room.host_pid === myPid);
  const score = Math.max(0, correct * SCORE_CORRECT + wrong * SCORE_WRONG);

  /**
   * 방 문서(3~4초 폴링)가 내 최신 상태보다 늦을 수 있어, 내 줄만 화면의 실제 값으로 덮어 보여 준다.
   * (탈출 직후 순위표에 '탈출 중'으로 남아 보이는 혼동 방지)
   */
  const mergeSelf = useCallback((list) => (list || []).map((p) => {
    if (p.pid !== myPid) return p;
    const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0 ? p.escaped_ms : (finished?.ms || null);
    return {
      ...p,
      doors: Math.max(p.doors || 0, doorsDone),
      correct: Math.max(p.correct || 0, correct),
      wrong: Math.max(p.wrong || 0, wrong),
      score: Math.max(p.score || 0, score),
      escaped_ms: done,
      open: Array.isArray(p.open) && p.open.length ? p.open : openIds,
      px: Number.isFinite(p.px) && (p.px || p.py) ? p.px : pos.x,
      py: Number.isFinite(p.py) && (p.px || p.py) ? p.py : pos.y,
    };
  }), [myPid, finished, doorsDone, correct, wrong, score, openIds, pos]);

  useEffect(() => {
    if (screen !== 'play') return undefined;
    const t = setInterval(() => setNow(Date.now()), 150);
    return () => clearInterval(t);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'play') return undefined;
    // 풀스크린 무대(esc-stage) 안에서 미로가 차지할 수 있는 실제 높이를 잰다 —
    // 가상 키보드가 올라오면 visualViewport 가 줄고 무대도 함께 줄어 다시 잰다.
    const measure = () => {
      const el = canvasWrapRef.current;
      const w = el?.clientWidth || 340;
      const h = el?.clientHeight || Math.max(240, (window.visualViewport?.height || window.innerHeight || 800) - 220);
      setCanvasSize(Math.floor(Math.max(160, Math.min(460, Math.min(w - 4, h - 4)))));
    };
    measure();
    const t = setTimeout(measure, 250);
    window.addEventListener('resize', measure);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && canvasWrapRef.current) {
      ro = new ResizeObserver(measure);
      ro.observe(canvasWrapRef.current);
    }
    return () => {
      window.removeEventListener('resize', measure);
      clearTimeout(t);
      if (ro) ro.disconnect();
    };
  }, [screen]);

  const countdownLeft = startAtLocal ? startAtLocal - now : 0;
  const frozen = screen === 'play' && countdownLeft > 0;
  const elapsedMs = startAtLocal ? Math.max(0, (finished ? startAtLocal + finished.ms : now) - startAtLocal) : 0;

  /* ---------------- 방/판 준비 ---------------- */

  const beginPlay = useCallback((levelObj, startLocal) => {
    levelRef.current = levelObj;
    setLevel(levelObj);
    posRef.current = levelObj.start;
    setPos(levelObj.start);
    openRef.current = new Set();
    setOpenIds([]);
    doorsRef.current = 0;
    setDoorsDone(0);
    correctRef.current = 0;
    setCorrect(0);
    wrongRef.current = 0;
    setWrong(0);
    cooldownRef.current = {};
    setCooldowns({});
    finishedRef.current = null;
    setFinished(null);
    quizRef.current = null;
    setQuiz(null);
    setRankSave(null);
    answersLogRef.current = [];
    setAnswersLog([]);
    setSheetOpen(false);
    usedIdsRef.current = new Set();
    lastSyncRef.current = 0;
    lastSigRef.current = '';
    startRef.current = startLocal;
    setStartAtLocal(startLocal);
    setNow(Date.now());
    setNotice('');
    setScreen('play');
  }, []);

  /* 게임 중 새로고침 — 방에 저장된 내 진행도(없으면 기기에 남긴 백업)로 그 자리에서 이어 간다. */
  const resumePlay = useCallback((levelObj, startLocal, saved) => {
    levelRef.current = levelObj;
    setLevel(levelObj);
    const open = Array.isArray(saved?.open)
      ? saved.open.filter((id) => (levelObj.doors || []).some((d) => d.id === id))
      : [];
    openRef.current = new Set(open);
    setOpenIds([...openRef.current]);
    doorsRef.current = open.length;
    setDoorsDone(open.length);
    correctRef.current = Number(saved?.correct) || 0;
    setCorrect(correctRef.current);
    wrongRef.current = Number(saved?.wrong) || 0;
    setWrong(wrongRef.current);
    cooldownRef.current = {};
    setCooldowns({});
    const inside = (x, y) => Number.isFinite(x) && Number.isFinite(y)
      && x >= 0 && y >= 0 && x < levelObj.cols && y < levelObj.rows;
    // 저장된 자리가 벽이면 사방이 막혀 아바타가 영영 못 움직인다(키를 눌러도 반응 없음 — 뮤즈 검수 FAIL).
    // 그럴 때는 미로 시작점으로 돌아간다.
    const walkable = (() => {
      if (!inside(Number(saved?.px), Number(saved?.py))) return false;
      const sx = Number(saved.px);
      const sy = Number(saved.py);
      if (sx === levelObj.start.x && sy === levelObj.start.y) return true;
      return ['n', 'e', 's', 'w'].some((dir) => canWalk(levelObj, sx, sy, dir))
        || (levelObj.exit.x === sx && levelObj.exit.y === sy)
        || (levelObj.doors || []).some((d) => d.x === sx && d.y === sy);
    })();
    const at = walkable
      ? { x: Number(saved.px), y: Number(saved.py) }
      : { ...levelObj.start };
    posRef.current = at;
    setPos(at);
    const ms = Number(saved?.escaped_ms) > 0 ? Number(saved.escaped_ms) : 0;
    finishedRef.current = ms ? { ms } : null;
    setFinished(finishedRef.current);
    quizRef.current = null;
    setQuiz(null);
    answersLogRef.current = Array.isArray(saved?.answers) ? saved.answers.slice(-160) : [];
    setAnswersLog(answersLogRef.current);
    usedIdsRef.current = new Set();
    lastSyncRef.current = 0;
    lastSigRef.current = '';
    startRef.current = startLocal;
    setStartAtLocal(startLocal);
    setNow(Date.now());
    setNotice('');
    setScreen(ms ? 'result' : 'play');
  }, []);

  const startSolo = () => {
    const seed = Math.floor(Math.random() * 1e9);
    beginPlay(buildEscapeLevel(course, seed), Date.now());
  };

  /* 혼자 연습 새로고침 복원 — 방 코드가 없어도 같은 시드로 미로를 다시 만들어 자리·열린 문·점수를 살린다.
     (뮤즈 검수 FAIL: 혼자 연습 1/25 진행 후 F5 하면 설정 화면으로 돌아가고 난이도도 초기화)
     경과 타이머는 저장해 둔 실제 플레이 시간(elapsed_ms)만큼만 되감는다 —
     저장된 start_ms 를 그대로 쓰면 자리 비운 시간까지 더해져 71:38 처럼 불어났다. */
  const soloResumeTriedRef = useRef(false);
  useEffect(() => {
    if (soloResumeTriedRef.current) return;
    soloResumeTriedRef.current = true;
    if (initialJoinCode) return;
    const saved = loadSoloEscape();
    if (!saved) return;
    if (!ESCAPE_COURSES.some((c) => c.id === saved.course)) return;
    try {
      const lvl = buildEscapeLevel(saved.course, saved.seed);
      deckRef.current = buildEscapeQuizPool(saved.course);
      setCourse(saved.course);
      const playedMs = Math.max(0, Number(saved.elapsed_ms) || 0);
      const resumedStart = playedMs > 0 ? Date.now() - playedMs : Number(saved.start_ms) || Date.now();
      resumePlay(lvl, resumedStart, saved);
      flashNotice('이어서 계속합니다 — 처음부터 하려면 결과 화면에서 새 미로로 다시 도전하세요.', 6000);
    } catch (e) { /* 복원에 실패하면 평소처럼 설정 화면에서 시작한다 */ }
  }, [initialJoinCode, resumePlay, flashNotice]);

  /* 혼자 판 진행 저장 — 새로고침 직전 상태까지 남긴다(방 모드는 방 문서·진행도 백업을 따로 쓴다). */
  useEffect(() => {
    if (screen !== 'play' && screen !== 'result') return;
    if (roomRef.current?.code) return;
    const lvl = levelRef.current;
    if (!lvl?.seed) return;
    saveSoloEscape({
      course: lvl.course,
      seed: lvl.seed,
      start_ms: startRef.current,
      // 지금까지 실제로 뛴 시간 — 다시 열었을 때 자리 비운 시간이 붙지 않게 이 값을 쓴다.
      elapsed_ms: finished?.ms || Math.max(0, Date.now() - startRef.current),
      px: pos.x,
      py: pos.y,
      open: openIds,
      doors: doorsDone,
      correct,
      wrong,
      escaped_ms: finished?.ms || null,
      answers: answersLogRef.current,
    });
    // ★ level(코스·시드)도 의존성에 넣는다 — 값이 같은 새 판(0/0)을 시작할 때
    //   이전 판의 저장값이 그대로 남아 F5 하면 다른 코스(초등 0/3)로 열리던 문제(뮤즈 검수 FAIL).
  }, [screen, level, pos, openIds, doorsDone, correct, wrong, finished, answersLog]);

  /* 진행 시간은 화면을 움직이지 않아도 계속 흘러간다 — 1초마다 저장해
     새로고침 직후 타이머가 3:50 → 3:00 으로 되감기지 않게 한다. */
  useEffect(() => {
    if (screen !== 'play') return undefined;
    if (roomRef.current?.code) return undefined;
    const id = setInterval(() => {
      const lvl = levelRef.current;
      if (!lvl?.seed) return;
      saveSoloEscape({
        course: lvl.course,
        seed: lvl.seed,
        start_ms: startRef.current,
        elapsed_ms: Math.max(0, Date.now() - startRef.current),
        px: posRef.current.x,
        py: posRef.current.y,
        open: [...openRef.current],
        doors: doorsRef.current,
        correct: correctRef.current,
        wrong: wrongRef.current,
        escaped_ms: finishedRef.current?.ms || null,
        answers: answersLogRef.current,
      });
    }, 1000);
    return () => clearInterval(id);
  }, [screen]);

  /* 방 코드를 주소에 남긴다 — 새로고침해도 같은 방으로 다시 들어와 방장 자리·참가자 신원을 잃지 않는다. */
  const syncRoomUrl = useCallback((code) => {
    try {
      // 이 탭이 '두 번째 참가자'(&newPlayer=1)로 열렸다면 그 표시를 주소에서 지우지 않는다 —
      // 지우면 새로고침 뒤 기기 참가자 id 로 바뀌어 방의 내 칸을 못 찾는다.
      const tabPlayer = /[?&]newPlayer=1(&|$)/.test(window.location.hash || '');
      const next = code
        ? `#/escape?room=${normalizeEscapeCode(code)}${tabPlayer ? '&newPlayer=1' : ''}`
        : '#/escape';
      if (window.location.hash !== next) window.history.replaceState(null, '', next);
    } catch (e) { /* 주소를 못 바꿔도 게임은 그대로 된다 */ }
  }, []);

  const createRoom = async () => {
    if (!isFirestore()) {
      setNotice('지금은 실서버 연결이 잠시 끊겨 있어 다른 기기와 방을 함께 쓸 수 없어요. 잠시 뒤 다시 시도하거나 아래 혼자 연습을 이용해 주세요.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      await purgeStaleEscapeRooms();
      const seed = Math.floor(Math.random() * 1e9);
      const lvl = buildEscapeLevel(course, seed);
      const cap = mode === 'duel' ? 2 : Math.max(2, Math.min(ESCAPE_MAX_PLAYERS, capacity));
      const created = await createEscapeRoom({
        course, capacity: cap, mode, nickname: nickname.trim() || '학생 1',
        doorTotal: lvl.doorTotal, seed, hostPlays: mode === 'class' ? !teacherWatch : true,
        setId: sourceMode === 'set' && activeSet ? activeSet.id : '',
      });
      levelRef.current = lvl;
      setLevel(lvl);
      setRoom(created);
      setScreen('lobby');
      syncRoomUrl(created.code);
    } catch (e) {
      setNotice(e?.message || '방을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  const joinRoom = async (codeArg) => {
    if (!isFirestore()) {
      setNotice('지금은 실서버 연결이 잠시 끊겨 있어 방 코드로 입장할 수 없어요. 잠시 뒤 다시 시도해 주세요.');
      return;
    }
    const code = String(codeArg || joinCode || '').trim().toUpperCase();
    if (code.length !== 6) {
      setNotice('방 코드 6자리를 입력해 주세요.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const res = await joinEscapeRoom(code, nickname.trim() || '학생');
      if (res?.error === 'not_found') {
        setNotice(`‘${code}’ 코드의 방을 찾지 못했어요. 코드를 다시 확인하거나, 방이 이미 닫혔는지 방장에게 물어봐 주세요.`);
        setBusy(false); return;
      }
      if (res?.error === 'already_started') { setNotice('이미 시작된 방이에요. 방장에게 새 방을 열어 달라고 해주세요.'); setBusy(false); return; }
      if (res?.error === 'full') {
        const capTxt = res.capacity ? ` (${res.active || res.capacity}/${res.capacity}명)` : '';
        setNotice(`방이 가득 찼어요${capTxt}. 방장에게 인원을 늘려 달라고 하거나, 새 방을 만들어 주세요.`);
        setBusy(false); return;
      }
      const fresh = res.room;
      const lvl = buildEscapeLevel(fresh.course, fresh.seed);
      levelRef.current = lvl;
      setLevel(lvl);
      setCourse(fresh.course);
      setRoom(fresh);
      syncRoomUrl(fresh.code);
      if (res.rejoined) {
        const mine = (fresh.players || []).find((p) => p.pid === myPid);
        if (fresh.host_plays === false && fresh.host_pid === myPid) {
          // 관전(중계) 방장 — 참가자로 끼어들지 않고 원래 자리로 돌아간다.
          setScreen('lobby');
          return;
        }
        // 게임 중 새로고침/재입장 — 문·위치·점수를 되살려 그 자리에서 계속한다.
        // ⏱ 출발 시각은 방에 적힌 start_ms + 3초. 새로고침 화면에서는 카운트다운을 다시 돌리지 않는다.
        //    (예전에는 created_ms 를 시계 오차로 착각해 빼서, 만든 지 55초 지난 방을 새로고침하면
        //     55초 카운트다운이 다시 시작되고 경과 시간이 0으로 돌아갔다 — 뮤즈 검수 FAIL)
        const backup = loadEscapeProgress(fresh.code, myPid);
        const serverHas = !!mine && ((Number(mine.doors) || 0) > 0 || (mine.open || []).length > 0);
        const saved = serverHas ? mine : (backup || mine || {});
        const startBase = fresh.start_ms || fresh.start_ms_pending || Date.now();
        resumePlay(lvl, Math.min(startBase + (fresh.start_delay_ms || 3000), Date.now()), saved);
        setBusy(false);
        return;
      }
      setScreen('lobby');
    } catch (e) {
      setNotice('입장에 실패했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  /* 초대 링크(#/escape?room=CODE)나 새로고침으로 들어오면 바로 입장한다. */
  const autoJoinRef = useRef(false);
  useEffect(() => {
    const code = String(initialJoinCode || '');
    if (code.length !== 6 || autoJoinRef.current) return undefined;
    // 실서버(Firestore) 모드는 앱이 켜진 뒤에 정해진다 — 새로고침 직후엔 아직 'demo' 라서
    // 자동 입장이 미뤄진다. 준비될 때까지 몇 번 다시 시도한다.
    let tries = 0;
    let timer = 0;
    let cancelled = false;
    const attempt = () => {
      if (cancelled || autoJoinRef.current) return;
      if (!isFirestore()) {
        tries += 1;
        // 초대 링크로 들어온 학생이 '설정 화면'에 남지 않도록 충분히 기다린다(최대 60초).
        if (tries < 150 && !cancelled) timer = setTimeout(attempt, 400);
        return;
      }
      autoJoinRef.current = true;
      (async () => {
      try {
        const found = await getEscapeRoom(code);
        // 관전(중계) 방장이 새로고침한 경우 — 참가자로 끼어들지 않고 원래 자리(대기실→중계)로 돌아간다.
        if (found && found.host_pid === myPid && found.host_plays === false) {
          const lvl = buildEscapeLevel(found.course, found.seed);
          levelRef.current = lvl;
          setLevel(lvl);
          setCourse(found.course);
          setRoom(found);
          setScreen('lobby');
          return;
        }
      } catch (e) { /* 방을 못 읽으면 아래에서 평소처럼 입장을 시도한다 */ }
      joinRoom(code);
      })();
    };
    attempt();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [initialJoinCode]);

  const startRoom = async () => {
    if (!room?.code) return;
    setBusy(true);
    try {
      const ok = await startEscapeRoom(room.code);
      if (!ok) setNotice('최소 2명이 모여야 시작할 수 있어요. 친구에게 방 코드를 보내 주세요.');
    } catch (e) {
      setNotice('시작하지 못했어요. 다시 눌러 주세요.');
    }
    setBusy(false);
  };

  const exitToSetup = async () => {
    if (room?.code) {
      // 방장이 나가도 남은 참가자가 있으면 방은 유지하고 방장만 넘긴다(leaveEscapeRoom 이 판단).
      await leaveEscapeRoom(room.code, myPid);
    }
    if (room?.code) clearEscapeProgress(room.code, myPid);
    else clearSoloEscape(); // 혼자 판을 그만두면 이어하기도 지운다
    setRoom(null);
    setLevel(null);
    setScreen('setup');
    setBoardOpen(false);
    setNotice('');
    setJoinCode('');
    syncRoomUrl('');
  };

  const leaveToSetup = async () => {
    if (room?.code) await leaveEscapeRoom(room.code, myPid);
    else clearSoloEscape();
    setRoom(null);
    setScreen('setup');
    setBoardOpen(false);
    syncRoomUrl('');
  };

  /* 방장이 '방 닫기' — 방 문서를 지워 남은 학생 화면에도 종료 안내가 뜨게 한다.
     (예전에는 방장만 나가고 방이 남아, 학생 화면에는 게임·순위가 계속 떴다 — 뮤즈 검수 FAIL) */
  const closeRoomForAll = async () => {
    const code = room?.code;
    if (!code) {
      setScreen('setup');
      return;
    }
    try { await closeEscapeRoom(code); } catch (e) { /* 이미 지워졌으면 그대로 진행 */ }
    clearEscapeProgress(code, myPid);
    setRoom(null);
    setLevel(null);
    setScreen('setup');
    setBoardOpen(false);
    setNotice('');
    setJoinCode('');
    syncRoomUrl('');
  };

  /* ---------------- 대기실 → 3·2·1 동시 출발 ---------------- */

  useEffect(() => {
    if (!room?.code) return undefined;
    if (!['lobby', 'play', 'result', 'watch'].includes(screen)) return undefined;
    let stop = false;
    const gap = screen === 'lobby' ? 900 : screen === 'watch' ? 1300 : 3500; // 읽기 요금을 아끼려 대기실은 0.9초
    const tick = async () => {
      try {
        const fresh = await getEscapeRoom(room.code);
        if (stop) return;
        if (!fresh) {
          // 방장이 방을 닫았거나 방이 사라졌다 — 진행 중이던 학생 화면에도 확실히 알린다.
          setRoom(null);
          setLevel(null);
          setBoardOpen(false);
          setScreen('setup');
          setClosedNotice('방장이 방을 닫았어요. 게임이 종료되어 로비로 이동했습니다.');
          return;
        }
        setRoom(fresh);
        roomRef.current = fresh;
        if (fresh.watch_pid) {
          watchPidRef.current = fresh.watch_pid;
          setWatchPid(fresh.watch_pid);
        }
        if (fresh.status === 'playing' && screenRef.current === 'lobby') {
          const lvl = levelRef.current || buildEscapeLevel(fresh.course, fresh.seed);
          // start_at = 방장이 시작을 누른 서버 시각 → +4.5초 뒤가 모두의 출발 시각
          const startBase = fresh.start_ms || fresh.start_ms_pending || Date.now();
          // 3·2·1 은 '내 화면'이 시작을 확인한 순간부터 최대 3초 — 시계 오차로 더 오래 막히지 않게 한다.
          const startLocal = Math.min(
            startBase + (fresh.start_delay_ms || 3000),
            Date.now() + (fresh.start_delay_ms || 3000),
          );
          beginPlay(lvl, startLocal);
          if (fresh.host_plays === false && fresh.host_pid === myPid) {
            setScreen('watch');
            setBoardOpen(true);
          }
        }
      } catch (e) { /* 폴링 실패는 다음 주기에 재시도 */ }
    };
    tick();
    const t = setInterval(tick, gap);
    return () => { stop = true; clearInterval(t); };
  }, [room?.code, screen]);

  /* 대기실 하트비트 — 20초마다 '아직 여기 있음'(seen_ms)만 찍는다.
     탭을 닫고 나가면 60초 뒤 유령 참가자로 정리돼 정원을 잘못 차지하지 않는다. */
  useEffect(() => {
    if (screen !== 'lobby' || !room?.code) return undefined;
    touchEscapePresence(room.code, myPid).catch(() => {});
    const id = window.setInterval(() => {
      touchEscapePresence(roomRef.current?.code || room.code, myPid).catch(() => {});
    }, 20000);
    return () => window.clearInterval(id);
  }, [screen, room?.code, myPid]);

  /* ---------------- 위치·진행도 가벼운 동기화 (요금 폭탄 방지) ---------------- */

  /* 진행도 로컬 백업 — 서버 쓰기가 늦거나 실패해도 새로고침 뒤 내 자리로 돌아오게 한다. */
  useEffect(() => {
    const code = roomRef.current?.code;
    if (!code || screen !== 'play') return;
    saveEscapeProgress(code, myPid, {
      name: nickname,
      px: pos.x, py: pos.y, open: openIds, doors: doorsDone, correct, wrong,
      escaped_ms: finished?.ms || null,
    });
  }, [screen, pos, openIds, doorsDone, correct, wrong, finished, myPid, nickname]);

  const pushSnapshot = useCallback((force = false) => {
    const code = roomRef.current?.code;
    if (!code || finishedRef.current) return;
    const sig = `${posRef.current.x},${posRef.current.y},${doorsRef.current},${openRef.current.size}`;
    const t = Date.now();
    const watched = watchPidRef.current === myPid;
    const gap = watched ? 900 : 3000;
    if (!force && sig === lastSigRef.current && t - lastSyncRef.current < 15000) return;
    if (!force && t - lastSyncRef.current < gap) return;
    lastSigRef.current = sig;
    lastSyncRef.current = t;
    updateEscapeProgress(code, myPid, {
      doors: doorsRef.current,
      correct: correctRef.current,
      wrong: wrongRef.current,
      score: Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG),
      px: posRef.current.x,
      py: posRef.current.y,
      open: [...openRef.current],
    }).catch(() => {});
  }, [myPid]);

  useEffect(() => {
    if (screen !== 'play' || !roomRef.current?.code) return undefined;
    const t = setInterval(() => pushSnapshot(false), 700);
    return () => clearInterval(t);
  }, [screen, pushSnapshot]);

  /* ---------------- 탈출 ---------------- */

  const endRun = useCallback(() => {
    if (finishedRef.current) return;
    const ms = Math.max(0, Date.now() - startRef.current);
    finishedRef.current = { ms };
    setFinished({ ms });
    setQuiz(null);
    quizRef.current = null;
    setScreen('result');
    // 👥 관제탑 「실제 사람 실시간 활동」 — 방탈출 탈출 성공 = 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
    try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ }
    // 🎉 탈출 성공 — 금색 폭죽 팡파레(폭죽이 없어도 결과 화면은 그대로)
    fireEscapeConfetti();
    const code = roomRef.current?.code;
    const lvl = levelRef.current;
    const finalScore = Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG);
    const finalMs = Math.round(ms);
    if (code) {
      finishEscapePlayer(code, myPid, {
        doors: doorsRef.current,
        correct: correctRef.current,
        wrong: wrongRef.current,
        score: finalScore,
        escaped_ms: finalMs,
        px: posRef.current.x,
        py: posRef.current.y,
        open: [...openRef.current],
      }).catch(() => {});
    } else if (openRef.current.size >= (Number(lvl?.doorTotal) || 0)
      && saveBest(lvl?.course || course, ms)) {
      setBest(loadBest());
    }
    // 🔑 방탈랭킹 — 학생 포털(variant='student')에서 완주하면 방탈출 전용 기록(EscapeRecord)으로 저장한다.
    //    일반 게임 누적 랭킹(GameResult · ranking_score)에는 넣지 않는다.
    if (variant === 'student' && lvl?.course) {
      setRankSave({ status: 'saving' });
      const roomMode = roomRef.current?.mode;
      escape_saveRecord({
        course: lvl.course,
        escape_ms: finalMs,
        score: finalScore,
        doors: doorsRef.current,
        correct: correctRef.current,
        wrong: wrongRef.current,
        mode: roomMode === 'duel' || roomMode === 'class' ? roomMode : 'solo',
        run_id: `${myPid}-${startRef.current}-${finalMs}`,
      }).then((res) => {
        if (res?.success && res?.data) {
          setRankSave({
            status: 'saved',
            rank: res.data.rank ?? null,
            best_ms: res.data.best_ms ?? finalMs,
            escape_count: res.data.escape_count ?? 1,
          });
        } else {
          setRankSave({ status: 'error', message: res?.error_message || '' });
        }
      }).catch(() => setRankSave({ status: 'error', message: '' }));
    }
  }, [course, myPid, variant]);

  /* ---------------- 문제(잠긴 문) ---------------- */

  /**
   * 잠긴 문 문제 열기 — 문 번호에 따라 미션 종류가 정해진다.
   *   일반 문: 4지선다 · 영어 타이핑(⌨️) · 문장 나열(🧩)
   *   마지막 문: 보스 미션(👑 3~5문제 연속으로 맞히기)
   */
  const openQuiz = useCallback((door) => {
    const courseId = levelRef.current?.course || course;
    // 문제 풀이 시간은 넉넉하게(초등 50초 ~ 수능 80초). 시간이 다 되어도 감점 없이 다시 도전한다.
    const baseSeconds = levelRef.current?.meta?.quizSeconds || 60;
    const kind = missionKindForDoor(courseId, door.id);
    /** 문제은행에서 못 당겨도 문이 '그냥 안 열리는' 일은 없게 — 이 코스 묶음에서 하나 뽑는다 */
    const fallbackOne = () => {
      const pool = deckRef.current || [];
      if (!pool.length) return null;
      // 이미 낸 문제는 빼고 뽑는다 — 대결방에서 오답 뒤 재도전했을 때 같은 문제가 또 나오지 않게
      const fresh = pool.filter((item) => !usedIdsRef.current.has(item.id));
      const from = fresh.length ? fresh : pool;
      const picked = from[Math.floor(Math.random() * from.length)];
      if (picked) usedIdsRef.current.add(picked.id);
      return picked ? { ...picked, type: MISSION_CHOICE } : null;
    };
    if (kind === MISSION_BOSS) {
      const items = drawBossMission(courseId, deckRef.current, usedIdsRef.current, setSource);
      if (items.length) {
        const first = items[0];
        const seconds = missionSeconds(first.type, baseSeconds);
        const st = {
          doorId: door.id, boss: true, need: items.length, streak: 0, step: 0,
          mission: items, q: first, result: '', choice: '', seconds,
          deadline: Date.now() + seconds * 1000,
        };
        quizRef.current = st;
        setQuiz(st);
        return;
      }
      // 보스 묶음을 못 만들었으면 일반 문제로 대체 — 잠긴 문이 영영 안 열리지 않게
    }
    let q = null;
    if (kind === MISSION_TYPING || kind === MISSION_ORDER) {
      q = drawMissionQuestion(courseId, kind, usedIdsRef.current, setSource);
    } else {
      const picked = drawEscapeQuiz(deckRef.current, usedIdsRef.current);
      q = picked ? { ...picked, type: MISSION_CHOICE } : null;
    }
    if (!q) q = fallbackOne();
    if (!q) return;
    const seconds = missionSeconds(q.type, baseSeconds);
    const st = {
      doorId: door.id, boss: false, need: 1, streak: 0, step: 0, mission: [q], q,
      result: '', choice: '', seconds, deadline: Date.now() + seconds * 1000,
    };
    quizRef.current = st;
    setQuiz(st);
  }, [course, setSource]);

  /** 제한 시간 초과 — 오답으로 치지 않는다(감점·잠금 없음). 같은 문에서 다시 도전. */
  const timeoutQuiz = useCallback(() => {
    const st = quizRef.current;
    if (!st || st.result) return;
    quizRef.current = null;
    setQuiz(null);
    cooldownRef.current[st.doorId] = 0;
    setNotice('⏱ 시간 초과! 감점 없이 바로 다시 도전할 수 있어요 — 문을 다시 눌러 주세요.');
  }, []);

  const answerQuiz = useCallback((choice) => {
    const st = quizRef.current;
    if (!st || st.result) return;
    const ok = isMissionCorrect(st.q, choice);
    const streak = ok ? (st.streak || 0) + 1 : 0;
    const nextState = { ...st, result: ok ? 'correct' : 'wrong', choice, streak };
    quizRef.current = nextState;
    setQuiz(nextState);
    if (ok) {
      correctRef.current += 1;
      setCorrect(correctRef.current);
      logAnswer(st, choice, true);
      // 보스 미션 — 남은 문제가 있으면 정답 피드백을 잠깐 보여 준 뒤 다음 미션으로 넘어간다(문은 아직 잠김)
      if (st.boss && streak < st.need) {
        const curStep = st.step || 0;
        const nextStep = curStep + 1;
        const nextQ = st.mission[nextStep];
        if (nextQ) {
          const baseSeconds = levelRef.current?.meta?.quizSeconds || 60;
          const seconds = missionSeconds(nextQ.type, baseSeconds);
          // 정답 순간에 다음 문제를 바로 끼워 넣으면 이전 문제의 '정답 표시·해설'(result/choice)이
          // 다음 문제 위에 그대로 겹쳐 답을 미리 알 수 있다(뮤즈 검수) →
          // 피드백 1.1초 동안은 지금 문제를 그대로 두고, 다음 문제로 넘어갈 때
          // 문제·단계·채점 상태·입력값을 한 번에 초기화하고 제한시간을 새로 시작한다.
          setTimeout(() => {
            const cur = quizRef.current;
            if (!cur || cur.doorId !== st.doorId || (cur.step || 0) !== curStep || cur.result !== 'correct') return;
            const next = {
              ...cur, step: nextStep, q: nextQ, seconds,
              result: '', choice: '', deadline: Date.now() + seconds * 1000,
            };
            quizRef.current = next;
            setQuiz(next);
          }, 1100);
          return;
        }
      }
      setTimeout(() => {
        const lvl = levelRef.current;
        openRef.current.add(st.doorId);
        setOpenIds([...openRef.current]);
        doorsRef.current = openRef.current.size;
        setDoorsDone(doorsRef.current);
        quizRef.current = null;
        setQuiz(null);
        const door = lvl?.doors.find((d) => d.id === st.doorId);
        if (door) {
          lastStepRef.current = Date.now();
          posRef.current = { x: door.x, y: door.y };
          setPos({ x: door.x, y: door.y });
          pushSnapshot(true);
          if (door.x === lvl.exit.x && door.y === lvl.exit.y) endRun();
        }
      }, 950);
    } else {
      wrongRef.current += 1;
      setWrong(wrongRef.current);
      logAnswer(st, choice, false);
      // 틀린 문제는 모든 모드에서 오답노트(ts-fsrs 복습 · 마이페이지)에 저장한다.
      recordEscapeWrong(st.q, choice);
      setWrongFlash(Date.now());
      buzz();
      pushSnapshot(true);
      const inRoom = !!(roomRef.current && roomRef.current.code);
      if (inRoom) {
        // 🏆 대회(1:1 대결 · 학원 단체) — 정답·해설 비공개. "틀렸어요!"만 보이고 1.5초 뒤 창이 닫힌다.
        //    문제를 뽑을 때 이미 usedIds 에 들어가므로, 다시 문을 열면 같은 문제가 아니라 다른 새 문제가 나온다.
        const next = { ...st, result: 'wrong', choice, streak: 0, hiddenWrong: true, awaitAck: false };
        quizRef.current = next;
        setQuiz(next);
        const lockUntil = Date.now() + WRONG_LOCK_MS;
        cooldownRef.current[st.doorId] = lockUntil;
        setCooldowns({ ...cooldownRef.current });
        setTimeout(() => {
          // 피드백 창이 닫히는 순간 문 잠금도 같이 풀린다 — 바로 다시 도전할 수 있다.
          if (cooldownRef.current[st.doorId] === lockUntil) {
            cooldownRef.current[st.doorId] = 0;
            setCooldowns({ ...cooldownRef.current });
          }
          if (quizRef.current === next) {
            quizRef.current = null;
            setQuiz(null);
          }
        }, WRONG_LOCK_MS);
      } else {
        // 📖 혼자 공부(솔로 연습) — 정답·해설을 읽을 때까지 창을 닫지 않는다. [확인]을 눌러야 닫힌다.
        cooldownRef.current[st.doorId] = 0;
        setCooldowns({ ...cooldownRef.current });
        const next = { ...st, result: 'wrong', choice, streak: 0, hiddenWrong: false, awaitAck: true };
        quizRef.current = next;
        setQuiz(next);
      }
    }
  }, [endRun, pushSnapshot, logAnswer, recordEscapeWrong]);

  /** 혼자 공부 모드 — 오답 해설을 다 본 뒤 [확인]을 누르면 창을 닫고 문 잠금을 푼다. */
  const acknowledgeWrong = useCallback(() => {
    const st = quizRef.current;
    if (!st || st.result !== 'wrong' || !st.awaitAck) return;
    cooldownRef.current[st.doorId] = 0;
    setCooldowns({ ...cooldownRef.current });
    quizRef.current = null;
    setQuiz(null);
  }, []);

  /* ---------------- 이동 ---------------- */

  /* 미로·문이 비어 있으면 방에 적힌 (코스, 시드)로 다시 만든다 — 문이 하나도 안 보이는 판 방지 */
  const healLevel = useCallback(() => {
    const cur = levelRef.current;
    if (cur && Array.isArray(cur.doors) && cur.doors.length) return cur;
    const roomNow = roomRef.current;
    if (!roomNow?.code) return cur;
    const rebuilt = buildEscapeLevel(roomNow.course, roomNow.seed);
    levelRef.current = rebuilt;
    setLevel(rebuilt);
    return rebuilt;
  }, []);

  const move = useCallback((dir, force = false) => {
    if (screenRef.current !== 'play') return;
    if (finishedRef.current || quizRef.current) return;
    if (Date.now() < startRef.current) return;
    if (!force && Date.now() - lastStepRef.current < STEP_GAP_MS) return;
    const lvl = healLevel();
    if (!lvl) return;
    const cur = posRef.current;
    if (!canWalk(lvl, cur.x, cur.y, dir)) return;
    const nxt = stepOf(cur.x, cur.y, dir);
    const door = doorAt(lvl, nxt.x, nxt.y);
    if (door && !openRef.current.has(door.id)) {
      const until = cooldownRef.current[door.id] || 0;
      if (until > Date.now()) {
        const left = until - Date.now();
        flashNotice('🔒 문이 잠겼어요 · 잠시 후 다시 도전하세요', left + 400);
        return;
      }
      lastStepRef.current = Date.now();
      openQuiz(door);
      return;
    }
    lastStepRef.current = Date.now();
    posRef.current = nxt;
    setPos(nxt);
    if (nxt.x === lvl.exit.x && nxt.y === lvl.exit.y) {
      // 잠긴 문을 다 열지 않고 탈출구에 닿은 경우(지름길) — 탈출 처리하지 않는다.
      // 예전에는 그대로 탈출 처리되어 0/3 판이 '최고 기록'으로 저장됐다(뮤즈 검수 FAIL).
      const total = Number(lvl.doorTotal) || 0;
      if (openRef.current.size < total) {
        const left = Math.max(1, total - openRef.current.size);
        flashNotice(`🔒 아직 잠긴 문이 ${left}개 남았어요 — 문을 열어야 탈출할 수 있어요.`, 2600);
        return;
      }
      endRun();
    }
  }, [endRun, openQuiz, flashNotice, healLevel]);

  /* 입력을 잃지 않는 이동 — 두 번 연속 눌렀을 때 두 번째가 버려지지 않도록 마지막 입력을 잡아 둔다 */
  const pendingDirRef = useRef('');
  const pendingTimerRef = useRef(0);
  const queueMove = useCallback((dir) => {
    const since = Date.now() - lastStepRef.current;
    if (since >= STEP_GAP_MS) { move(dir); return; }
    pendingDirRef.current = dir;
    if (pendingTimerRef.current) return;
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = 0;
      const dir2 = pendingDirRef.current;
      pendingDirRef.current = '';
      if (dir2) move(dir2);
    }, Math.max(10, STEP_GAP_MS - since + 4));
  }, [move]);
  useEffect(() => () => { if (pendingTimerRef.current) window.clearTimeout(pendingTimerRef.current); }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      // ⌨️ 입력 중에는 이동 키를 절대 가로채지 않는다 — 타이핑 문제에서 w·a·s·d 가 입력되지 않던 치명 버그
      const t = e.target;
      const tag = String(t?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (t?.closest && t.closest('[data-testid="escape-quiz"]')) return;
      const dir = dirFromKey(e.key);
      if (!dir) return;
      if (screen !== 'play') return;
      if (quiz || quizRef.current) return; // 문제 모달이 열려 있으면 이동도 막는다
      e.preventDefault(); // 화살표로 화면이 스크롤되지 않게
      queueMove(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, quiz, queueMove]);

  const startHold = (dir) => {
    // 한 번 콕 누르면 반드시 한 칸 — 간격 제한에 걸려 첫 입력이 삼켜지지 않게 한다.
    move(dir, true);
    stopHold();
    holdRef.current = setInterval(() => queueMove(dir), HOLD_GAP_MS);
  };
  const stopHold = () => {
    if (holdRef.current) clearInterval(holdRef.current);
    holdRef.current = null;
  };

  /* 스와이프 이동 — 폰에서 미로를 끌면 그 방향으로 한 칸 */
  const swipeRef = useRef(null);
  const onSwipeStart = (e) => {
    const t = e.touches?.[0];
    swipeRef.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onSwipeEnd = (e) => {
    const start = swipeRef.current;
    const t = e.changedTouches?.[0];
    swipeRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'e' : 'w', true);
    else move(dy > 0 ? 's' : 'n', true);
  };
  useEffect(() => () => stopHold(), []);

  /* 검수용 최소 API — 화면 조작 없이 현재 상태·미로를 읽고 방향 이동을 지시할 수 있다 */
  useEffect(() => {
    window.playonEscape = {
      state: () => ({
        screen: screenRef.current,
        pos: { ...posRef.current },
        doors: doorsRef.current,
        total: levelRef.current?.doorTotal ?? 0,
        opened: [...openRef.current],
        correct: correctRef.current,
        wrong: wrongRef.current,
        score: Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG),
        escapedMs: finishedRef.current?.ms ?? null,
        roomCode: roomRef.current?.code || '',
        skewMs: 0,
        countdownLeft: Math.max(0, startRef.current - Date.now()),
        startAt: startRef.current,
        elapsedMs: startRef.current
          ? Math.max(0, (finishedRef.current ? startRef.current + finishedRef.current.ms : Date.now()) - startRef.current)
          : 0,
        peers: peersListRef.current.map((p) => ({ pid: p.pid, name: p.name, px: p.px, py: p.py })),
        quiz: quizRef.current
          ? {
              id: quizRef.current.q.id,
              type: quizRef.current.q.type || 'choice',
              prompt: quizRef.current.q.prompt,
              options: quizRef.current.q.options,
              image: quizRef.current.q.image || '',
              imageLabel: quizRef.current.q.imageLabel || '',
              tokens: quizRef.current.q.tokens,
              answer: quizRef.current.q.answer,
              result: quizRef.current.result,
              seconds: quizRef.current.seconds,
              deadline: quizRef.current.deadline,
              boss: !!quizRef.current.boss,
              need: quizRef.current.need,
              streak: quizRef.current.streak,
              step: quizRef.current.step,
              // 혼자 공부 오답 = 정답·해설 + [확인] 대기 / 대결 오답 = 정답 숨김 + 1.5초 뒤 닫힘
              awaitAck: !!quizRef.current.awaitAck,
              hiddenWrong: !!quizRef.current.hiddenWrong,
            }
          : null,
        logLength: answersLogRef.current.length,
      }),
      level: () => levelRef.current,
      peers: () => peersListRef.current,
      missionPlan: () => escapeMissionPlan(levelRef.current?.course || course),
      move,
      nextStep: (target) => nextStepToward(
        levelRef.current,
        posRef.current,
        target,
        (x, y) => {
          const d = doorAt(levelRef.current, x, y);
          return !!(d && !openRef.current.has(d.id));
        }
      ),
    };
  }, [move]);
  // 검수 API 는 화면이 살아 있는 동안 항상 있어야 한다 — 콜백이 바뀔 때 잠깐 사라지면 검사가 흔들린다.
  useEffect(() => () => { delete window.playonEscape; }, []);

  /* ---------------- 화면 ---------------- */

  if (screen === 'lobby') {
    // 신호가 60초 넘게 끊긴 참가자(탭을 닫고 나간 유령)는 로비 인원에서 뺀다
    const players = activeEscapePlayers(room?.players);
    const cap = room?.capacity || capacity;
    // 1:1 이든 학원 단체든 혼자서는 시작하지 않는다 — 최소 2명이 모여야 한다(뮤즈 검수 FAIL).
    const minPlayers = 2;
    const canStart = players.length >= minPlayers;
    const startLabel = canStart
      ? `시작 (${players.length}명)`
      : players.length === 0
        ? '참가자를 기다리는 중'
        : '친구를 기다리는 중 (최소 2명)';
    return (
      <Panel>
        <div data-testid="escape-lobby" className="rounded-2xl border border-white/10 bg-[#0b1226] p-4 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[13px] font-bold text-indigo-200">
              <Radio className="h-4 w-4" /> 대기실 · {room?.course} 미로 · {room?.mode === 'duel' ? '1:1 대결' : '학원 단체'}
            </p>
            <button type="button" onClick={leaveToSetup} className="text-[11.5px] font-semibold text-white/50 hover:text-white/80">
              나가기
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/40">방 코드</p>
              <div className="flex items-center gap-2">
                <p data-testid="escape-room-code" className="font-mono text-[34px] font-black leading-none tracking-[0.12em] text-amber-300">
                  {room?.code}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(room?.code || '');
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch (e) { /* noop */ }
                  }}
                  className="rounded-lg bg-white/10 p-2 text-white/70 hover:bg-white/20"
                  aria-label="방 코드 복사"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  data-testid="escape-copy-link"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(roomLinkOf(room?.code));
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch (e) { /* noop */ }
                  }}
                  className="rounded-lg bg-white/10 px-2.5 py-2 text-[11px] font-bold text-white/70 hover:bg-white/20"
                >
                  학생 링크 복사
                </button>
              </div>
            </div>
            <p data-testid="escape-lobby-count" className="rounded-xl bg-white/10 px-3 py-2 text-[15px] font-black">
              {players.length} / {cap}명 입장
            </p>
          </div>

          <p className="mt-2 text-[11.5px] leading-relaxed text-white/45">
            방 코드를 학생들에게 알려 주세요. 모이면 방장이 <b className="text-white/70">시작</b>을 누르고, 모두 화면에 3·2·1 카운트다운 뒤 각자 미로에서 동시에 출발합니다.
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {players.length === 0 ? (
              <span className="rounded-lg bg-white/5 px-2.5 py-1.5 text-[11.5px] text-white/40">아직 입장한 학생이 없어요</span>
            ) : (
              players.map((p) => (
                <span key={p.pid} data-testid={`escape-lobby-player-${p.name}`} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11.5px] font-semibold">
                  {p.pid === room?.host_pid ? <Crown className="h-3 w-3 text-amber-300" /> : null}
                  {p.name}
                  {p.pid === myPid ? <span className="text-[10px] font-bold text-emerald-300">나</span> : null}
                </span>
              ))
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              data-testid="escape-lobby-start"
              disabled={busy || !canStart}
              onClick={startRoom}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-[14px] font-black text-white shadow-lg shadow-indigo-900/40 transition disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> {startLabel}
            </button>
          ) : (
            <p data-testid="escape-lobby-wait" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white/5 px-4 py-3 text-[12.5px] font-bold text-white/60">
              <Loader2 className="h-4 w-4 animate-spin" /> 방장이 시작하면 3·2·1 카운트다운이 시작됩니다
            </p>
          )}
          {notice ? <p className="mt-2 text-center text-[11.5px] font-semibold text-rose-300">{notice}</p> : null}
        </div>
      </Panel>
    );
  }

  if (screen === 'watch') {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0b1226] px-4 py-3 text-white">
            <p className="flex items-center gap-2 text-[13px] font-bold">
              <Radio className="h-4 w-4 text-emerald-300" /> 중계 화면 · 방 코드
              <span className="font-mono text-[18px] font-black tracking-[0.1em] text-amber-300">{room?.code}</span>
            </p>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold">{room?.course}</span>
              <button
                type="button"
                data-testid="escape-watch-close"
                onClick={closeRoomForAll}
                className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-[11.5px] font-bold text-rose-200 hover:bg-rose-500/30"
              >
                방 닫기
              </button>
            </div>
          </div>
          <EscapeStatusBoard
            room={room}
            level={level}
            selfPid={myPid}
            watchPid={watchPid}
            onWatch={(pid) => {
              setWatchPid(pid);
              watchPidRef.current = pid;
              setEscapeWatch(room?.code, pid).catch(() => {});
            }}
          />
          <p className="text-center text-[11px] text-slate-400">
            현황판은 1~3초마다 가볍게 새로 읽습니다(방 문서 1건). 문 통과·탈출은 즉시 반영됩니다.
          </p>
        </div>
      </div>
    );
  }

  if (screen === 'play') {
    const players = sortEscapePlayers(mergeSelf((room?.players || []).filter((p) => !p.left)));
    const myRank = players.findIndex((p) => p.pid === myPid) + 1;
    const cd = Math.max(0, Math.ceil(countdownLeft / 1000));
    return (
      <div className="esc-stage bg-[#071021]" data-testid="escape-stage">
        <div data-testid="escape-play" className="flex h-full min-h-0 w-full flex-col gap-0 lg:flex-row lg:gap-4 lg:p-4">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 pb-2 pt-[max(8px,env(safe-area-inset-top))] text-white sm:px-4 lg:px-3">
            <div data-testid="escape-hud" className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex items-center gap-1">
                <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold">{level?.course || course}</span>
                <span data-testid="escape-hud-doors" className="flex items-center gap-1 rounded-lg bg-amber-400/15 px-2 py-1 text-[11.5px] font-black text-amber-200">
                  <KeyRound className="h-3.5 w-3.5" /> {doorsDone}/{level?.doorTotal ?? 0}문
                </span>
                <span data-testid="escape-hud-time" className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 font-mono text-[11.5px] font-black tabular-nums">
                  <Timer className="h-3.5 w-3.5" /> {formatEscapeClock(elapsedMs)}
                </span>
                <span
                  data-testid="escape-hud-score"
                  title={`정답 1개 +${SCORE_CORRECT}점 · 오답 ${SCORE_WRONG}점`}
                  className="rounded-lg bg-emerald-400/15 px-2 py-1 text-[11.5px] font-black text-emerald-200"
                >
                  {score}점
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {room?.code ? (
                  <span className="font-mono text-[11px] font-bold tracking-widest text-amber-300/80">{room.code}</span>
                ) : (
                  <span className="hidden text-[10.5px] font-semibold text-white/35 min-[380px]:inline">혼자 연습 · 이 기기에만</span>
                )}
                <button
                  type="button"
                  onClick={() => setShowRank((v) => !v)}
                  data-testid="escape-rank-toggle"
                  className="rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white/70 lg:hidden"
                >
                  <Trophy className="mr-0.5 inline h-3 w-3" />{room?.code ? '순위' : '기록'}
                </button>
                {/* 나가기 — 풀스크린 집중 모드에서도 항상 보이는 자리 */}
                <button
                  type="button"
                  onClick={leaveToSetup}
                  data-testid="escape-exit"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white/70 hover:bg-rose-500/30 hover:text-white"
                >
                  <LogOut className="h-3 w-3" /> 나가기
                </button>
              </div>
            </div>

            <div
              ref={canvasWrapRef}
              className="relative flex min-h-0 flex-1 touch-none select-none items-center justify-center py-1.5"
              onTouchStart={onSwipeStart}
              onTouchEnd={onSwipeEnd}
              data-testid="escape-canvas-wrap"
            >
              <EscapeMazeCanvas
                level={level}
                pos={pos}
                openedDoors={openIds}
                cooldownUntil={cooldowns}
                frozen={frozen}
                wrongFlash={wrongFlash}
                peers={peers}
                size={canvasSize}
              />
              {cd > 0 ? (
                <div data-testid="escape-countdown" className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/55 backdrop-blur-[1px]">
                  <p className="text-[74px] font-black leading-none text-white drop-shadow-[0_6px_24px_rgba(99,102,241,0.8)]">{cd}</p>
                  <p className="mt-2 text-[12.5px] font-bold text-white/70">곧 출발합니다…</p>
                </div>
              ) : null}
            </div>

            {/* 모바일 조작 */}
            <div className="flex shrink-0 items-center justify-between gap-3">
              <div className="grid grid-cols-3 gap-1.5" data-testid="escape-dpad">
                <span />
                <button
                  type="button"
                  data-testid="escape-dpad-up"
                  onPointerDown={(e) => { e.preventDefault(); startHold('n'); }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white active:bg-indigo-500/60"
                  aria-label="위로"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <span />
                <button
                  type="button"
                  data-testid="escape-dpad-left"
                  onPointerDown={(e) => { e.preventDefault(); startHold('w'); }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white active:bg-indigo-500/60"
                  aria-label="왼쪽"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  data-testid="escape-dpad-down"
                  onPointerDown={(e) => { e.preventDefault(); startHold('s'); }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white active:bg-indigo-500/60"
                  aria-label="아래로"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  data-testid="escape-dpad-right"
                  onPointerDown={(e) => { e.preventDefault(); startHold('e'); }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white active:bg-indigo-500/60"
                  aria-label="오른쪽"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
              <div className="min-w-0 flex-1 text-right">
                <p className="text-[11px] leading-relaxed text-white/45">
                  PC는 <b className="text-white/70">방향키·WASD</b>, 폰은 <b className="text-white/70">십자 버튼</b>.<br />
                  버튼을 <b className="text-white/70">길게 누르면 계속 이동</b>해요(잠긴 문은 자동으로 멈춤).
                </p>
              </div>
            </div>
            {notice ? (
              <p data-testid="escape-notice" className="mt-1.5 flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[11.5px] font-bold text-amber-200">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {notice}
              </p>
            ) : null}
          </div>

          {/* 오른쪽: 실시간 순위 (모바일은 '순위' 버튼으로 열고 닫기) — 폰에서는 무대 위에 펼친다 */}
          <div data-testid="escape-rank-panel" className={`esc-stage-scroll absolute inset-x-2 bottom-2 top-14 z-30 rounded-2xl border border-white/10 bg-[#0b1226]/95 p-3 text-white shadow-2xl lg:static lg:inset-auto lg:z-auto lg:w-[300px] lg:shrink-0 lg:bg-[#0b1226] lg:shadow-none ${showRank ? 'block' : 'hidden'} lg:block`}>
            <p className="flex items-center justify-between text-[12px] font-bold text-indigo-200">
              <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5" /> 실시간 순위</span>
              {room?.code ? <span className="text-[10.5px] font-semibold text-white/40">{players.length}명</span> : null}
            </p>
            {room?.code ? (
              <ul data-testid="escape-live-rank" className="mt-2 max-h-[300px] space-y-1 overflow-y-auto">
                {players.map((p, i) => {
                  const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0;
                  return (
                    <li
                      key={p.pid}
                      className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] ${
                        p.pid === myPid ? 'bg-indigo-500/20 ring-1 ring-inset ring-indigo-400/40' : 'bg-white/[0.03]'
                      }`}
                    >
                      <span className={`flex h-4.5 w-4.5 h-5 w-5 items-center justify-center rounded-md text-[10px] font-black ${i === 0 ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/60'}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                      <span className={`shrink-0 font-mono text-[10.5px] font-bold ${done ? 'text-emerald-300' : 'text-white/45'}`}>
                        {done ? formatEscapeKorean(p.escaped_ms) : `${p.doors || 0}/${level?.doorTotal ?? 0}문`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-2 space-y-2 rounded-xl bg-white/[0.03] p-2.5 text-[11px] text-white/50">
                <p>혼자 연습 기록(이 기기)</p>
                {ESCAPE_COURSES.map((c) => (
                  <p key={c.id} className="flex justify-between">
                    <span>{c.label}</span>
                    <span className="font-mono font-bold text-white/70">{best[c.id] ? formatEscapeKorean(best[c.id]) : '—'}</span>
                  </p>
                ))}
              </div>
            )}
            <div className="mt-2 rounded-xl bg-white/[0.03] p-2.5 text-[10.5px] leading-relaxed text-white/45">
              정답 <b className="text-emerald-300">{correct}</b> × +{SCORE_CORRECT}점 · 오답 <b className="text-rose-300">{wrong}</b> × {SCORE_WRONG}점
              <br />= 점수 <b className="text-white/80">{score}점</b>
              <br />{room?.code ? '오답 시 정답 비공개 · 1.5초 뒤 새 문제 (시간 계속 흐름)' : '오답 시 정답·해설 확인 후 [확인]으로 계속 (시간 계속 흐름)'}
              {myRank ? <><br />현재 <b className="text-white/70">{myRank}위</b></> : null}
            </div>
          </div>
        </div>

        {quiz ? <QuizModal quiz={quiz} onAnswer={answerQuiz} onTimeout={timeoutQuiz} onAck={acknowledgeWrong} score={score} /> : null}
      </div>
    );
  }

  if (screen === 'result') {
    const players = sortEscapePlayers(mergeSelf((room?.players || []).filter((p) => !p.left)));
    const escaped = players.filter((p) => Number.isFinite(p.escaped_ms) && p.escaped_ms > 0);
    const ms = finished?.ms || 0;
    const faster = escaped.filter((p) => p.pid !== myPid && p.escaped_ms < ms).length;
    const rank = faster + 1;
    const totalDoors = level?.doorTotal ?? 0;
    const sheet = buildEscapeSheet(answersLog);
    return (
      <Panel>
        <div className="space-y-3">
          <div data-testid="escape-result" className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#101a3a] to-[#1d1245] p-5 text-white">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold tracking-wider text-emerald-300">
              <DoorOpen className="h-4 w-4" /> 탈출 성공
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p className="text-[38px] font-black leading-none tracking-tight">{formatEscapeKorean(ms)}</p>
              {room?.code && rank > 0 ? (
                <p data-testid="escape-result-rank" className="rounded-full bg-amber-400 px-3 py-1 text-[13px] font-black text-slate-900">
                  {rank}등 / {players.length}명 참가
                </p>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: '탈출 시간', value: formatEscapeClock(ms), testId: 'escape-result-time' },
                { label: '문 통과', value: `${doorsDone}/${totalDoors}`, testId: 'escape-result-doors' },
                { label: '문제 점수', value: `${score}점`, testId: 'escape-result-score' },
              ].map((card) => (
                <div key={card.label} className="rounded-xl bg-white/[0.06] px-3 py-2">
                  <p className="text-[10px] font-bold text-white/40">{card.label}</p>
                  <p data-testid={card.testId} className="mt-0.5 text-[15px] font-black tabular-nums">{card.value}</p>
                </div>
              ))}
            </div>
            <p data-testid="escape-result-detail" className="mt-2 rounded-xl bg-white/[0.06] px-3 py-2 text-[11.5px] font-semibold text-white/70">
              정답 <b className="text-emerald-300">{correct}문제</b> × +{SCORE_CORRECT}점 = <b className="text-white/85">{correct * SCORE_CORRECT}점</b>
              {' · '}오답 <b className="text-rose-300">{wrong}문제</b> × {SCORE_WRONG}점 = <b className="text-white/85">{wrong * SCORE_WRONG}점</b>
              {' · '}최종 <b className="text-amber-300">{score}점</b>
              {score === 0 && wrong > 0 ? ' (0점보다 낮아지지 않아 0점)' : ''}
            </p>

            {!room?.code ? (
              <p className="mt-2 text-[11.5px] text-white/50">
                최고 기록 <b className="text-white/80">{best[level?.course] ? formatEscapeKorean(best[level.course]) : formatEscapeKorean(ms)}</b>
                {' · '}
                {variant === 'student' ? '이 기기에도 저장되고 방탈랭킹에 기록됩니다' : '기록은 이 기기에만 저장됩니다'}
              </p>
            ) : null}

            {/* 🔑 방탈랭킹 저장 결과 — 학생 포털에서 완주한 경우에만 */}
            {variant === 'student' ? (
              <p
                data-testid="escape-result-rank-save"
                data-status={rankSave?.status || 'idle'}
                className={`mt-2 rounded-xl px-3 py-2 text-[11.5px] font-bold ${
                  rankSave?.status === 'error'
                    ? 'bg-rose-400/10 text-rose-200'
                    : 'bg-emerald-400/10 text-emerald-200'
                }`}
              >
                {rankSave?.status === 'saved'
                  ? `🔑 방탈랭킹 저장 완료 · ${level?.course || course} 코스 ${rankSave.rank ? `${rankSave.rank}위` : ''} · 최단 ${formatEscapeKorean(rankSave.best_ms)} · 탈출 ${rankSave.escape_count}회`
                  : rankSave?.status === 'error'
                    ? '🔑 방탈랭킹 저장에 실패했습니다 — 잠시 뒤 다시 도전하면 기록이 남습니다'
                    : '🔑 방탈랭킹에 기록을 저장하는 중…'}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {room?.code ? (
                <button
                  type="button"
                  data-testid="escape-result-board-toggle"
                  onClick={() => setBoardOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-2 text-[12px] font-bold hover:bg-white/20"
                >
                  <Radio className="h-3.5 w-3.5" /> {boardOpen ? '현황판 닫기' : '전체 현황판 보기'}
                </button>
              ) : null}
              <button
                type="button"
                data-testid="escape-result-retry"
                onClick={() => (room?.code ? leaveToSetup() : startSolo())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-[12px] font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {room?.code ? '방 나가기' : '새 미로에 다시 도전'}
              </button>
              <button
                type="button"
                onClick={isHost ? closeRoomForAll : exitToSetup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[12px] font-bold hover:bg-white/20"
              >
                {isHost ? '방 닫고 처음으로' : '처음으로'}
              </button>
            </div>
          </div>

          {/* 📋 오답지 — 혼자 공부(솔로) 결과 화면에서 이번 판의 틀린 문제·맞힌 문제를 바로 펼쳐 본다 */}
          {!room?.code ? (
            <div data-testid="escape-result-sheet-wrap" className="rounded-2xl border border-white/10 bg-[#0b1226] p-4 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-black text-indigo-200">
                  📋 오답지 <span className="text-[11px] font-bold text-white/45">이번 판에서 푼 문제 · 내 답 · 정답 · 해설</span>
                </p>
                <button
                  type="button"
                  data-testid="escape-result-sheet-toggle"
                  onClick={() => setSheetOpen((v) => !v)}
                  className="rounded-xl bg-white/10 px-3 py-1.5 text-[11.5px] font-bold text-white/80 hover:bg-white/20"
                >
                  {sheetOpen ? '오답지 접기' : `오답지 펼쳐 보기 (틀린 ${sheet.wrong.length} · 맞힌 ${sheet.correct.length})`}
                </button>
              </div>
              {sheetOpen ? (
                <div data-testid="escape-result-sheet" className="mt-3 space-y-3">
                  {sheet.wrong.length ? (
                    <section data-testid="escape-sheet-wrong">
                      <p className="mb-1.5 text-[11.5px] font-black text-rose-300">틀린 문제 {sheet.wrong.length}</p>
                      <ul className="space-y-2">
                        {sheet.wrong.map((r, i) => (
                          <li
                            key={`w-${i}`}
                            data-testid="escape-sheet-item"
                            data-result="wrong"
                            className="rounded-xl border border-rose-300/25 bg-rose-400/[0.06] px-3 py-2.5"
                          >
                            <p className="text-[12.5px] font-bold text-white">Q. {r.prompt}</p>
                            <p className="mt-1 text-[11.5px] font-semibold text-rose-200">
                              내 답 · {r.wrongAnswer || '(무응답)'}{r.laterCorrect ? ' (다시 맞힘)' : ''}
                            </p>
                            <p className="text-[11.5px] font-semibold text-emerald-200">정답 · {r.answer}</p>
                            {r.explanation ? <p className="mt-1 text-[11px] leading-relaxed text-white/55">💡 {r.explanation}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                  {sheet.correct.length ? (
                    <section data-testid="escape-sheet-correct">
                      <p className="mb-1.5 text-[11.5px] font-black text-emerald-300">맞힌 문제 {sheet.correct.length}</p>
                      <ul className="space-y-2">
                        {sheet.correct.map((r, i) => (
                          <li
                            key={`c-${i}`}
                            data-testid="escape-sheet-item"
                            data-result="correct"
                            className="rounded-xl border border-emerald-300/25 bg-emerald-400/[0.06] px-3 py-2.5"
                          >
                            <p className="text-[12.5px] font-bold text-white">Q. {r.prompt}</p>
                            <p className="mt-1 text-[11.5px] font-semibold text-white/65">내 답 · {r.myAnswer}</p>
                            <p className="text-[11.5px] font-semibold text-emerald-200">정답 · {r.answer}</p>
                            {r.explanation ? <p className="mt-1 text-[11px] leading-relaxed text-white/55">💡 {r.explanation}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                  {!sheet.wrong.length && !sheet.correct.length ? (
                    <p className="text-[11.5px] text-white/45">이번 판에 기록된 문제가 없어요.</p>
                  ) : null}
                  <p className="text-[11px] text-white/45">
                    틀린 문제는 오답노트에 저장돼요.{' '}
                    {variant === 'student' ? (
                      <Link to="/wrong-notebook?game=ESCAPE" data-testid="escape-sheet-notebook-link" className="font-bold text-indigo-300 underline">
                        오답노트에서 복습하기 →
                      </Link>
                    ) : (
                      <span className="font-semibold text-white/60">학생으로 로그인하면 [오답노트]에서도 복습할 수 있어요.</span>
                    )}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <p data-testid="escape-result-notebook-note" className="rounded-2xl border border-white/10 bg-[#0b1226] px-4 py-3 text-[11.5px] font-semibold text-white/55">
              틀린 문제의 정답·해설은 오답노트에 저장됐어요.{' '}
              {variant === 'student' ? (
                <Link to="/wrong-notebook?game=ESCAPE" className="font-bold text-indigo-300 underline">
                  오답노트에서 복습하기 →
                </Link>
              ) : (
                <span className="font-semibold text-white/60">학생으로 로그인하면 [오답노트]에서도 복습할 수 있어요.</span>
              )}
            </p>
          )}

          {room?.code && (boardOpen || spectatorHost) ? (
            <EscapeStatusBoard
              room={room ? { ...room, players: mergeSelf(room.players || []) } : null}
              level={level}
              selfPid={myPid}
              watchPid={watchPid}
              onWatch={(pid) => {
                setWatchPid(pid);
                watchPidRef.current = pid;
                setEscapeWatch(room?.code, pid).catch(() => {});
              }}
            />
          ) : null}

          {!room?.code ? null : (
            <ul className="space-y-1 rounded-2xl border border-slate-200 bg-white p-3">
              {players.map((p, i) => {
                const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0;
                return (
                  <li key={p.pid} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] ${p.pid === myPid ? 'bg-indigo-50' : ''}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black ${i === 0 ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-500'}`}>{i + 1}</span>
                    <span className="flex-1 truncate font-bold text-slate-800">{p.name}{p.pid === myPid ? ' (나)' : ''}</span>
                    <span className="font-mono text-[11px] font-bold text-slate-500">{p.doors || 0}/{totalDoors}문</span>
                    <span className={`w-[74px] text-right font-mono text-[11px] font-bold ${done ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {done ? formatEscapeKorean(p.escaped_ms) : '탈출 중'}
                    </span>
                    <span className="w-[46px] text-right text-[10.5px] font-bold text-slate-400">{p.score || 0}점</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Panel>
    );
  }

  /* ---------------- 설정(입구) ---------------- */

  return (
    <Panel>
      {closedNotice ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" data-testid="escape-room-closed">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
            <p className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-500">
              <LogOut className="h-5 w-5" />
            </p>
            <p className="mt-3 text-[15px] font-black text-slate-900">방이 종료되었어요</p>
            <p className="mt-1 break-keep text-[12.5px] leading-relaxed text-slate-600">{closedNotice}</p>
            <button
              type="button"
              data-testid="escape-room-closed-ok"
              onClick={() => setClosedNotice('')}
              className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-[13px] font-black text-white hover:bg-indigo-500"
            >
              로비로 이동
            </button>
          </div>
        </div>
      ) : null}
      <div data-testid="escape-game" className="rounded-2xl border border-white/10 bg-[#0b1226] overflow-hidden text-white">
        <div className="border-b border-white/5 bg-gradient-to-br from-indigo-600/20 to-violet-600/10 px-4 py-4 sm:px-6">
          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-indigo-300">
            <Compass className="h-3.5 w-3.5" /> MAZE ESCAPE · 영어 퀴즈 방탈출
            <button
              type="button"
              data-testid="tutorial-help-btn"
              aria-label={tutorialUi('help', uiLang)}
              onClick={() => setTutOpen(true)}
              className="ml-auto rounded-full border border-amber-300/60 bg-amber-400/15 px-3 py-1 text-[11.5px] font-extrabold text-amber-200 hover:bg-amber-400/25"
            >
              ? {tutorialUi('help', uiLang)}
            </button>
          </p>
          <h2 className="mt-1 text-[20px] font-black tracking-tight sm:text-[24px]">
            미로를 걸어 잠긴 문을 열고 탈출하세요 🗝️
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-white/55">
            문에 닿으면 플레이온 문제은행에서 영어 문제(⌨️ 타이핑 · 🧩 문장 나열 · 4지선다)가 열립니다.
            <b className="text-white/75"> 혼자 공부</b>에서는 틀리면 정답·해설을 천천히 보고 [확인]을 누르면 계속하며, 끝나면 오답지와 오답노트로 다시 공부할 수 있어요.
            <b className="text-white/75"> 1:1·학원 단체 대결</b>에서는 틀리면 정답을 알려 주지 않고 1.5초 뒤 다른 새 문제가 나옵니다.
            마지막 문은 3~5문제를 연속으로 맞히는 👑 보스 미션입니다.
            {academyName ? ` ${academyName} 학생도 같은 게임을 합니다.` : ''}
          </p>
        </div>

        <div className="space-y-4 px-4 py-4 sm:px-6" data-testid="escape-setup">
          {/* 모드 */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/40">모드</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {MODES.map(({ id, label, icon: Icon, desc }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`escape-mode-${id}`}
                  onClick={() => { setMode(id); setTeacherWatch(id === 'class'); setNotice(''); }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    mode === id ? 'border-indigo-400 bg-indigo-500/20' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-[12.5px] font-black"><Icon className="h-3.5 w-3.5 text-indigo-300" /> {label}</p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-white/45">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 코스 */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/40">난이도 · 문제</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ESCAPE_COURSES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`escape-course-${c.id}`}
                  onClick={() => setCourse(c.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    course === c.id ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <p className="text-[12.5px] font-black">{c.label}</p>
                  <p className="mt-0.5 text-[10px] leading-snug text-white/45">{c.tagline}</p>
                  <p className="mt-1 text-[10px] font-bold text-amber-200/80" data-testid={`escape-course-count-${c.id}`}>
                    문제 {escapeQuizBreakdown(c.id).total}문항
                  </p>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10.5px] font-bold leading-relaxed text-amber-200/80" data-testid="escape-mission-summary">
              ⌨️ 타이핑 · 🧩 문장 나열 · 4지선다가 골고루 섞이고, 마지막 문은 👑 보스 미션(연속 3~5문제)입니다
            </p>
            {sourceMode === 'set' && setSource ? (
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-emerald-200/80" data-testid="escape-set-summary">
                <b className="text-emerald-100">{activeSet?.title}</b> · {setItemCount(activeSet)}문항 —{' '}
                4지선다 {setSource.choice.length} · ⌨️ 타이핑 {setSource.typing.length} · 🧩 문장 나열 {setSource.order.length}
                {' '}· 잠긴 문 {ESCAPE_COURSES.find((c) => c.id === course)?.doors ?? 0}개에 한 문제씩
                {(!setSource.choice.length || !setSource.typing.length || !setSource.order.length) ? ' (없는 종류는 문제은행에서 채워요)' : ''}
              </p>
            ) : (
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-white/40" data-testid="escape-course-summary">
                {ESCAPE_COURSES.find((c) => c.id === course)?.desc} · 이 코스 문제은행{' '}
                <b className="text-white/65">{escapeQuizBreakdown(course).total}문항</b>
                (문법 {escapeQuizBreakdown(course).grammar} · 어휘·독해 {escapeQuizBreakdown(course).vocab} · 그림 {escapeQuizBreakdown(course).picture})에서
                잠긴 문 {ESCAPE_COURSES.find((c) => c.id === course)?.doors ?? 0}개에 한 문제씩 랜덤 출제
                {' · '}코스마다 문제 내용이 달라요
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[10.5px] text-white/35">
              <span>잠긴 문(🔒)에 닿으면 영어 문제가 열립니다</span>
              <span className="text-white/20">·</span>
              <span>십자 버튼을 길게 누르면 계속 이동</span>
            </div>
          </div>

          {/* 문제 소스 — 기본 문제은행 vs 우리 학원이 올린 문제 */}
          <div data-testid="escape-source">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/40">문제 소스</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="escape-source-bank"
                onClick={chooseBank}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  sourceMode === 'bank' ? 'border-indigo-400 bg-indigo-500/20' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <p className="text-[12.5px] font-black">기본 문제</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-white/45">플레이온 문제은행 · 초등~수능</p>
              </button>
              <button
                type="button"
                data-testid="escape-source-set"
                onClick={() => {
                  setSourceMode('set');
                  if (setOptions.length === 1) loadSetById(setOptions[0].id);
                  else if (!activeSet && setId) loadSetById(setId);
                }}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  sourceMode === 'set' ? 'border-emerald-300 bg-emerald-500/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <p className="text-[12.5px] font-black">우리 학원 업로드 문제</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-white/45">
                  {setOptions.length ? `올린 세트 ${setOptions.length}개` : '선생님이 올린 문제 세트'}
                </p>
              </button>
            </div>

            {sourceMode === 'set' && (
              <div className="mt-2 space-y-1.5">
                {activeSet ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300/40 bg-emerald-500/10 px-3 py-2">
                    <span className="text-[12px] font-black text-emerald-100">{activeSet.title}</span>
                    <span className="text-[10.5px] text-emerald-200/70">
                      {activeSet.level_tag} · {setItemCount(activeSet)}문항
                    </span>
                    <button
                      type="button"
                      onClick={chooseBank}
                      className="ml-auto rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white/70 hover:bg-white/20"
                    >
                      해제
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {setOptions.length > 0 && (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {setOptions.map((set) => (
                          <button
                            key={set.id}
                            type="button"
                            data-testid={`escape-set-${set.id}`}
                            onClick={() => loadSetById(set.id)}
                            className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left hover:border-emerald-300/50"
                          >
                            <p className="truncate text-[11.5px] font-bold text-white/85">{set.title}</p>
                            <p className="text-[10px] text-white/40">{set.level_tag} · {setItemCount(set)}문항</p>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-1.5">
                      <input
                        data-testid="escape-set-code"
                        value={setCodeInput}
                        onChange={(e) => setSetCodeInput(e.target.value)}
                        placeholder="세트 링크 또는 코드 (선생님이 준 링크 붙여넣기)"
                        className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-2 text-[11.5px] text-white placeholder:text-white/25 focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        data-testid="escape-set-load"
                        onClick={() => {
                          const raw = setCodeInput.trim();
                          const match = raw.match(/[?&]set=([^&\s]+)/);
                          const id = match ? decodeURIComponent(match[1]) : raw;
                          if (id) loadSetById(id);
                        }}
                        className="shrink-0 rounded-lg bg-white/15 px-3 py-2 text-[11.5px] font-black hover:bg-white/25"
                      >
                        불러오기
                      </button>
                    </div>
                    {setError ? <p className="text-[10.5px] font-semibold text-rose-300">{setError}</p> : null}
                    {!academyId && !setOptions.length ? (
                      <p className="text-[10.5px] leading-relaxed text-white/35">
                        학원 학생·선생님은 로그인하면 우리 학원 세트가 여기에 바로 나옵니다.
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 이름 */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/40">내 이름(순위표에 표시)</span>
              <input
                data-testid="escape-name"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 12))}
                placeholder="예: 지민"
                className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-[13px] font-semibold text-white placeholder:text-white/25 focus:border-indigo-400 focus:outline-none"
              />
            </label>
            {mode === 'class' ? (
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/40">방 인원수 (2~{ESCAPE_MAX_PLAYERS}명)</span>
                <select
                  data-testid="escape-capacity"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-[13px] font-semibold text-white focus:border-indigo-400 focus:outline-none"
                >
                  {Array.from({ length: ESCAPE_MAX_PLAYERS - 1 }, (_, i) => i + 2).map((n) => (
                    <option key={n} value={n} className="text-slate-900">{n}명</option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <p className="text-[11px] font-bold text-white/40">방 인원수</p>
                <p className="mt-0.5 text-[13px] font-black">{mode === 'duel' ? '2명 (1:1)' : '혼자 (방 없이 바로)'}</p>
              </div>
            )}
          </div>

          {mode === 'class' ? (
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <input
                type="checkbox"
                data-testid="escape-host-spectator"
                checked={teacherWatch}
                onChange={(e) => setTeacherWatch(e.target.checked)}
                className="h-4 w-4 accent-indigo-500"
              />
              <span className="text-[11.5px] font-semibold text-white/70">
                방장(선생님)은 관전만 — 시작하면 2분할 중계 화면으로 봅니다
              </span>
            </label>
          ) : null}

          <div className="space-y-3">
            {mode === 'solo' ? (
              <button
                type="button"
                data-testid="escape-solo-start"
                onClick={startSolo}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-[14px] font-black shadow-lg shadow-indigo-900/40"
              >
                <Play className="h-4 w-4" /> {course} 미로 탈출 시작
              </button>
            ) : (
              <button
                type="button"
                data-testid="escape-create-room"
                disabled={busy}
                onClick={createRoom}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-[14px] font-black shadow-lg shadow-indigo-900/40 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />} 방 만들기
                <span className="text-[11px] font-bold text-white/70">({mode === 'duel' ? '2명' : `${capacity}명`} · {course})</span>
              </button>
            )}

            {/* 방 코드 입장은 모드와 상관없이 항상 보인다 — 친구가 준 코드가 있을 때 모드를 먼저 고르느라 헤매지 않게 */}
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">방 코드로 입장</p>
              <div className="mt-1.5 flex gap-2">
                <input
                  data-testid="escape-join-code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="6자리 코드"
                  className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 font-mono text-[15px] font-black tracking-[0.2em] text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-white/25 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="escape-join"
                  disabled={busy}
                  onClick={() => joinRoom()}
                  className="shrink-0 rounded-lg bg-white/15 px-4 py-2.5 text-[12.5px] font-black hover:bg-white/25 disabled:opacity-50"
                >
                  입장
                </button>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-white/40">
                같은 기기에서 두 사람(1:1)로 시험하려면{' '}
                <a
                  data-testid="escape-new-player-link"
                  className="font-bold text-indigo-300 underline"
                  href={`${window.location.origin}${window.location.pathname}#/escape?newPlayer=1${joinCode.length === 6 ? `&room=${joinCode}` : ''}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  두 번째 참가자로 열기
                </a>
                {' '}— 이 탭만 새 참가자가 됩니다.
              </p>
            </div>
          </div>

          {notice ? (
            <p data-testid="escape-notice" className="flex items-center gap-1 rounded-lg bg-rose-500/10 px-2.5 py-2 text-[11.5px] font-bold text-rose-200">
              <AlertCircle className="h-3.5 w-3.5" /> {notice}
            </p>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { icon: ShieldQuestion, title: '잠긴 문 = 영어 문제', desc: '문제은행에서 랜덤 · 정답 100점' },
              { icon: Footprints, title: '혼자·1:1·30명', desc: '방 코드 하나로 같은 미로 레이스' },
              { icon: Sparkles, title: '추가 서버비 0원', desc: '문을 열 때만 저장 · 3초 폴링' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl bg-white/[0.03] px-3 py-2">
                <p className="flex items-center gap-1 text-[11.5px] font-bold"><Icon className="h-3.5 w-3.5 text-indigo-300" /> {title}</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-white/40">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      {tutOpen && <GameTutorialOverlay gameKey="ESCAPE" open={tutOpen} onClose={() => setTutOpen(false)} />}
    </Panel>
  );
}

function Panel({ children }) {
  return <div className="mx-auto w-full max-w-3xl">{children}</div>;
}

function QuizModal({ quiz, onAnswer, onTimeout, onAck, score = 0 }) {
  const q = quiz.q;
  const answered = !!quiz.result;
  // 대회(실시간 대결·학원 단체)에서 틀렸을 때 — 정답·해설을 숨기고 "틀렸어요!"만 보여 준다
  const hiddenWrong = quiz.result === 'wrong' && !!quiz.hiddenWrong;
  // 혼자 공부에서 틀렸을 때 — 정답·해설을 읽고 [확인]을 눌러야 창이 닫힌다
  const awaitAck = quiz.result === 'wrong' && !!quiz.awaitAck;
  const [leftMs, setLeftMs] = useState(() => Math.max(0, quiz.deadline - Date.now()));
  const firedRef = useRef(false);
  const type = q.type || 'choice';
  const isBoss = !!quiz.boss;
  const need = quiz.need || 1;
  const streak = quiz.streak || 0;
  // 진행 라벨은 '지금 몇 번째 문제인지'(step+1)를 보여 준다 — 완료 개수(streak)를 쓰면 1 작게 보인다.
  const progressLabel = bossProgress(Math.max(1, Math.min(need, (quiz.step || 0) + 1)), need);
  const questionNo = Math.max(1, Math.min(need, (quiz.step || 0) + 1));

  useEffect(() => {
    firedRef.current = false;
    // 새 문제(보스 다음 문제 포함)는 가득 찬 시간에서 다시 센다
    setLeftMs(Math.max(0, quiz.deadline - Date.now()));
  }, [quiz.deadline]);

  useEffect(() => {
    if (answered) return undefined;
    const t = setInterval(() => {
      const left = Math.max(0, quiz.deadline - Date.now());
      setLeftMs(left);
      if (left <= 0 && !firedRef.current) {
        firedRef.current = true;
        if (onTimeout) onTimeout();
      }
    }, 200);
    return () => clearInterval(t);
  }, [answered, quiz.deadline, onTimeout]);

  /* 타이핑 입력값 · 나열 칩 — 다음 문제로 넘어가면 비운다 */
  const [typed, setTyped] = useState('');
  // 이동키를 누른 채 문이 열리면 남은 키('d')가 입력창에 먼저 들어간다 → 키가 조용해진 뒤에 포커스한다.
  const typingInputRef = useTypingFocusGate(type === MISSION_TYPING && !answered, `${quiz.doorId}:${quiz.step || 0}`, () => setTyped(''));
  const [placed, setPlaced] = useState([]);
  useEffect(() => {
    setTyped('');
    setPlaced([]);
  }, [q.id, quiz.step]);

  const chips = (q.tokens || []).map((word, i) => ({ id: i, word }));
  const placedWords = placed.map((id) => chips[id]?.word).filter((w) => w !== undefined);
  const remaining = chips.filter((c) => !placed.includes(c.id));
  const canSubmitTyping = !answered && typed.trim().length > 0;
  const canSubmitOrder = !answered && chips.length > 0 && placed.length === chips.length;

  const leftSec = Math.max(0, Math.ceil(leftMs / 1000));
  const totalSec = quiz.seconds || 30;
  const barPct = Math.max(0, Math.min(100, (leftMs / (totalSec * 1000)) * 100));
  const catLabel = type === MISSION_TYPING ? '타이핑' : type === MISSION_ORDER ? '문장 나열'
    : (q.unit || (q.gameCode === 'GAME-003' ? '문법' : q.gameCode === 'GAME-007' ? '그림·단어' : '어휘·독해'));

  return (
    <div className="esc-quiz-wrap" data-testid="escape-quiz">
      <div className="esc-quiz-card rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-slate-900">
          <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-black">
            <Lock className="h-4 w-4 shrink-0" /> <span className="truncate">잠긴 문 · 영어 문제</span>
          </p>
          <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
            {isBoss ? (
              <span data-testid="escape-quiz-boss-badge" className="rounded-md bg-slate-900/15 px-1.5 py-0.5 text-[10.5px] font-black">
                👑 보스 {progressLabel}
              </span>
            ) : null}
            <span data-testid="escape-quiz-timer" data-left={leftSec} data-total={totalSec} className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-black ${leftSec <= 10 && !answered ? 'bg-rose-600 text-white' : 'bg-white/40 text-slate-900'}`}>
              ⏱ {leftSec}초
            </span>
            <p className="font-mono text-[10.5px] font-bold opacity-70">{catLabel}</p>
          </div>
        </div>
        <div className="h-1.5 w-full bg-amber-200/60">
          <div className={`h-full transition-[width] duration-200 ${leftSec <= 10 && !answered ? 'bg-rose-500' : 'bg-amber-500'}`} style={{ width: `${answered ? 100 : barPct}%` }} />
        </div>
        <div className="esc-quiz-body px-4 py-3">
          {isBoss ? (
            <div className="mb-2 flex items-center gap-1.5">
              <span data-testid="escape-quiz-boss-progress" data-streak={streak} data-need={need} className="flex items-center gap-1">
                {Array.from({ length: need }).map((_, i) => (
                  <span key={i} className={`h-2 w-2 rounded-full ${i < streak ? 'bg-amber-500' : 'bg-slate-300'}`} />
                ))}
                <span className="ml-1 text-[11px] font-black text-amber-700">{progressLabel}</span>
              </span>
              {!answered ? (
                <span data-testid="escape-quiz-boss-intro" className="text-[10.5px] font-bold text-amber-700">
                  {need}개를 연속으로 맞히면 문이 열립니다 · 하나라도 틀리면 처음부터
                </span>
              ) : null}
            </div>
          ) : null}
          {type === MISSION_TYPING ? (
            <span data-testid="escape-quiz-type" data-type={type} className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700">⌨️ 타이핑</span>
          ) : type === MISSION_ORDER ? (
            <span data-testid="escape-quiz-type" data-type={type} className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700">🧩 문장 나열</span>
          ) : null}
          {q.image ? (
            <figure className="mb-2" data-testid="escape-quiz-figure">
              <img
                src={q.image}
                alt={q.imageLabel || '교재 그림'}
                data-testid="escape-quiz-image"
                className="mx-auto max-h-[30vh] w-full rounded-lg border border-slate-200 bg-white object-contain"
              />
              {(() => {
                // 그림 설명이 정답을 담고 있으면 숨긴다 (정답 노출 방지)
                const label = String(q.imageLabel || '').toLowerCase();
                const answer = String(q.answer || '').toLowerCase();
                if (!label) return null;
                const spoils = label === answer || (answer.length >= 3 && (label.includes(answer) || answer.includes(label)));
                if (spoils) return null;
                return <figcaption className="mt-1 text-center text-[10.5px] font-semibold text-slate-400">{q.imageLabel}</figcaption>;
              })()}
            </figure>
          ) : null}
          {q.card ? (
            <div className="mb-2 flex justify-center">
              <PictureCard emoji={q.card} size="sm" ariaLabel="문제 그림 카드" />
            </div>
          ) : null}
          {q.passage ? (
            <p className="mb-2 max-h-24 overflow-y-auto rounded-lg bg-slate-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-slate-600">{q.passage}</p>
          ) : null}
          <p data-testid="escape-quiz-prompt" className="text-[15px] font-black leading-snug text-slate-900">{q.prompt}</p>
          {q.hint ? <p className="mt-1 text-[11px] font-bold text-slate-500" data-testid="escape-quiz-hint">힌트 · {q.hint}</p> : null}

          {/* ⌨️ 영어 타이핑 */}
          {type === MISSION_TYPING ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSubmitTyping) onAnswer(typed);
              }}
            >
              <input
                ref={typingInputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={answered}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-label="영어 타이핑"
                data-testid="escape-quiz-typing-input"
                placeholder="영어로 입력하세요"
                className={`esc-quiz-input min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-[16px] font-bold outline-none transition ${
                  answered
                    ? (quiz.result === 'correct' ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'border-rose-300 bg-rose-50 text-rose-700')
                    : 'border-slate-200 bg-white text-slate-800 focus:border-indigo-400'
                }`}
              />
              <button
                type="submit"
                disabled={!canSubmitTyping}
                data-testid="escape-quiz-submit"
                className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2.5 text-[12.5px] font-black text-white disabled:opacity-40"
              >
                확인
              </button>
            </form>
          ) : null}

          {/* 🧩 문장 순서 나열 */}
          {type === MISSION_ORDER ? (
            <div className="mt-3">
              <div
                data-testid="escape-quiz-order-answer"
                className={`flex min-h-[52px] flex-wrap items-center gap-1.5 rounded-xl border-2 border-dashed px-2 py-2 ${
                  answered
                    ? (quiz.result === 'correct' ? 'border-emerald-400 bg-emerald-50/60' : 'border-rose-300 bg-rose-50/60')
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                {placedWords.length === 0 ? (
                  <span className="px-1 text-[11.5px] text-slate-400">단어 칩을 눌러 문장을 만드세요. 놓은 칩을 다시 누르면 돌아옵니다.</span>
                ) : placedWords.map((word, i) => (
                  <button
                    key={`placed-${placed[i]}`}
                    type="button"
                    disabled={answered}
                    onClick={() => setPlaced((cur) => cur.filter((id) => id !== placed[i]))}
                    data-testid="escape-quiz-order-placed"
                    className="rounded-lg bg-indigo-600 px-2 py-1 text-[12.5px] font-bold text-white"
                  >
                    {word}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="escape-quiz-order-pool">
                {remaining.map((chip) => (
                  <button
                    key={`chip-${chip.id}`}
                    type="button"
                    disabled={answered}
                    onClick={() => setPlaced((cur) => [...cur, chip.id])}
                    data-testid="escape-quiz-order-chip"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50"
                  >
                    {chip.word}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!canSubmitOrder}
                onClick={() => onAnswer(placedWords)}
                data-testid="escape-quiz-submit"
                className="mt-2 w-full rounded-xl bg-slate-900 px-3 py-2.5 text-[12.5px] font-black text-white disabled:opacity-40"
              >
                확인
              </button>
            </div>
          ) : null}

          {/* 4지선다 */}
          {type !== MISSION_TYPING && type !== MISSION_ORDER ? (
            <div className="mt-3 space-y-1.5">
              {(q.options || []).map((opt, i) => {
                const chosen = quiz.choice === opt;
                const isAnswer = String(opt) === String(q.answer);
                let tone = 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300';
                // 대회 모드 오답에서는 정답 보기를 표시하지 않는다(정답 노출 방지)
                if (answered && isAnswer && !hiddenWrong) tone = 'border-emerald-400 bg-emerald-50 text-emerald-800';
                else if (answered && chosen) tone = 'border-rose-300 bg-rose-50 text-rose-700';
                return (
                  <button
                    key={`${opt}-${i}`}
                    type="button"
                    data-testid={`escape-quiz-option-${i}`}
                    disabled={answered}
                    onClick={() => onAnswer(opt)}
                    className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[13px] font-bold transition disabled:cursor-default ${tone}`}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-black text-slate-500">{(i + 1)}</span>
                    <span className="min-w-0 flex-1">{opt}</span>
                    {answered && isAnswer && !hiddenWrong ? <Check className="h-4 w-4 shrink-0 text-emerald-600" /> : null}
                    {answered && chosen && !isAnswer ? <X className="h-4 w-4 shrink-0 text-rose-500" /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {answered ? (
            <div
              data-testid="escape-quiz-feedback"
              data-result={quiz.result}
              className={`mt-3 rounded-xl px-3 py-2 text-[11.5px] font-bold ${quiz.result === 'correct' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
            >
              {quiz.result === 'correct' ? (
                <>
                  <span data-testid="escape-quiz-score">
                    {isBoss
                      ? (streak >= need ? '보스 미션 성공! 🔑 문이 열립니다' : `정답! 다음 문제로 → ${bossProgress(questionNo, need)}`)
                      : '정답! 🔑 문이 열립니다'}
                    {' '}· +100점 (지금 {score}점)
                  </span>
                  {(q.why || q.explanation) ? <p className="mt-1 font-semibold text-slate-500">{q.why || q.explanation}</p> : null}
                </>
              ) : hiddenWrong ? (
                <span data-testid="escape-quiz-score">
                  <b>틀렸어요!</b> 1.5초 뒤 문이 다시 열리고 다른 문제가 나옵니다 · −25점 (지금 {score}점)
                </span>
              ) : (
                <>
                  <span data-testid="escape-quiz-score">
                    {isBoss ? '보스 미션 실패 — 진행도가 0으로 돌아갑니다. ' : '아쉬워요. '}
                    정답은 <b data-testid="escape-quiz-answer">{q.answer}</b> · −25점 (지금 {score}점)
                  </span>
                  {(q.why || q.explanation) ? (
                    <p data-testid="escape-quiz-explanation" className="mt-1 font-semibold text-slate-500">{q.why || q.explanation}</p>
                  ) : null}
                  {awaitAck ? (
                    <button
                      type="button"
                      data-testid="escape-quiz-ack"
                      onClick={onAck}
                      className="mt-2 w-full rounded-xl bg-slate-900 px-3 py-2.5 text-[12.5px] font-black text-white shadow hover:bg-slate-800"
                    >
                      확인 · 계속하기
                    </button>
                  ) : null}
                </>
              )}
            </div>
          ) : (
            <p className="mt-2 text-center text-[10.5px] text-slate-400">
              정답 1개 +100점 · 오답 −25점 · <b className="text-slate-500">시간 초과는 감점 없이 다시 도전</b>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
