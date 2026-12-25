import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Mic,
  Square,
  Send,
  Volume2,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wand2,
  ShieldCheck,
  MessageSquare,
  Zap,
  Boxes,
  Image as ImageIcon,
  KeyRound,
  ExternalLink,
  Eye,
  EyeOff,
  PlugZap,
  Phone,
  PhoneOff,
  MicOff,
  Timer,
  History,
} from 'lucide-react';
import HumanTutorAvatar from '@/components/tutor/HumanTutorAvatar';
import VideoCallStage from '@/components/tutor/VideoCallStage';
import TutorAvatar from '@/components/tutor/TutorAvatar';
import ScheduledCallCard from '@/components/tutor/ScheduledCallCard';
import CallReplayModal from '@/components/tutor/CallReplayModal';
import {
  TUTOR_SCENARIOS,
  correctEnglish,
  buildTutorTurn,
  buildOpening,
  getScenario,
} from '@/lib/aiTutor';
import {
  getAiQuota,
  recordAiCall,
  onAiQuotaChange,
  quotaUserId,
} from '@/lib/aiQuota';
import {
  loadGeminiSettings,
  saveGeminiSettings,
  requestGeminiTutor,
  testGeminiKey,
  maskApiKey,
  GEMINI_MODEL,
  GEMINI_STUDIO_URL,
  GEMINI_FREE_QUOTA,
  GEMINI_HISTORY_TURNS,
} from '@/lib/geminiTutor';
import { askFastTutor } from '@/lib/fastTutor';
import {
  speakTutor,
  speakKorean,
  stopTutorSpeech,
  primeSpeech,
  recognitionSupported,
  createRecognizer,
  ttsSupported,
  ensureMicPermission,
  detectInAppBrowser,
} from '@/lib/tutorSpeech';
import { createUtteranceCollector, DEFAULT_SETTLE_MS as HEARD_SETTLE_MS } from '@/lib/tutorUtterance';
import { SCENARIO_IDS, buildPhoneGreeting, loadSchedule, saveSchedule } from '@/lib/scheduledCall';
import { isLikelyEcho, rememberAiSpeech } from '@/lib/echoGuard';
import { logCallEvent } from '@/lib/callTelemetry';
import {
  DEFAULT_CALL_MINUTES,
  assignmentToSchedule,
  bumpAiUsage,
  bumpCallStat,
  isAdminIdentity,
  makeIdentity,
  myKeys,
  registerDevice,
  saveCallReplay,
  subscribeMyAssignment,
} from '@/lib/callAssignment';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { logTutorTurn } from '@/lib/tutorUsageLog';

const AVATAR_MODE_KEY = 'playon_tutor_avatar_mode_v1';
/* v2 — 예전 기기에 남아 있던 '한국어 교정 음성 켜기'(v1)를 무시하고 모든 기기에서 영어만으로 시작한다. */
const CALL_TIP_KEY = 'playon_tutor_call_tip_v2';
const CALL_TIP_LEGACY_KEYS = ['playon_tutor_call_tip_v1'];

/** 실제 음성이 시작되지 않을 때 보여 줄 안내 (정상 재생 시에는 절대 뜨지 않는다) */
const VOICE_SILENT_HINT = '선생님 목소리가 안 들려요. 기기 음량을 올리고 무음 모드를 해제해 주세요. 블루투스 이어폰이 다른 기기에 연결돼 있으면 소리가 그쪽으로 갈 수 있어요.';

function readAvatarMode() {
  try {
    const value = localStorage.getItem(AVATAR_MODE_KEY);
    return value === '3d' ? '3d' : 'human';
  } catch (e) {
    return 'human';
  }
}

/** 통화 교정 음성은 기본 꺼짐(100% 영어 티키타카). 체크한 사람만 한국어 설명을 듣는다. */
function readCallTip() {
  try {
    return localStorage.getItem(CALL_TIP_KEY) === 'on';
  } catch (e) {
    return false;
  }
}

/** 통화 모드에서 읽어 줄 짧은 한국어 교정 팁 (첫 번째 오류 설명) */
function buildKoreanTip(correction) {
  if (!correction?.hasIssues) return '';
  const first = correction.issues?.[0];
  if (first?.why) return first.why;
  if (correction.tips?.length) return correction.tips[0];
  return '';
}

function mmss(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 공개 체험 화면(#/intro/tutor)이 읽는 파라미터 — ?academy=이름&code=학원코드 */
function buildGuestQuery(academyName, academyCode) {
  const params = new URLSearchParams();
  if (academyName) params.set('academy', academyName);
  if (academyCode) params.set('code', academyCode);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/**
 * AiTutorPanel — AI 아바타 영어 튜터 화면 본체.
 *  · 학생 포털(/student/tutor), 학원 공개 사이트 체험, 원장님 미리보기에서 같은 컴포넌트를 쓴다.
 *  · 기본 아바타는 사람 선생님 사진(HumanTutorAvatar). 도형 3D 캐릭터는 토글로만.
 *  · 대화 엔진은 Gemini `gemini-3.5-flash-lite` 실시간 티키타카(꼬리 질문).
 *    키가 없거나 한도 초과·오류면 내장 규칙 엔진(과금 0원)으로 자동 폴백한다.
 *  · 📞 실시간 음성 대화(통화) 모드 — 인사(TTS) → 자동 마이크 → 말이 끝나면 자동 전송 →
 *    답변(TTS) → 다시 자동 마이크 … 반복. 발화 중에는 마이크를 끄고, 650ms 잔향 대기 +
 *    문장 유사도 필터로 자문자답(에코)을 두 겹으로 막는다.
 *  · 📞 예약 전화 — 정한 시각에 Ava가 먼저 전화한다(전역 워처 + 전체 화면 수신 UI).
 *    통화는 무음·일시 오류로 끊기지 않고, 5분 타이머나 수동 종료로만 끝난다.
 *  · variant: 'page' | 'guest' | 'preview'
 */
export default function AiTutorPanel({
  variant = 'page',
  academyName,
  academyCode = '',
  academyId = '',
  sourceType,
  primaryColor = '#2563EB',
  studentName,
  studentId,
  route,
}) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminUser =
    variant === 'preview' ||
    user?.role === 'hq' ||
    user?.role === 'admin' ||
    user?.role === 'director' ||
    user?.role === 'academy';

  /* 이 화면의 신원 — 배정·통계·리플레이의 기준 */
  const identity = useMemo(() => makeIdentity({
    user, studentName, studentId, academyId, academyCode, academyName, variant,
  }), [user, studentName, studentId, academyId, academyCode, academyName, variant]);
  const adminMode = useMemo(() => isAdminIdentity(identity) || variant === 'preview', [identity, variant]);
  /* Gemini 키 설정·키 마스킹은 원장님·본사 화면에서만. 공개 방문자 화면(#/intro/tutor)에서는 절대 보이지 않는다. */
  const canManageKey = isAdminUser && variant !== 'guest';
  /* 예약 전화를 받으면 다시 열 화면 — 지금 화면을 그대로 기억한다 */
  const tutorRoute = route || (variant === 'page' ? '/student/tutor'
    : variant === 'guest'
      ? `/intro/tutor${buildGuestQuery(academyName, academyCode)}`
      : '/intro/tutor');

  const [scenarioId, setScenarioId] = useState('intro');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const [stats, setStats] = useState({ turns: 0, correctedTurns: 0, issues: 0 });
  const [notice, setNotice] = useState('');
  const [engineNotice, setEngineNotice] = useState('');
  const [avatarMode, setAvatarMode] = useState(readAvatarMode);
  const [gemini, setGemini] = useState({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'loading' });
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyReveal, setKeyReveal] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyResult, setKeyResult] = useState(null);
  const [lastEngine, setLastEngine] = useState('local');
  /* ── 실시간 음성 대화(통화) 모드 ── */
  const [callActive, setCallActive] = useState(false);
  const [callState, setCallState] = useState('idle'); // idle | speaking | listening | thinking | paused
  const [callHeard, setCallHeard] = useState('');
  const [callTip, setCallTip] = useState(readCallTip);
  const [voiceHint, setVoiceHint] = useState('');
  /* 실제로 쓰인 음성 엔진 — 'api'(성우 Ava·선희) | 'browser'(브라우저 내장 폴백) | ''(아직 없음) */
  const [voiceEngine, setVoiceEngine] = useState('');
  /* ── 배정(원장님 지정) · 통화 제한 시간 · 리플레이 ── */
  const [assignment, setAssignment] = useState(null);
  const [assignLoading, setAssignLoading] = useState(true);
  const [remainingSec, setRemainingSec] = useState(null);
  const [callLimitMin, setCallLimitMin] = useState(DEFAULT_CALL_MINUTES);
  const [lastReplay, setLastReplay] = useState(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const [timeUpNotice, setTimeUpNotice] = useState('');
  /* 화상통화 스테이지 — 통화 중에는 아바타를 크게 보여 준다 */
  const [callStageOpen, setCallStageOpen] = useState(false);
  const [callElapsed, setCallElapsed] = useState(0);
  const [speakLine, setSpeakLine] = useState({ en: '', ko: '' });
  /* ── 무료 AI 체험 횟수 — Gemini 호출만 셈. 비로그인 5회 · 로그인/데모 하루 30회 ── */
  const memberSession = !!user?.is_real_session || !!user?.is_demo_role;
  const quotaId = quotaUserId(user);
  const [aiQuota, setAiQuota] = useState(() => getAiQuota({ isMember: memberSession, userId: quotaId }));

  const energyRef = useRef(0);
  const speechRef = useRef(null);
  const recogRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const turnRef = useRef(0);
  const historyRef = useRef([]);
  /* 자문자답(에코 루프) 차단 — AI 발화 중에는 어떤 인식 결과도 처리하지 않는다 */
  const isAiSpeakingRef = useRef(false);
  /** 발화가 '끝난 순간'부터 잠시(ms) — 폰 스피커 잔향이 마이크로 들어오는 구간을 한 번 더 막는다 */
  const aiSpeechEndAtRef = useRef(0);
  /** [누르고 말하기] 를 누르고 있는 중인지 */
  const holdToTalkRef = useRef(false);
  const busyRef = useRef(false);
  const aiSpeechRef = useRef([]); // 직전 AI 발화(문장 유사도 비교용)
  const callRef = useRef({
    active: false, rec: null, timer: null, pauseTimer: null, token: 0, silentTurns: 0, echoDrop: false,
    source: null, startedAt: 0, scenario: 'intro', limitMin: DEFAULT_CALL_MINUTES, countdown: null,
    timeUpDone: false, studentKey: '',
  });
  const transcriptRef = useRef([]);
  const callStateRef = useRef('idle');
  const callTipRef = useRef(callTip);
  const beginListeningRef = useRef(null);
  const endCallRef = useRef(null);
  const resumeListeningSoonRef = useRef(null);
  const sendRef = useRef(null);
  const micPermissionRef = useRef(null);
  const scenarioRef = useRef(scenarioId);
  const geminiRef = useRef(gemini);
  const startCallRef = useRef(null);
  const autostartRef = useRef({ key: '', timer: null });
  const geminiRetryRef = useRef(0);
  const assignmentRef = useRef(null);

  const micSupported = useMemo(() => recognitionSupported(), []);
  const voiceSupported = useMemo(() => ttsSupported(), []);
  const inAppBrowser = useMemo(() => detectInAppBrowser(), []);
  const geminiReady = !!gemini.connected;

  /* 무료 AI 체험(비로그인 5회) · 로그인 사용자는 하루 30회. 횟수를 다 써도 대화는 내장 엔진으로 계속된다 */
  const isGuest = variant === 'guest';
  const isPreview = variant === 'preview';
  const realTutorSession = memberSession;
  const aiQuotaLeft = aiQuota.remaining;
  const aiQuotaOver = aiQuotaLeft <= 0;
  /* 공개 방문자가 5회를 다 쓰면 입력·통화를 잠근다. 로그인 학생·원장님은 안내만 하고 계속 대화 */
  const aiQuotaLocked = aiQuota.kind === 'guest' && aiQuotaOver;
  const aiQuotaLabel = aiQuota.kind === 'guest'
    ? `남은 무료 AI 체험 ${aiQuotaLeft}/${aiQuota.limit}`
    : `오늘 남은 AI 대화 ${aiQuotaLeft}/${aiQuota.limit}`;
  /* 이용 이력 구분 — 학생 / 가맹점 체험 / 본사 공개 체험 (원장님 미리보기는 집계 제외) */
  const usageSource = sourceType
    || (variant === 'page' ? 'student' : academyCode ? 'academy_guest' : 'hq_guest');

  const assigned = !!assignment?.enabled;
  const paidAccess = assigned || adminMode;
  const callMinutes = assignment?.minutes || DEFAULT_CALL_MINUTES;
  /* 학생 포털에서는 학생이 직접 예약을 켤 수 있다. 공개 체험은 원장님 배정 후에만. */
  const canSchedule = variant === 'page' && !isGuest;

  useEffect(() => {
    callTipRef.current = callTip;
    try {
      localStorage.setItem(CALL_TIP_KEY, callTip ? 'on' : 'off');
    } catch (e) {
      /* noop */
    }
  }, [callTip]);

  /* 구버전 저장값('한국어 교정 음성 켜기')을 지운다 — 기기에 남아 있어도 이제 영어만 나간다 */
  useEffect(() => {
    try { CALL_TIP_LEGACY_KEYS.forEach((key) => localStorage.removeItem(key)); } catch (e) { /* noop */ }
  }, []);

  useEffect(() => { scenarioRef.current = scenarioId; }, [scenarioId]);
  useEffect(() => { geminiRef.current = gemini; }, [gemini]);
  useEffect(() => { assignmentRef.current = assignment; }, [assignment]);

  /* 무료 AI 체험 횟수 — 다른 탭·화면에서 쓴 횟수도 즉시 따라간다 */
  useEffect(() => {
    const refresh = () => setAiQuota(getAiQuota({ isMember: memberSession, userId: quotaId }));
    refresh();
    return onAiQuotaChange(refresh);
  }, [memberSession, quotaId]);

  /* ── Gemini 키 불러오기 (Firestore hq_settings/gemini > localStorage) ──
   *  느린 모바일 회선에서는 앱이 먼저 그려지고(로컬 모드) Firestore 연결이 뒤늦게 끝난다.
   *  그때 한 번만 읽고 포기하면 화면이 계속 "내장 엔진"으로 남으므로, 키가 없으면 몇 번 더 시도한다. */
  useEffect(() => {
    let alive = true;
    let timer = null;
    let attempts = 0;

    const load = () => {
      loadGeminiSettings()
        .then((settings) => {
          if (!alive) return;
          setGemini(settings);
          setKeyDraft('');
          if (settings.connected) setEngineNotice('');
          if (!settings.connected && attempts < 8) {
            attempts += 1;
            timer = setTimeout(load, 5000);
          }
        })
        .catch(() => {
          if (!alive) return;
          setGemini({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'error' });
          if (attempts < 8) {
            attempts += 1;
            timer = setTimeout(load, 5000);
          }
        });
    };

    load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  /* 내 AI 전화 배정 실시간 — 원장님이 배정/변경하면 학생 화면이 바로 따라간다 */
  useEffect(() => {
    let alive = true;
    registerDevice(identity).catch(() => {});
    const unsub = subscribeMyAssignment(myKeys(identity), (found) => {
      if (!alive) return;
      setAssignment(found);
      setAssignLoading(false);
    });
    const guard = setTimeout(() => { if (alive) setAssignLoading(false); }, 6000);
    return () => {
      alive = false;
      clearTimeout(guard);
      try { unsub(); } catch (e) { /* noop */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity.student_key]);

  /* 배정받은 시간이 있으면 이 기기 예약에도 그대로 반영한다(전역 워처가 그 시간에 울리게) */
  useEffect(() => {
    if (!assignment?.enabled) return;
    const current = loadSchedule();
    const next = assignmentToSchedule(assignment, { ...current, route: tutorRoute });
    if (!next) return;
    const same = current.enabled === next.enabled
      && current.hour === next.hour
      && current.minute === next.minute
      && current.scenario === next.scenario
      && current.repeat === 'custom'
      && String(current.days) === String(next.days);
    if (!same) saveSchedule(next);
  }, [assignment, tutorRoute]);

  useEffect(() => {
    try {
      localStorage.setItem(AVATAR_MODE_KEY, avatarMode);
    } catch (e) {
      /* noop */
    }
  }, [avatarMode]);

  const setCallPhase = useCallback((phase) => {
    callStateRef.current = phase;
    setCallState(phase);
  }, []);

  /* 발화 중 표시(state + ref) — ref 는 인식 결과 차단에 즉시 쓰인다 */
  const setAiSpeaking = useCallback((value) => {
    isAiSpeakingRef.current = !!value;
    setSpeaking(!!value);
  }, []);

  useEffect(() => { busyRef.current = !!busy; }, [busy]);

  /* AI 가 말하는 동안에는 마이크 인식을 멈춘다 — 아바타 목소리를 자기 말로 인식하지 않게 */
  const pauseMicForSpeech = useCallback(() => {
    const call = callRef.current;
    if (call.pauseTimer) { clearTimeout(call.pauseTimer); call.pauseTimer = null; }
    // 발화 중에 '다시 듣기' 타이머(무음 재청취)가 마이크를 켜지 않도록 함께 지운다
    if (call.timer) { clearTimeout(call.timer); call.timer = null; }
    if (call.rec) {
      try { call.rec.abort(); } catch (e) { /* noop */ }
      call.rec = null;
    }
    if (recogRef.current) {
      try { recogRef.current.abort(); } catch (e) { /* noop */ }
      recogRef.current = null;
      setListening(false);
    }
  }, []);

  const speak = useCallback((text, messageId, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    primeSpeech(); // 사용자 제스처 안에서 성우 오디오 잠금 해제
    pauseMicForSpeech();
    aiSpeechRef.current = rememberAiSpeech(aiSpeechRef.current, text);
    setAiSpeaking(true);
    setPlayingId(messageId || null);
    setSpeakLine({ en: '', ko: '' });
    speechRef.current = speakTutor({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onStart: () => setAiSpeaking(true),
      onSilent: () => setVoiceHint(VOICE_SILENT_HINT),
      onEngine: setVoiceEngine,
      /* 문장(chunk) 단위로 자막을 바꿔 준다 — 화상통화 자막이 실제 소리와 같이 흐른다 */
      onChunk: (chunk) => setSpeakLine({ en: String(chunk || ''), ko: '' }),
      onEnd: () => {
        energyRef.current = 0;
        setAiSpeaking(false);
        aiSpeechEndAtRef.current = Date.now() + 550; // 잔향이 사라질 때까지 인식 결과를 버린다 (2026-12-25 최신 표준 550ms)
        setPlayingId(null);
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech, setAiSpeaking]);

  const speakTipKo = useCallback((text, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    primeSpeech();
    pauseMicForSpeech();
    aiSpeechRef.current = rememberAiSpeech(aiSpeechRef.current, text);
    setAiSpeaking(true);
    speechRef.current = speakKorean({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onSilent: () => setVoiceHint(VOICE_SILENT_HINT),
      onEngine: setVoiceEngine,
      onChunk: (chunk) => setSpeakLine((prev) => ({ en: prev.en, ko: String(chunk || '') })),
      onEnd: () => {
        energyRef.current = 0;
        setAiSpeaking(false);
        aiSpeechEndAtRef.current = Date.now() + 550; // 잔향이 사라질 때까지 인식 결과를 버린다 (2026-12-25 최신 표준 550ms)
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech, setAiSpeaking]);

  const stopAllAudio = useCallback(() => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    energyRef.current = 0;
    aiSpeechEndAtRef.current = Date.now() + 550;
    setAiSpeaking(false);
    setPlayingId(null);
  }, [setAiSpeaking]);

  /* 통화 대본 1줄 기록 — 리플레이(다시 보기/듣기)의 원본 */
  const recordTurn = useCallback((entry) => {
    const call = callRef.current;
    if (!call.active) return;
    const at = Math.max(0, Math.round((Date.now() - (call.startedAt || Date.now())) / 1000));
    const list = transcriptRef.current;
    if (list.length >= 140) return;
    list.push({
      at,
      role: entry.role === 'student' ? 'student' : entry.role === 'tip' ? 'tip' : 'tutor',
      en: String(entry.en || entry.text || '').slice(0, 1200),
      ko: String(entry.ko || '').slice(0, 300),
      note: String(entry.note || '').slice(0, 300),
    });
  }, []);

  /* ── 통화 종료 ── */
  const endCall = useCallback(() => {
    const call = callRef.current;
    const wasActive = call.active;
    const wasScheduled = wasActive && call.source === 'scheduled';
    const durationMs = wasActive && call.startedAt ? Date.now() - call.startedAt : 0;
    const callScenario = call.scenario || scenarioRef.current;
    const startedAt = call.startedAt || 0;
    const limitMin = call.limitMin || DEFAULT_CALL_MINUTES;
    const turns = transcriptRef.current.slice();
    call.active = false;
    call.token += 1;
    call.source = null;
    call.startedAt = 0;
    call.timeUpDone = false;
    if (call.countdown) { clearInterval(call.countdown); call.countdown = null; }
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.pauseTimer) { clearTimeout(call.pauseTimer); call.pauseTimer = null; }
    if (call.rec) {
      const rec = call.rec;
      call.rec = null;
      try { rec.abort(); } catch (e) { /* noop */ }
    }
    stopAllAudio();
    setCallActive(false);
    setCallStageOpen(false);
    setSpeakLine({ en: '', ko: '' });
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallHeard('');
    setRemainingSec(null);
    transcriptRef.current = [];
    aiSpeechRef.current = []; // 다음 통화가 지난 통화의 문장과 비교되지 않게
    if (!wasActive || durationMs < 1500 || turns.length === 0) return;

    /* 대화 대본·교정 리포트 → 이 기기(바로 다시 듣기) + 서버(ai_call_replays) */
    const minutes = Math.max(1, Math.round(durationMs / 60000));
    const localId = `local-${Date.now()}`;
    const replayBase = {
      log_id: localId,
      student_name: identity.student_name,
      scenario: callScenario,
      started_at: startedAt,
      ended_at: Date.now(),
      minutes,
      turns,
    };
    setLastReplay(replayBase);
    logCallEvent('completed', {
      identity,
      scenario: callScenario,
      durationMs,
      detail: `${wasScheduled ? 'scheduled' : 'manual'} call · limit ${limitMin}m · ${turns.length} turns`,
    }).then((res) => {
      const logId = res?.id || localId;
      saveCallReplay({
        logId,
        identity,
        scenario: callScenario,
        startedAt,
        minutes,
      }, turns).then((saved) => {
        if (saved?.ok) setLastReplay((prev) => (prev ? { ...prev, log_id: logId } : prev));
      }).catch(() => {});
    }).catch(() => {});
    /* 사용량·통화 통계 */
    bumpAiUsage({ minutes }).catch(() => {});
    bumpCallStat({
      studentKey: identity.student_key,
      studentName: identity.student_name,
      academyId: identity.academy_id,
      calls: 1,
      minutes,
    }).catch(() => {});
  }, [identity, stopAllAudio]);
  endCallRef.current = endCall;

  /* ── 제한 시간(기본 5분)이 다 되면 Ava가 마무리 인사를 하고 자동 종료 ── */
  const handleTimeUp = useCallback(() => {
    const call = callRef.current;
    if (!call.active || call.timeUpDone) return;
    call.timeUpDone = true;
    if (call.countdown) { clearInterval(call.countdown); call.countdown = null; }
    setRemainingSec(0);
    pauseMicForSpeech();
    setCallPhase('speaking');
    const mins = call.limitMin || DEFAULT_CALL_MINUTES;
    const line = `Time's up for today's ${mins}-minute practice! You did a great job today. Talk to you next time!`;
    recordTurn({
      role: 'tutor',
      en: line,
      ko: '오늘 연습 시간이 끝났어요. 오늘도 잘했어요! 다음에 또 이야기해요.',
    });
    setTimeUpNotice(`오늘 ${mins}분 통화가 끝나 Ava가 마무리 인사를 했어요.`);
    speak(line, null, () => { endCallRef.current?.(); });
  }, [pauseMicForSpeech, recordTurn, setCallPhase, speak]);
  const timeUpRef = useRef(null);
  timeUpRef.current = handleTimeUp;

  /* ── 처음부터 (같은 시나리오 다시 시작) ── */
  const resetScenario = useCallback((id) => {
    if (callRef.current.active) endCallRef.current?.();
    stopAllAudio();
    const opening = buildOpening(id);
    turnRef.current = 0;
    historyRef.current = [{ role: 'tutor', text: opening.english }];
    setScenarioId(id);
    scenarioRef.current = id;
    setStats({ turns: 0, correctedTurns: 0, issues: 0 });
    setInput('');
    setNotice('');
    setEngineNotice('');
    setPlayingId(null);
    setMessages([
      {
        id: `opening-${id}`,
        role: 'tutor',
        text: opening.english,
        korean: opening.korean,
        chips: opening.chips,
      },
    ]);
  }, [stopAllAudio]);

  useEffect(() => {
    resetScenario('intro');
  }, [resetScenario]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, busy]);

  useEffect(() => () => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    const call = callRef.current;
    call.active = false;
    if (call.countdown) clearInterval(call.countdown);
    if (call.timer) clearTimeout(call.timer);
    if (call.pauseTimer) clearTimeout(call.pauseTimer);
    if (call.rec) {
      try { call.rec.abort(); } catch (e) { /* noop */ }
    }
    try {
      if (recogRef.current) recogRef.current.abort();
    } catch (e) {
      /* noop */
    }
  }, []);

  /* ── 통화 모드: 선생님이 말한 뒤 자동으로 듣기 ──
   *  · 수집기(tutorUtterance)가 내 말을 '한 문장'으로 모은다.
   *    → 0.5~1초 숨 고르기로는 끊기지 않고, 문장이 끝난 뒤 1.6초 조용해야 넘어간다.
   *  · [말 끝 · 보내기] 를 누르면 기다리지 않고 바로 넘긴다(수동 전송).
   *  · AI 가 말하는 중·답을 만드는 중에는 듣지 않는다(스피커 소리를 자기 말로 듣는 자문자답 차단).
   *  · 무음·일시 오류로 마이크를 끄지 않는다 — 통화 시간 종료나 수동 종료로만 통화가 끝난다. */
  const beginListening = useCallback((opts = {}) => {
    const call = callRef.current;
    if (!call.active) return;
    if (opts?.hold) holdToTalkRef.current = true;
    if (isAiSpeakingRef.current || busyRef.current || Date.now() < aiSpeechEndAtRef.current) {
      resumeListeningSoonRef.current?.();
      return;
    }
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }
    if (!recognitionSupported()) {
      setCallPhase('paused');
      setNotice('이 브라우저는 음성 인식을 지원하지 않아요. Chrome·Safari 최신 버전에서 시도해 주시거나, 아래 입력창에 영어로 적어 주세요.');
      return;
    }
    const token = call.token;
    setNotice('');
    setCallHeard('');
    const listenedByHold = holdToTalkRef.current;
    const listener = createUtteranceCollector({
      settleMs: HEARD_SETTLE_MS,
      isBlocked: () => isAiSpeakingRef.current || busyRef.current || Date.now() < aiSpeechEndAtRef.current,
      // 스피커로 나간 선생님 목소리가 그대로 돌아온 잔향은 문장에 넣지 않는다
      isEcho: (text) => isLikelyEcho(text, aiSpeechRef.current),
      onHeard: (text) => {
        const c = callRef.current;
        if (!c.active || c.token !== token) return;
        setCallHeard(text);
      },
      onUtterance: (text) => {
        const c = callRef.current;
        holdToTalkRef.current = false;
        if (!c.active || c.token !== token) return;
        c.rec = null;
        c.silentTurns = 0;
        setCallHeard(text);
        setCallPhase('thinking');
        sendRef.current?.(text, { fromCall: true, callToken: token });
      },
      onError: (message, code) => {
        const c = callRef.current;
        if (!c.active || c.token !== token) return;
        setNotice(message);
        // 마이크 권한이 거부된 경우에만 멈춘다 — 나머지는 수집기가 계속 다시 듣는다
        if (code === 'not-allowed' || code === 'service-not-allowed') setCallPhase('paused');
      },
    });
    call.rec = listener;
    setCallPhase('listening');
    listener.start();
    // 누르고 말하기로 열었으면 누르고 있는 동안 침묵 타이머를 잠근다
    if (listenedByHold) listener.holdStart?.();
  }, [setCallPhase]);
  beginListeningRef.current = beginListening;

  /** [누르고 말하기] 시작 — 누르고 있는 동안은 침묵 타이머가 돌지 않는다(길게 말해도 절대 안 끊김) */
  const startHoldToTalk = useCallback(() => {
    holdToTalkRef.current = true;
    const call = callRef.current;
    if (!call.active) return;
    if (call.rec && call.rec.active) {
      call.rec.holdStart?.();
      setCallPhase('listening');
      return;
    }
    beginListeningRef.current?.({ hold: true });
  }, [setCallPhase]);

  /** [누르고 말하기] 손을 뗌 — 0초 대기로 바로 보낸다 */
  const endHoldToTalk = useCallback(() => {
    if (!holdToTalkRef.current) return;
    holdToTalkRef.current = false;
    const c = callRef.current;
    if (!c.active || !c.rec) return;
    c.rec.holdEnd?.();
  }, []);

  /* AI 발화가 끝난 뒤 650ms 쉬었다가 다시 듣기 — 폰 스피커 잔향이 사라진 뒤에만 */
  const resumeListeningSoon = useCallback((delay = 400) => {
    const call = callRef.current;
    if (!call.active) return;
    const token = call.token;
    if (call.pauseTimer) clearTimeout(call.pauseTimer);
    call.pauseTimer = setTimeout(() => {
      call.pauseTimer = null;
      if (!callRef.current.active || callRef.current.token !== token) return;
      beginListeningRef.current?.();
    }, delay);
  }, []);
  resumeListeningSoonRef.current = resumeListeningSoon;

  /* 화면의 [말 끝 · 보내기] — 침묵 1.6초를 기다리지 않고 지금까지 들린 문장을 바로 보낸다 */
  const sendHeardNow = useCallback(() => {
    const c = callRef.current;
    if (!c.active) return;
    c.rec?.flush?.();
  }, []);

  /* ── 통화 시작 ── */
  const startCall = useCallback((opts = {}) => {
    const greeting = typeof opts?.greeting === 'string' ? opts.greeting.trim() : '';
    const source = opts?.source === 'scheduled' ? 'scheduled' : opts?.source === 'test' ? 'test' : 'manual';
    /* 예약 전화·테스트 통화·원장님 배정 통화는 무료 5회 체험 제한에 막히지 않는다 */
    const isCallAllowed = source !== 'manual' || !!greeting || paidAccess;
    if (!isCallAllowed && aiQuotaLocked) {
      setNotice('무료 테스트 5회를 모두 사용했습니다. 계속 실시간 AI 아바타와 대화하시려면 유료 플랜(또는 학원 가맹) 신청이 필요합니다.');
      return false;
    }
    if (!micSupported) {
      setNotice('이 브라우저는 음성 인식을 지원하지 않아요. Chrome·Safari 최신 버전에서 시도해 주시거나, 아래 입력창에 영어로 적어 주세요.');
      return false;
    }

    // 마이크 권한은 통화 시작 때 이 한 번만 물어본다(매 턴 권한 팝업 반복 방지)
    micPermissionRef.current = ensureMicPermission();
    primeSpeech();

    const opening = buildOpening(scenarioRef.current);
    const call = callRef.current;
    const limitMin = Number(opts?.minutes) || Number(assignmentRef.current?.minutes) || callMinutes || DEFAULT_CALL_MINUTES;
    call.active = true;
    call.token += 1;
    call.silentTurns = 0;
    call.echoDrop = false;
    call.source = source;
    call.startedAt = Date.now();
    call.scenario = scenarioRef.current;
    call.limitMin = limitMin;
    call.timeUpDone = false;
    call.studentKey = identity.student_key;
    transcriptRef.current = [];
    aiSpeechRef.current = [];
    setCallLimitMin(limitMin);
    setRemainingSec(limitMin * 60);
    setTimeUpNotice('');
    setCallActive(true);
    setCallStageOpen(true);
    setCallElapsed(0);
    setSpeakLine({ en: '', ko: '' });
    setCallHeard('');
    setLastReplay(null);
    setCallPhase('speaking');

    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.pauseTimer) { clearTimeout(call.pauseTimer); call.pauseTimer = null; }
    if (call.countdown) clearInterval(call.countdown);
    call.countdown = setInterval(() => {
      const c = callRef.current;
      if (!c.active) return;
      const left = Math.max(0, Math.round((c.limitMin || DEFAULT_CALL_MINUTES) * 60 - (Date.now() - c.startedAt) / 1000));
      setRemainingSec(left);
      if (left <= 0 && !c.timeUpDone) timeUpRef.current?.();
    }, 500);
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }

    const afterGreeting = () => {
      if (!callRef.current.active) return;
      Promise.resolve(micPermissionRef.current)
        .then((perm) => {
          if (!callRef.current.active) return;
          if (perm && !perm.ok) {
            setNotice(perm.message);
            setCallPhase('paused');
            return;
          }
          resumeListeningSoonRef.current?.(650);
        })
        .catch(() => {
          if (!callRef.current.active) return;
          resumeListeningSoonRef.current?.(650);
        });
    };

    if (greeting) {
      // 예약 전화 — 인사와 시나리오 첫 문장을 '한 번의 발화'로 읽고, 그 발화가 끝난 뒤에만 마이크를 켠다
      const firstLine = (!opening.english || greeting.includes(opening.english))
        ? greeting
        : `${greeting} ${opening.english}`;
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== `opening-${scenarioRef.current}`),
        {
          id: `greet-${Date.now()}`,
          role: 'tutor',
          text: greeting,
          korean: '',
          chips: [],
          phone: true,
        },
      ]);
      recordTurn({ role: 'tutor', en: greeting });
      speak(firstLine, null, afterGreeting);
    } else {
      recordTurn({ role: 'tutor', en: opening.english, ko: opening.korean });
      speak(opening.english, `opening-${scenarioRef.current}`, () => {
        if (!callRef.current.active) return;
        if (callTipRef.current && opening.korean) {
          speakTipKo(opening.korean, afterGreeting);
        } else {
          afterGreeting();
        }
      });
    }
    return true;
  }, [aiQuotaLocked, callMinutes, identity.student_key, micSupported, paidAccess, recordTurn, setCallPhase, speak, speakTipKo]);
  startCallRef.current = startCall;

  /* ── 예약 전화 받기 → 자동 통화 시작 (?autostart_call=1&scenario=…) ── */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('autostart_call') !== '1') return;
    const key = location.search;
    if (autostartRef.current.key === key) return;
    autostartRef.current.key = key;
    const requested = params.get('scenario');
    const id = SCENARIO_IDS.includes(requested) ? requested : 'intro';
    const isTest = params.get('test') === '1';
    resetScenario(id);
    if (autostartRef.current.timer) clearTimeout(autostartRef.current.timer);
    autostartRef.current.timer = setTimeout(() => {
      const sc = getScenario(id);
      const started = startCallRef.current?.({
        // 인사 + 그 시나리오의 첫 문장을 합쳐 한 번의 발화로 — 이중 인사 제거
        greeting: buildPhoneGreeting(sc?.en_title, sc?.opener),
        source: 'scheduled',
      });
      if (started !== false) {
        logCallEvent('answered', { identity, scenario: id, test: isTest, detail: 'scheduled call answered' });
      }
      navigate(tutorRoute, { replace: true });
    }, 320);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  useEffect(() => () => {
    if (autostartRef.current.timer) clearTimeout(autostartRef.current.timer);
  }, []);

  /* Gemini 연결을 한 번 더 확실히 시도한다 — 'loading'·실패 상태면 빠르게(최대 4초) 다시 읽어 온다.
     이게 없으면 Firebase Auth 지연·쿼터 때 조용히 내장 엔진으로 넘어간다. */
  const ensureGeminiEngine = useCallback(async () => {
    const cur = geminiRef.current || {};
    if (cur.connected && cur.api_key) return cur;
    const worthRetry = cur.source === 'loading' || cur.source === 'error' || geminiRetryRef.current < 2;
    if (!worthRetry) return cur;
    geminiRetryRef.current += 1;
    const settings = await Promise.race([
      loadGeminiSettings().catch(() => null),
      new Promise((resolve) => { setTimeout(() => resolve(null), 4000); }),
    ]);
    if (!settings) return geminiRef.current || cur;
    geminiRef.current = settings;
    setGemini(settings);
    if (settings.connected) setEngineNotice('');
    return settings;
  }, []);

  const send = useCallback(async (raw, opts = {}) => {
    const text = String(raw ?? input).trim();
    if (!text || busy) return;
    const fromCall = !!opts.fromCall;
    /* 통화 중에는 무료 체험 횟수와 상관없이 끝까지 대화한다(통화 컷오프 금지) */
    if (!fromCall && aiQuotaLocked) {
      setNotice('무료 테스트 5회를 모두 사용했습니다. 계속 실시간 AI 아바타와 대화하시려면 유료 플랜(또는 학원 가맹) 신청이 필요합니다.');
      return;
    }
    if (fromCall) setCallPhase('thinking');
    setInput('');
    setNotice('');
    setEngineNotice('');
    stopAllAudio();
    primeSpeech();
    const localCorrection = correctEnglish(text);
    /* 이 턴에 실제로 화면에 보여 줄 교정 건수 — 요약 배지와 교정 카드 숫자를 맞춘다 */
    let correctionIssueCount = localCorrection.issues?.length || 0;
    const studentMsgId = `s-${Date.now()}`;
    const historySnapshot = historyRef.current.slice(-GEMINI_HISTORY_TURNS);
    setMessages((prev) => [...prev, { id: studentMsgId, role: 'student', text, correction: localCorrection }]);
    historyRef.current = [...historyRef.current, { role: 'student', text }];
    setBusy(true);
    busyRef.current = true; // 답을 만드는 동안에는 마이크를 켜지 않는다(타이머 경합 방지)
    recordTurn({ role: 'student', en: text, note: localCorrection.hasIssues ? `→ ${localCorrection.corrected}` : '' });

    // ① 실시간 Gemini — 통화 중이면 무조건, 텍스트는 키가 있고 무료 AI 체험 횟수가 남았을 때
    let reply = null;
    let engine = 'local';
    const allowGemini = fromCall || paidAccess || aiQuotaLeft > 0;
    /* ① 초고속 경로 — younggo-voice-api /api/tutor (Groq, 실측 0.5~0.7초).
       통화에서 '말 끝 → 첫 소리'가 가장 짧은 길이라 이것을 가장 먼저 탄다. */
    if (allowGemini) {
      const fast = await askFastTutor({
        scenarioId,
        scenario: getScenario(scenarioId),
        history: historySnapshot,
        studentText: text,
        name: studentName,
      });
      if (fast.ok) {
        bumpAiUsage({ turns: 1 }).catch(() => {});
        bumpCallStat({
          studentKey: identity.student_key,
          studentName: identity.student_name,
          academyId: identity.academy_id,
          turns: 1,
        }).catch(() => {});
        engine = 'gemini';
        if (!fromCall) {
          const nextQuota = recordAiCall({ isMember: memberSession, userId: quotaId });
          setAiQuota(nextQuota);
        }
        correctionIssueCount = fast.correction?.issues?.length || 0;
        reply = {
          english: fast.english,
          korean: fast.korean,
          chips: fast.chips,
          praise: fast.praise,
          correction: { ...fast.correction, original: text },
        };
        setMessages((prev) => prev.map((m) => (
          m.id === studentMsgId
            ? { ...m, correction: { ...fast.correction, original: text } }
            : m
        )));
      }
    }

    /* ② 느리거나 막히면 기존 Gemini 직접 호출 → ③ 내장 엔진 */
    const geminiEngine = reply ? null : (allowGemini ? await ensureGeminiEngine() : null);
    if (geminiEngine?.connected && geminiEngine.api_key) {
      bumpAiUsage({ turns: 1 }).catch(() => {});
      bumpCallStat({
        studentKey: identity.student_key,
        studentName: identity.student_name,
        academyId: identity.academy_id,
        turns: 1,
      }).catch(() => {});
      const res = await requestGeminiTutor({
        apiKey: geminiEngine.api_key,
        history: historySnapshot,
        studentText: text,
        scenarioId,
        scenario: getScenario(scenarioId),
        studentName,
      });
      if (res.ok) {
        engine = 'gemini';
        /* 정상 응답을 받은 턴만 무료 AI 체험 1회로 센다 (402·429·오류는 깎지 않는다). 통화 턴은 세지 않는다. */
        if (!fromCall) {
          const nextQuota = recordAiCall({ isMember: memberSession, userId: quotaId });
          setAiQuota(nextQuota);
        }
        correctionIssueCount = res.correction?.issues?.length || 0;
        reply = {
          english: res.english,
          korean: res.korean,
          chips: res.chips,
          praise: res.praise,
          correction: { ...res.correction, original: text },
        };
        setMessages((prev) => prev.map((m) => (
          m.id === studentMsgId
            ? { ...m, correction: { ...res.correction, original: text } }
            : m
        )));
      } else if (res.message) {
        // 엔진이 잠깐 쉬면 화면에는 기술 용어 대신 짧은 안내만 (대화는 내장 엔진으로 계속된다)
        setEngineNotice(canManageKey ? res.message : '');
      }
    }

    // ② 폴백 — 내장 규칙 엔진(외부 호출 0회, 과금 0원)
    if (!reply) {
      const local = buildTutorTurn({
        scenarioId,
        turnIndex: turnRef.current,
        studentText: localCorrection.corrected || text,
        correction: localCorrection,
      });
      reply = local;
    }

    turnRef.current += 1;
    setLastEngine(engine);
    /* 이용 이력 — 누가 몇 번 했는지 (Firestore tutor_usage_logs, 실패 시 브라우저 폴백) */
    if (variant !== 'preview') {
      logTutorTurn({
        user,
        academyName,
        academyCode,
        sourceType: usageSource,
        topic: getScenario(scenarioId)?.title || scenarioId,
      }).catch(() => {});
    }
    const tutorMsgId = `t-${Date.now()}`;
    historyRef.current = [...historyRef.current, { role: 'tutor', text: reply.english }];
    setMessages((prev) => [
      ...prev,
      {
        id: tutorMsgId,
        role: 'tutor',
        text: reply.english,
        korean: reply.korean,
        chips: reply.chips,
        praise: reply.praise,
        engine,
      },
    ]);
    recordTurn({ role: 'tutor', en: reply.english, ko: reply.korean });
    const hasIssues = correctionIssueCount > 0;
    setStats((s) => ({
      turns: s.turns + 1,
      correctedTurns: s.correctedTurns + (hasIssues ? 1 : 0),
      issues: s.issues + correctionIssueCount,
    }));
    setBusy(false);
    busyRef.current = false;

    const callEndedMeanwhile = !!fromCall && !callRef.current.active;
    if (callEndedMeanwhile) {
      // 통화를 끊은 뒤 도착한 답변 — 화면에만 남기고 소리는 내지 않는다.
      return;
    }
    if (fromCall) {
      setCallPhase('speaking');
      // 인식기가 마이크를 닫은 직후 바로 speak() 하면 안드로이드에서 오디오 세션이 풀리며 소리가 씹힌다.
      await new Promise((resolve) => { setTimeout(resolve, 220); });
      if (!callRef.current.active) return;
    }
    speak(reply.english, tutorMsgId, () => {
      // 통화 모드: 영어 답변을 다 읽었으면 (한국어 팁 후) 다시 자동으로 듣는다.
      if (!callRef.current.active) return;
      const resume = () => {
        if (!callRef.current.active) return;
        resumeListeningSoonRef.current?.(650);
      };
      const tip = buildKoreanTip(reply.correction);
      if (callTipRef.current && tip) {
        setCallPhase('speaking');
        recordTurn({ role: 'tip', en: tip });
        speakTipKo(tip, resume);
      } else {
        resume();
      }
    });
    if (inputRef.current) inputRef.current.focus();
  }, [aiQuotaLeft, aiQuotaLocked, busy, ensureGeminiEngine, identity, input, memberSession, paidAccess, quotaId, recordTurn, scenarioId, setCallPhase, speak, speakTipKo, stopAllAudio, studentName, usageSource, user, variant, academyName, academyCode]);
  sendRef.current = send;

  const toggleListening = useCallback(() => {
    if (listening) {
      try {
        if (recogRef.current) recogRef.current.stop();
      } catch (e) {
        /* noop */
      }
      setListening(false);
      return;
    }
    if (!micSupported) {
      setNotice('이 브라우저는 음성 인식을 지원하지 않아요. 아래 입력창에 영어로 적어 주세요.');
      if (inputRef.current) inputRef.current.focus();
      return;
    }
    stopAllAudio();
    primeSpeech();
    setNotice('');
    const rec = createRecognizer({
      isBlocked: () => isAiSpeakingRef.current,
      onResult: (text, isFinal) => {
        if (isAiSpeakingRef.current) return;
        const heard = String(text || '').trim();
        if (!heard) return;
        if (isLikelyEcho(heard, aiSpeechRef.current)) return;
        setInput(heard);
        if (isFinal) {
          try { recogRef.current?.stop(); } catch (e) { /* noop */ }
          setListening(false);
          sendRef.current?.(heard);
        }
      },
      onEnd: () => setListening(false),
      onError: (message) => {
        setNotice(message);
        setListening(false);
      },
    });
    if (!rec) {
      setNotice('음성 인식기를 열 수 없어요. 텍스트로 입력해 주세요.');
      return;
    }
    recogRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch (e) {
      setNotice('마이크를 열지 못했어요. 텍스트로 입력해 주세요.');
      setListening(false);
    }
  }, [listening, micSupported, stopAllAudio]);

  /* ── 키 설정 ── */
  const handleTestKey = useCallback(async () => {
    const key = keyDraft.trim() || gemini.api_key;
    setKeyBusy(true);
    setKeyResult(null);
    const res = await testGeminiKey(key);
    setKeyResult({ kind: 'test', ...res });
    setKeyBusy(false);
  }, [keyDraft, gemini.api_key]);

  const handleSaveKey = useCallback(async () => {
    const key = keyDraft.trim();
    if (!key) {
      setKeyResult({ kind: 'save', ok: false, message: 'API 키를 입력해 주세요.' });
      return;
    }
    setKeyBusy(true);
    setKeyResult(null);
    const saved = await saveGeminiSettings({ api_key: key, model: GEMINI_MODEL });
    if (saved.settings.api_key) {
      setGemini({
        connected: true,
        api_key: saved.settings.api_key,
        model: saved.settings.model,
        source: saved.remote_saved ? 'firestore' : 'local',
      });
      setKeyDraft('');
      setEngineNotice('');
    }
    setKeyResult({
      kind: 'save',
      ok: true,
      message: saved.remote_saved
        ? '이 브라우저와 Firestore(hq_settings/gemini)에 저장했어요. 다른 기기에서도 같은 키로 대화합니다.'
        : `이 브라우저에 저장했어요. Firestore 저장은 실패했습니다${saved.remote_error ? ` — ${saved.remote_error}` : ''}.`,
    });
    setKeyBusy(false);
  }, [keyDraft]);

  const scenario = getScenario(scenarioId);

  /* 통화 경과 시간 — 화상통화 스테이지 시계 */
  useEffect(() => {
    if (!callActive) { setCallElapsed(0); return undefined; }
    const started = callRef.current.startedAt || Date.now();
    const id = setInterval(() => {
      setCallElapsed(Math.max(0, Math.round((Date.now() - started) / 1000)));
    }, 500);
    return () => clearInterval(id);
  }, [callActive]);
  const cleanTurns = Math.max(0, stats.turns - stats.correctedTurns);
  const avatarListening = listening || (callActive && callState === 'listening');

  /* 화상통화 자막의 한국어 줄 — 지금 읽고 있는 메시지의 번역 */
  const callCaptionKo = (() => {
    if (!playingId) return '';
    const hit = messages.find((m) => m.id === playingId);
    return hit?.korean || '';
  })();

  const avatarToggle = (
    <button
      type="button"
      onClick={() => setAvatarMode((m) => (m === 'human' ? '3d' : 'human'))}
      className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white/80 backdrop-blur-md transition-colors hover:bg-black/50 hover:text-white"
      title={avatarMode === 'human' ? '도형 3D 캐릭터로 보기' : '사람 선생님으로 보기'}
      data-testid="tutor-avatar-toggle"
    >
      {avatarMode === 'human' ? <Boxes className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
      {avatarMode === 'human' ? '3D' : '사진'}
    </button>
  );

  const callStatusText = {
    speaking: '🔊 선생님이 말하고 있어요',
    listening: '🎙️ 선생님이 듣고 있어요... 말씀하세요',
    thinking: '🤔 선생님이 생각하고 있어요',
    paused: '⏸ 잠시 멈췄어요 — 다시 듣기를 눌러 주세요',
    idle: '',
  }[callState] || '';

  const engineNow = lastEngine === 'gemini' ? 'gemini' : (geminiReady ? 'gemini' : 'local');

  return (
    <div className="w-full" data-testid="ai-tutor-panel" data-tutor-engine={geminiReady ? 'gemini' : 'local'} data-call-state={callActive ? callState : 'idle'}>
      {/* 상단 머리말 (학생 포털) */}
      {variant === 'page' && (
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">👩‍🏫 사람 선생님 AI 영어 튜터</h1>
            <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100">프리미엄</Badge>
            <Badge
              variant="outline"
              className={cn(
                'border-emerald-200 bg-emerald-50 text-emerald-700',
                !geminiReady && 'border-slate-200 bg-slate-50 text-slate-600'
              )}
            >
              <ShieldCheck className="mr-1 w-3 h-3" /> {assigned
                ? `원장님 배정 · ${callMinutes}분 통화`
                : isGuest
                  ? `무료 AI 체험 ${aiQuotaLeft}/${aiQuota.limit}`
                  : isPreview
                    ? '원장님 미리보기'
                    : `오늘 AI 대화 ${aiQuotaLeft}/${aiQuota.limit}`}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'border-indigo-200 bg-indigo-50 text-indigo-700',
                engineNow !== 'gemini' && 'border-slate-200 bg-slate-50 text-slate-500'
              )}
              data-testid="tutor-engine-badge"
            >
              <Sparkles className="mr-1 w-3 h-3" /> {engineNow === 'gemini' ? '실시간 AI 대화' : '기본 대화 모드'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {studentName ? `${studentName}님, ` : ''}원어민 선생님 <b>Ava</b>와 영어로 실시간 대화하고, 틀린 문장은 그 자리에서 교정받으세요.
          </p>
        </div>
      )}

      {/* 원장님 미리보기 / 공개 사이트 체험 안내 */}
      {(isPreview || isGuest) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-[11px] font-medium text-indigo-700">
          <Sparkles className="w-3.5 h-3.5" />
          {isPreview ? '원장님 미리보기 — 학생이 보는 화면과 동일합니다.' : '체험 모드 — 가입 없이 바로 대화할 수 있어요. 기록은 저장되지 않습니다.'}
          {isGuest && (
          <>
          <span
            className={cn(
              'ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset',
              aiQuotaOver
                ? 'bg-slate-100 text-slate-600 ring-slate-200'
                : aiQuotaLeft <= 2
                  ? 'bg-amber-50 text-amber-700 ring-amber-200'
                  : 'bg-white text-indigo-700 ring-indigo-200'
            )}
            data-testid="tutor-trial-badge"
            data-ai-quota-left={aiQuotaLeft}
          >
            🎟 남은 무료 AI 체험 <b>{aiQuotaLeft}</b>/{aiQuota.limit}
          </span>
          {aiQuotaOver && (
            <span className="w-full text-[11px] font-semibold text-slate-600" data-testid="tutor-ai-quota-notice">
              {aiQuota.doneText}
            </span>
          )}
          </>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* ── 왼쪽: 아바타 무대 ── */}
        <div className="space-y-3">
          {avatarMode === 'human' ? (
            <HumanTutorAvatar
              speaking={speaking}
              listening={avatarListening}
              thinking={busy}
              energyRef={energyRef}
              primaryColor={primaryColor}
              topRight={avatarToggle}
              className={cn('w-full shadow-sm', isGuest ? 'aspect-[5/4] max-h-[300px]' : 'aspect-[4/3] max-h-[380px] sm:aspect-[4/5] sm:max-h-none')}
            />
          ) : (
            <div className="relative">
              <TutorAvatar
                speaking={speaking}
                energyRef={energyRef}
                primaryColor={primaryColor}
                className={cn('w-full shadow-sm', isGuest ? 'aspect-[5/4] max-h-[300px]' : 'aspect-[4/3] max-h-[380px] sm:aspect-[4/5] sm:max-h-none')}
              />
              <div className="absolute right-3 top-3">{avatarToggle}</div>
            </div>
          )}

          {/* 목소리 안내 — 실제 음성이 시작되지 않을 때만 뜬다 (정상 재생에는 안 나온다) */}
          {voiceHint && (
            <div
              className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-800"
              data-testid="tutor-voice-hint"
            >
              <span className="shrink-0">🔇</span>
              <span className="min-w-0 flex-1">{voiceHint}</span>
              <button
                type="button"
                onClick={() => setVoiceHint('')}
                className="shrink-0 text-amber-500 hover:text-amber-700"
                aria-label="안내 닫기"
              >
                ✕
              </button>
            </div>
          )}

          {/* 📞 실시간 음성 대화(통화) 모드 */}
          <div
            className={cn(
              'rounded-2xl border p-2.5 transition-colors',
              callActive ? 'border-rose-200 bg-rose-50/70' : 'border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50'
            )}
            data-testid="tutor-call-panel"
          >
            {!callActive ? (
              <>
                <button
                  type="button"
                  onClick={() => startCall({ source: 'manual' })}
                  disabled={aiQuotaLocked || !micSupported}
                  aria-disabled={aiQuotaLocked || !micSupported}
                  className={cn(
                    'flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-[13px] font-bold text-white shadow-sm transition active:scale-[0.99]',
                    aiQuotaLocked || !micSupported
                      ? 'cursor-not-allowed bg-slate-300'
                      : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700'
                  )}
                  data-testid="tutor-call-start"
                >
                  <span className="text-[15px] leading-none">📞</span>
                  실시간 음성 대화 시작
                </button>
                <p className="mt-1.5 flex items-start gap-1 text-[10px] leading-relaxed text-indigo-700/80">
                  <Phone className="mt-0.5 h-3 w-3 shrink-0" />
                  버튼 한 번이면 손 안 대고 말로만 대화해요. 선생님이 먼저 인사하고, 말이 끝나면 자동으로 알아듣고 꼬리 질문으로 이어갑니다.
                </p>
                {inAppBrowser.inApp && (
                  <p
                    className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] leading-relaxed text-amber-800"
                    data-testid="tutor-inapp-hint"
                  >
                    지금은 {inAppBrowser.name} 안 브라우저예요. 이런 곳에서는 마이크 ‘허용’ 창이 매번 다시 뜰 수 있어요. Chrome·Safari 주소창에 주소를 복사해 열면 한 번만 허용하면 됩니다.
                  </p>
                )}
                {aiQuotaLocked && (
                  <p className="mt-1 text-[10px] font-semibold leading-relaxed text-slate-500">
                    무료 테스트를 모두 사용해 새 대화는 유료 플랜(학원 가맹) 후 시작됩니다. 예약 전화·원장님 배정 통화는 그대로 받을 수 있어요.
                  </p>
                )}
                {aiQuota.kind === 'member' && aiQuotaOver && (
                  <p className="mt-1 text-[10px] font-semibold leading-relaxed text-slate-500">
                    오늘 AI 대화 한도를 채웠어요. 통화는 실시간 AI로 계속됩니다.
                  </p>
                )}
                {!micSupported && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                    <MicOff className="h-3 w-3" /> 이 브라우저는 음성 인식 미지원 — 텍스트로 대화해 주세요
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-bold text-rose-700"
                      data-testid="tutor-call-state"
                    >
                      <span className={cn('h-2 w-2 shrink-0 rounded-full', callState === 'listening' ? 'animate-pulse bg-rose-500' : 'bg-rose-400')} />
                      <span className="truncate">{callStatusText || '연결 중…'}</span>
                    </span>
                    {/* ✨ 지금 답하는 방식 — 실시간 AI 대화인지 기본 대화 모드인지 (내부 엔진명은 노출하지 않는다) */}
                    <span
                      data-testid="tutor-call-engine"
                      data-engine={engineNow}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-1 text-[10px] font-bold',
                        engineNow === 'gemini'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-white text-slate-500 ring-1 ring-inset ring-slate-200',
                      )}
                      title={engineNow === 'gemini' ? '실시간 AI 대화' : '기본 대화 모드'}
                    >
                      {engineNow === 'gemini' ? '✨ 실시간 AI' : '기본 대화'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={endCall}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-700"
                    data-testid="tutor-call-end"
                  >
                    <PhoneOff className="h-3 w-3" />
                    대화 종료
                  </button>
                </div>

                {/* ⏱ 남은 시간 — 원장님이 정한 제한 시간(기본 5분) */}
                {remainingSec !== null && (
                  <div
                    data-testid="tutor-call-timer"
                    data-remaining={remainingSec}
                    className={cn(
                      'flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[12px] font-black tabular-nums',
                      remainingSec <= 30
                        ? 'animate-pulse bg-rose-600 text-white'
                        : 'bg-white text-rose-700 ring-1 ring-inset ring-rose-200',
                    )}
                  >
                    <Timer className="h-3.5 w-3.5" /> ⏱ 남은 시간 {mmss(remainingSec)}
                    <span className="text-[9.5px] font-bold opacity-70">/ {callLimitMin}분</span>
                  </div>
                )}

                {/* 🎙️ 누르고 말하기 — 누르고 있는 동안은 침묵 타이머가 돌지 않아 길게 말해도 절대 끊기지 않는다 */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
                    startHoldToTalk();
                  }}
                  onPointerUp={(e) => { e.preventDefault(); endHoldToTalk(); }}
                  onPointerCancel={() => endHoldToTalk()}
                  onLostPointerCapture={() => endHoldToTalk()}
                  onContextMenu={(e) => e.preventDefault()}
                  className="flex h-11 w-full touch-none select-none items-center justify-center gap-1.5 rounded-lg bg-sky-600 text-[12px] font-extrabold text-white shadow-sm transition active:bg-sky-700"
                  data-testid="tutor-call-hold"
                >
                  <Mic className="h-4 w-4" /> 누르고 말하기 <span className="text-[10.5px] font-bold text-sky-100">(손 떼면 바로 보내기)</span>
                </button>

                {callState === 'paused' && (
                  <button
                    type="button"
                    onClick={() => {
                      const call = callRef.current;
                      call.silentTurns = 0;
                      call.echoDrop = false;
                      if (call.rec) {
                        try { call.rec.abort(); } catch (e) { /* noop */ }
                        call.rec = null;
                      }
                      setNotice('');
                      beginListeningRef.current?.();
                    }}
                    className="w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-700"
                    data-testid="tutor-call-resume"
                  >
                    다시 듣기
                  </button>
                )}

                {callHeard && (
                  <p className="rounded-lg bg-white/80 px-2 py-1.5 text-[11px] leading-snug text-slate-600" data-testid="tutor-call-heard">
                    <span className="font-semibold text-indigo-600">들린 말</span> “{callHeard}”
                  </p>
                )}

                {voiceHint && callActive && (
                  <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] leading-relaxed text-amber-800" data-testid="tutor-voice-hint-inline">
                    🔇 {voiceHint}
                  </p>
                )}

                <label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={callTip}
                    onChange={(e) => setCallTip(e.target.checked)}
                    className="h-3 w-3 accent-rose-600"
                    data-testid="tutor-call-tip-toggle"
                  />
                  한국어 교정 설명도 소리로 듣기 (기본: 영어만)
                </label>
              </div>
            )}
          </div>

          {timeUpNotice && !callActive && (
            <p
              data-testid="tutor-call-timeup"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-rose-700"
            >
              ⏱ {timeUpNotice}
            </p>
          )}

          {!callActive && lastReplay?.turns?.length > 0 && (
            <button
              type="button"
              onClick={() => setReplayOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-[11.5px] font-bold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50"
              data-testid="tutor-call-replay-open"
            >
              <History className="h-3.5 w-3.5 text-indigo-500" /> ▶ 다시 보기/듣기 (방금 통화 {lastReplay.turns.length}턴)
            </button>
          )}

          {/* 시나리오 선택 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <MessageSquare className="w-3.5 h-3.5" /> 상황별 회화 시나리오
            </p>
            <div className="grid grid-cols-2 gap-1.5" data-testid="tutor-scenarios">
              {TUTOR_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { stopAllAudio(); resetScenario(s.id); }}
                  data-testid={`tutor-scenario-${s.id}`}
                  className={cn(
                    'rounded-xl border px-2 py-2 text-left transition-colors',
                    s.id === scenarioId
                      ? 'border-indigo-400 bg-indigo-50'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  <span className="block text-[11px] font-bold text-slate-800">{s.emoji} {s.title}</span>
                  <span className="block text-[10px] text-slate-400">{s.level}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 📞 예약 전화 — 시간을 정하면 Ava 가 먼저 전화한다 (0원 구조) */}
          <ScheduledCallCard
            assignment={assignment}
            adminMode={adminMode}
            assignLoading={assignLoading}
            callMinutes={callMinutes}
            canSchedule={canSchedule}
            route={tutorRoute}
            identity={identity}
          />

          {/* 엔진 상태 — 사실대로 표시 */}
          <div
            className={cn(
              'rounded-2xl border p-3',
              geminiReady && !aiQuotaOver ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-slate-50'
            )}
            data-testid="tutor-engine-status"
            data-ai-quota-left={aiQuotaLeft}
          >
            <p
              className={cn(
                'flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed',
                geminiReady && !aiQuotaOver ? 'text-emerald-800' : 'text-slate-600'
              )}
            >
              {geminiReady && !aiQuotaOver ? <Zap className="mt-0.5 w-3.5 h-3.5 shrink-0" /> : <ShieldCheck className="mt-0.5 w-3.5 h-3.5 shrink-0" />}
              {geminiReady && !aiQuotaOver
                ? (canManageKey
                  ? `✨ 실시간 AI 대화 연결됨 · ${gemini.model || GEMINI_MODEL}`
                  : '✨ Ava 선생님과 실시간으로 대화하고 있어요')
                : aiQuotaLocked
                  ? '무료 테스트 5회 사용 완료 — 유료 플랜·학원 가맹 후 다시 대화할 수 있어요'
                  : aiQuotaOver
                    ? '오늘 AI 대화 한도를 다 써서 기본 대화 모드로 연습 중이에요'
                    : canManageKey
                      ? '기본 대화 엔진 동작 중 — Gemini 키를 넣으면 실시간 티키타카'
                      : 'Ava 선생님과 대화 중이에요 — 지금은 기본 대화 모드예요'}
            </p>
            <p className={cn('mt-1 text-[10px] leading-relaxed', geminiReady && !aiQuotaOver ? 'text-emerald-700/80' : 'text-slate-500')}>
              {geminiReady && !aiQuotaOver
                ? (canManageKey
                  ? `키 ${maskApiKey(gemini.api_key)} · ${gemini.source === 'firestore' ? 'Firestore 저장값' : '이 브라우저 저장값'} · 일일 한도 ${GEMINI_FREE_QUOTA.requests_per_day}회 · ${aiQuotaLabel}`
                  : `답변마다 꼬리 질문으로 대화를 이어가는 실시간 AI · ${aiQuotaLabel}`)
                : aiQuotaLocked
                  ? `체험 ${aiQuota.limit}회를 모두 사용했습니다 · ${aiQuotaLabel}`
                  : aiQuotaOver
                    ? `말하기·듣기·문법 교정은 그대로 됩니다 · ${aiQuotaLabel}`
                    : canManageKey
                      ? '외부 API 호출 없이 브라우저 안 규칙으로 교정합니다.'
                      : '말하기·듣기·문법 교정은 그대로 됩니다.'}
            </p>
            {paidAccess && (
              <p className="mt-1 text-[10px] font-semibold text-slate-500">
                {assigned
                  ? `원장님 배정 회원 — ${callMinutes}분 통화·체험 횟수 제한 없이 대화해요.`
                  : '원장님·본사 계정 — 횟수 제한 없이 테스트합니다.'}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {canManageKey && (
                <button
                  type="button"
                  onClick={() => setKeyOpen(true)}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2"
                  data-testid="tutor-open-key"
                >
                  <KeyRound className="w-3 h-3" /> Gemini API 키 설정
                </button>
              )}
              {lastEngine === 'gemini' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                  <PlugZap className="w-3 h-3" /> 방금 답변은 실시간 AI
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
            <span className={cn('rounded-full px-2 py-0.5', voiceSupported ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700')}>
              {voiceSupported
                ? (voiceEngine === 'api'
                  ? '🎙 성우 음성 (Ava · 선희)'
                  : voiceEngine === 'browser'
                    ? '🔊 브라우저 음성 (자동 폴백)'
                    : '🔊 발음 음성 지원')
                : '🔇 이 브라우저는 음성 미지원 — 자막으로 표시'}
            </span>
            {voiceSupported && (
              <button
                type="button"
                onClick={() => { setVoiceHint(''); speak('Hi! This is Ava. Can you hear me?', null); }}
                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
                data-testid="tutor-voice-test"
              >
                🔈 소리 테스트
              </button>
            )}
            <span className={cn('rounded-full px-2 py-0.5', micSupported ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700')}>
              {micSupported ? '🎤 마이크 인식 지원' : '⌨️ 음성 인식 미지원 — 텍스트 입력'}
            </span>
          </div>
        </div>

        {/* ── 오른쪽: 대화 ── */}
        <div className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                {scenario.emoji} {scenario.title}
                {academyName ? <span className="ml-1 text-xs font-medium text-slate-400">· {academyName}</span> : null}
              </p>
              <p className="text-[11px] text-slate-400">{scenario.goal}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {stats.turns}턴 · 교정 {stats.correctedTurns}문장(오류 {stats.issues}건) · 오류 없음 {cleanTurns}/{stats.turns}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() => { stopAllAudio(); resetScenario(scenarioId); }}
              >
                <RotateCcw className="w-3 h-3" /> 처음부터
              </Button>
            </div>
          </div>

          <div
            className={cn(
              'space-y-3 overflow-y-auto bg-slate-50/60 px-3 py-4 sm:px-4',
              isGuest ? 'h-[320px]' : 'h-[380px] lg:h-[470px]'
            )}
            data-testid="tutor-thread"
          >
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                playing={playingId === m.id}
                onSpeak={speak}
                onChip={(chip) => send(chip)}
                primaryColor={primaryColor}
              />
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Ava가 생각하는 중…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-slate-100" />

          {/* 입력 */}
          <div className="shrink-0 px-3 pb-3 pt-2.5 sm:px-4">
            {notice && (
              <p className="mb-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">{notice}</p>
            )}
            {engineNotice && (
              <p className="mb-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800" data-testid="tutor-engine-notice">
                {engineNotice}
              </p>
            )}
            {aiQuotaLocked && !callActive ? (
              <div
                className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-4 text-center"
                data-testid="tutor-ai-quota-done"
              >
                <p className="text-[15px] font-extrabold text-slate-900">🎟 무료 테스트 {aiQuota.limit}회를 모두 사용했습니다.</p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
                  계속 실시간 AI 아바타와 대화하시려면 <b className="font-bold text-indigo-700">유료 플랜(또는 학원 가맹)</b> 신청이 필요합니다.
                  <br />예약 전화와 원장님이 배정한 통화는 그대로 받을 수 있어요.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Link
                    to="/contact"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-[12.5px] font-bold text-white transition hover:bg-indigo-700"
                    data-testid="tutor-quota-inquiry"
                  >
                    📝 가맹/유료 이용 문의하기
                  </Link>
                  <Link
                    to="/a/ACE-ENG"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600"
                    data-testid="tutor-trial-academies"
                  >
                    🏫 학원 찾기
                  </Link>
                </div>
              </div>
            ) : (
            <>
            {aiQuota.kind === 'member' && aiQuotaOver && !callActive && (
              <p className="mb-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600" data-testid="tutor-ai-quota-notice">
                {aiQuota.doneText}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant={listening ? 'default' : 'outline'}
                onClick={toggleListening}
                disabled={callActive}
                className={cn('h-10 w-10 shrink-0', listening && 'bg-rose-600 hover:bg-rose-700')}
                title={callActive ? '통화 중에는 자동으로 듣습니다' : micSupported ? '영어로 말하기' : '이 브라우저는 음성 인식을 지원하지 않습니다'}
                aria-label="영어로 말하기"
              >
                {listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={callActive ? '통화 중 — 말로 대답하면 자동으로 전송돼요' : listening ? '듣고 있어요… 영어로 말해 보세요' : '영어로 답해 보세요. 예) I goed to school yesterday'}
                className="text-sm"
                data-testid="tutor-input"
                aria-label="영어 답변 입력"
              />
              <Button
                type="button"
                onClick={() => send()}
                disabled={!input.trim() || busy}
                className="h-10 shrink-0"
                data-testid="tutor-send"
              >
                <Send className="h-4 w-4" />
                <span className="ml-1 hidden sm:inline">보내기</span>
              </Button>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400">
              <Wand2 className="h-3 w-3" />
              문법·표현을 바로 고쳐 드리고, Ava가 영어로 소리 내어 답합니다.
              {listening && <span className="ml-1 font-semibold text-rose-500">● 녹음 중</span>}
              {(isGuest || variant === 'page') && !aiQuotaOver && (
                <span className="ml-1 font-semibold text-indigo-500" data-testid="tutor-trial-note">
                  · {aiQuotaLabel}
                </span>
              )}
            </p>
            </>
            )}
          </div>
        </div>
      </div>

      {/* 🎥 화상통화 스테이지 — 통화 중에는 Ava 가 화면 가득, 입 모양은 실제 음성으로 움직인다 */}
      <VideoCallStage
        open={callActive && callStageOpen}
        onEnd={endCall}
        onMinimize={() => setCallStageOpen(false)}
        avatar={(
          avatarMode === 'human' ? (
            <HumanTutorAvatar
              speaking={speaking}
              listening={avatarListening}
              thinking={busy}
              energyRef={energyRef}
              primaryColor={primaryColor}
              name="Ava"
              minimal
              className="h-full w-full rounded-3xl"
            />
          ) : (
            <TutorAvatar
              speaking={speaking}
              energyRef={energyRef}
              primaryColor={primaryColor}
              className="h-full w-full rounded-3xl"
            />
          )
        )}
        name="Ava"
        subtitle="원어민 영어 선생님 · 말이 끝나면 자동으로 들어요"
        energyRef={energyRef}
        speaking={speaking}
        listening={avatarListening}
        thinking={busy || callState === 'thinking'}
        seconds={callElapsed}
        limitSeconds={remainingSec !== null ? callLimitMin * 60 : 0}
        engine={engineNow}
        engineLabel="✨ 실시간 회화"
        localEngineLabel="내장 엔진"
        caption={speakLine.en}
        captionKo={speakLine.ko || callCaptionKo}
        heard={callHeard}
        micOn={micSupported}
        micLabel={micSupported ? "🎙 내 마이크 켜짐" : "마이크 미지원"}
        turns={stats.turns}
        primaryColor={primaryColor}
        onSendHeard={sendHeardNow}
        onHoldStart={startHoldToTalk}
        onHoldEnd={endHoldToTalk}
        holdLabel="누르고 말하기"
        labels={{
          speaking: 'Ava 가 말하고 있어요',
          listening: '듣고 있어요 — 편하게 말해 보세요',
          thinking: '답을 생각하고 있어요…',
          heard: '들린 말',
          sendHeard: '말 끝 · 보내기',
          end: '통화 종료',
          me: '나',
          minimize: '화면 접기 (통화는 계속)',
          tikitaka: '티키타카 진행 중',
          speakHint: '편하게 말해 보세요. 다 들으면 선생님이 바로 답해요.',
          ready: '통화 중 · 말이 끝나면 자동으로 들어요',
        }}
      />

      {/* 통화 대본 다시 보기/듣기 — 방금 통화(이 기기) */}
      <CallReplayModal
        open={replayOpen}
        onOpenChange={setReplayOpen}
        replay={lastReplay}
        title="▶ 다시 보기/듣기 — 방금 통화"
      />

      {/* Gemini 키 설정 모달 */}
      <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-indigo-500" />
              Gemini 실시간 튜터 연결
            </DialogTitle>
            <DialogDescription className="text-[12px] leading-relaxed">
              Google AI Studio 무료 키를 넣으면 <b>{GEMINI_MODEL}</b> 로 자유 대화·문법 교정이 실시간으로 이뤄집니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm text-slate-600">
            <p
              className={cn(
                'rounded-lg px-3 py-2 text-[12px] font-medium',
                geminiReady ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-50 text-slate-600'
              )}
              data-testid="tutor-key-state"
            >
              {geminiReady
                ? `연결됨 — ${gemini.model || GEMINI_MODEL} · 키 ${maskApiKey(gemini.api_key)} · 저장 위치 ${gemini.source === 'firestore' ? 'Firestore(hq_settings/gemini)' : '이 브라우저'}`
                : '아직 키가 없습니다. 지금은 내장 규칙 엔진으로 대화합니다.'}
            </p>

            <div>
              <label className="text-[11px] font-semibold text-slate-700" htmlFor="gemini-key-input">
                Gemini API 키
              </label>
              <div className="mt-1 flex items-center gap-1.5">
                <Input
                  id="gemini-key-input"
                  type={keyReveal ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={(e) => { setKeyDraft(e.target.value); setKeyResult(null); }}
                  placeholder={geminiReady ? '새 키로 바꿀 때만 입력 (지금 키는 위에 표시)' : 'AIza… 로 시작하는 키'}
                  autoComplete="off"
                  spellCheck={false}
                  data-testid="tutor-key-input"
                  className="font-mono text-[12px]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  onClick={() => setKeyReveal((v) => !v)}
                  aria-label={keyReveal ? '키 가리기' : '키 글자로 보기'}
                >
                  {keyReveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                무료 키 발급:
                <a href={GEMINI_STUDIO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-indigo-600 underline underline-offset-2">
                  aistudio.google.com/apikey <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestKey}
                disabled={keyBusy}
                data-testid="tutor-key-test"
              >
                {keyBusy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <PlugZap className="mr-1 h-3.5 w-3.5" />}
                연결 테스트
              </Button>
              <Button type="button" size="sm" onClick={handleSaveKey} disabled={keyBusy || !keyDraft.trim()} data-testid="tutor-key-save">
                저장
              </Button>
            </div>

            {keyResult && (
              <p
                className={cn(
                  'rounded-lg px-3 py-2 text-[11px] leading-relaxed',
                  keyResult.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
                )}
                data-testid="tutor-key-result"
              >
                {keyResult.ok
                  ? `${keyResult.kind === 'test' ? '연결 성공' : ''}${keyResult.message || ''}${keyResult.latency_ms ? ` (${keyResult.latency_ms}ms · ${keyResult.model || GEMINI_MODEL})` : ''}`
                  : keyResult.message}
              </p>
            )}

            <ul className="space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
              <li>· 저장 위치: Firestore <b>hq_settings/gemini</b> + 이 브라우저(localStorage)</li>
              <li>· 소스 코드·배포 번들에는 키를 넣지 않습니다(GitHub 키 스캔으로 폐기되지 않도록)</li>
              <li>· 일일 한도 {GEMINI_FREE_QUOTA.requests_per_day}회 · 한도를 넘거나 키가 없으면 내장 엔진으로 자동 폴백</li>
            </ul>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─────────────────────────── 메시지 / 교정 카드 ─────────────────────────── */

function ChatMessage({ message, playing, onSpeak, onChip, primaryColor }) {
  if (message.role === 'student') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[92%] space-y-1.5">
          <div
            className="rounded-2xl rounded-tr-md px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm"
            style={{ backgroundColor: primaryColor }}
          >
            {message.text}
          </div>
          <CorrectionCard correction={message.correction} onSpeak={onSpeak} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[92%] space-y-1.5">
        <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-600">
              A
            </span>
            <span className="text-[10px] font-semibold text-indigo-500">Ava · 원어민 선생님</span>
            {message.phone && (
              <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">📞 예약 전화</span>
            )}
            {message.praise && <span className="text-[10px] text-emerald-600">{message.praise}</span>}
            {message.engine === 'gemini' && (
              <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500">✨ 실시간 AI</span>
            )}
          </div>
          <p className="text-[13px] font-medium leading-relaxed text-slate-800">{message.text}</p>
          {message.korean && (
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{message.korean}</p>
          )}
          <button
            type="button"
            onClick={() => onSpeak(message.text, message.id)}
            className={cn(
              'mt-2 inline-flex items-center gap-1 text-[10px] font-medium',
              playing ? 'text-indigo-600' : 'text-slate-400 hover:text-indigo-600'
            )}
          >
            <Volume2 className={cn('h-3 w-3', playing && 'animate-pulse')} />
            {playing ? '읽는 중' : '다시 듣기'}
          </button>
        </div>
        {message.chips?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.chips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onChip(chip)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CorrectionCard({ correction, onSpeak }) {
  if (!correction) return null;
  const { issues = [], tips = [], corrected, hasIssues } = correction;

  if (!hasIssues && tips.length === 0) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> 문법 오류 없음 — 자연스러운 문장이에요
        {corrected && corrected !== correction.original && <span className="font-normal">· {corrected}</span>}
      </div>
    );
  }

  if (!hasIssues) {
    return (
      <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-2.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" /> 문법 오류 없음
        </p>
        {corrected && (
          <p className="text-[11px] font-medium leading-snug text-slate-600">{corrected}</p>
        )}
        {tips.map((tip) => (
          <p key={tip} className="text-[10px] leading-snug text-slate-500">💡 {tip}</p>
        ))}
      </div>
    );
  }

  return (
    <div
      className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5"
      data-testid="correction-card"
    >
      <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-800">
        <AlertCircle className="h-3 w-3" /> 문법·표현 교정 {issues.length}건
      </div>

      {issues.map((issue, index) => (
        <div key={`${issue.from}-${issue.to}-${index}`} className="rounded-lg bg-white px-2 py-1.5">
          <p className="text-[11px] leading-snug">
            <span className="text-rose-500 line-through decoration-rose-300">{issue.from}</span>
            <span className="mx-1 text-slate-400">→</span>
            <span className="font-semibold text-emerald-700">{issue.to}</span>
          </p>
          {issue.why && <p className="mt-0.5 text-[10px] leading-snug text-slate-500">{issue.why}</p>}
        </div>
      ))}

      {corrected && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-2 py-1.5">
          <p className="text-[11px] font-medium leading-snug text-emerald-800">{corrected}</p>
          <button
            type="button"
            onClick={() => onSpeak(corrected)}
            className="shrink-0 text-emerald-600 hover:text-emerald-800"
            aria-label="교정된 문장 듣기"
          >
            <Volume2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {tips.map((tip) => (
        <p key={tip} className="text-[10px] leading-snug text-amber-800">💡 {tip}</p>
      ))}
    </div>
  );
}
