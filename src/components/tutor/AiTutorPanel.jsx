import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  MicOff,
} from 'lucide-react';
import HumanTutorAvatar from '@/components/tutor/HumanTutorAvatar';
import TutorAvatar from '@/components/tutor/TutorAvatar';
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
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { logTutorTurn } from '@/lib/tutorUsageLog';

const AVATAR_MODE_KEY = 'playon_tutor_avatar_mode_v1';
const CALL_TIP_KEY = 'playon_tutor_call_tip_v1';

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

function readCallTip() {
  try {
    return localStorage.getItem(CALL_TIP_KEY) !== 'off';
  } catch (e) {
    return true;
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

/**
 * AiTutorPanel — AI 아바타 영어 튜터 화면 본체.
 *  · 학생 포털(/student/tutor), 학원 공개 사이트 체험, 원장님 미리보기에서 같은 컴포넌트를 쓴다.
 *  · 기본 아바타는 사람 선생님 사진(HumanTutorAvatar). 도형 3D 캐릭터는 토글로만.
 *  · 대화 엔진은 Gemini `gemini-3.5-flash-lite` 실시간 티키타카.
 *    키가 없거나 한도 초과·오류면 내장 규칙 엔진(과금 0원)으로 자동 폴백한다.
 *  · 📞 실시간 음성 대화(통화) 모드 — 버튼 한 번으로 손 안 대고 말로만 대화한다.
 *    인사(TTS) → 0.3초 뒤 자동 마이크 → 말이 끝나면 자동 전송 → 답변(TTS) → 다시 자동 마이크 … 반복.
 *  · variant: 'page' | 'guest' | 'preview'
 */
export default function AiTutorPanel({
  variant = 'page',
  academyName,
  academyCode = '',
  sourceType,
  primaryColor = '#2563EB',
  studentName,
}) {
  const { user } = useAuth();
  const isAdminUser =
    user?.role === 'hq' ||
    user?.role === 'admin' ||
    user?.role === 'director' ||
    user?.role === 'academy' ||
    variant === 'preview';
  const [scenarioId, setScenarioId] = useState('intro');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const [stats, setStats] = useState({ turns: 0, corrections: 0 });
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
  const callRef = useRef({ active: false, rec: null, recBusy: false, timer: null, token: 0, silentTurns: 0, startRetries: 0 });
  const callStateRef = useRef('idle');
  const callTipRef = useRef(callTip);
  const beginListeningRef = useRef(null);
  const endCallRef = useRef(null);
  const sendRef = useRef(null);
  const micPermissionRef = useRef(null);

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

  const setCallPhase = useCallback((phase) => {
    callStateRef.current = phase;
    setCallState(phase);
  }, []);

  useEffect(() => {
    callTipRef.current = callTip;
    try {
      localStorage.setItem(CALL_TIP_KEY, callTip ? 'on' : 'off');
    } catch (e) {
      /* noop */
    }
  }, [callTip]);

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

  useEffect(() => {
    try {
      localStorage.setItem(AVATAR_MODE_KEY, avatarMode);
    } catch (e) {
      /* noop */
    }
  }, [avatarMode]);

  /* AI 가 말하는 동안에는 마이크 인식을 멈춘다 — 아바타 목소리를 자기 말로 인식하지 않게 */
  const pauseMicForSpeech = useCallback(() => {
    const call = callRef.current;
    if (call.timer) {
      clearTimeout(call.timer);
      call.timer = null;
    }
    if (call.active) setCallPhase('speaking');
    if (call.rec) {
      try { call.rec.stop(); } catch (e) { /* noop */ }
      call.recBusy = false;
    }
    if (recogRef.current) {
      try { recogRef.current.stop(); } catch (e) { /* noop */ }
      setListening(false);
    }
  }, [setCallPhase]);

  const speak = useCallback((text, messageId, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    primeSpeech(); // 사용자 제스처 안에서 성우 오디오 잠금 해제
    pauseMicForSpeech();
    setSpeaking(true);
    setPlayingId(messageId || null);
    speechRef.current = speakTutor({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onStart: () => setSpeaking(true),
      onSilent: () => setVoiceHint(VOICE_SILENT_HINT),
      onEngine: setVoiceEngine,
      onEnd: () => {
        energyRef.current = 0;
        setSpeaking(false);
        setPlayingId(null);
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech]);

  const speakTipKo = useCallback((text, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    primeSpeech();
    pauseMicForSpeech();
    setSpeaking(true);
    speechRef.current = speakKorean({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onSilent: () => setVoiceHint(VOICE_SILENT_HINT),
      onEngine: setVoiceEngine,
      onEnd: () => {
        energyRef.current = 0;
        setSpeaking(false);
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech]);

  const stopAllAudio = useCallback(() => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    energyRef.current = 0;
    setSpeaking(false);
    setPlayingId(null);
  }, []);

  /* ── 통화 종료 ── */
  const endCall = useCallback(() => {
    const call = callRef.current;
    call.active = false;
    call.token += 1;
    call.recBusy = false;
    call.silentTurns = 0;
    call.startRetries = 0;
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.rec) {
      const rec = call.rec;
      call.rec = null;
      try { rec.abort(); } catch (e) { /* noop */ }
    }
    stopAllAudio();
    setCallActive(false);
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallHeard('');
  }, [stopAllAudio]);
  endCallRef.current = endCall;

  const resetScenario = useCallback((id) => {
    endCallRef.current?.();
    const opening = buildOpening(id);
    turnRef.current = 0;
    historyRef.current = [{ role: 'tutor', text: opening.english }];
    setScenarioId(id);
    setStats({ turns: 0, corrections: 0 });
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
  }, []);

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
    callRef.current.active = false;
    if (callRef.current.rec) {
      try { callRef.current.rec.abort(); } catch (e) { /* noop */ }
    }
    try {
      if (recogRef.current) recogRef.current.abort();
    } catch (e) {
      /* noop */
    }
  }, []);

  /* ── 자동 듣기 (통화 루프) ──
   *  · 인식기는 통화 시작 때 1개만 만들어 끝까지 재사용한다.
   *    매 턴 새 SpeechRecognition 을 만들면 모바일·인앱 브라우저에서 마이크 권한 팝업이 계속 다시 뜼다.
   *  · 결과 없이 끝나면(무음) 자동 재시도는 1회만, 그 뒤로는 사용자가 '다시 듣기'를 누른다. */
  const buildRecognizer = useCallback(() => createRecognizer({
    continuous: false,
    onResult: (text, isFinal) => {
      const call = callRef.current;
      if (!call.active) return;
      setCallHeard(text);
      if (!isFinal || !text.trim()) return;
      call.silentTurns = 0;
      call.recBusy = false;
      try { call.rec?.stop(); } catch (e) { /* noop */ }
      setCallPhase('thinking');
      sendRef.current?.(text.trim(), { fromCall: true, callToken: call.token });
    },
    onEnd: () => {
      const call = callRef.current;
      call.recBusy = false;
      if (!call.active) return;
      // 답변 중(thinking)·말하는 중(speaking)·일시정지(paused)에는 자동 재시작하지 않는다.
      if (callStateRef.current !== 'listening') return;
      call.silentTurns += 1;
      if (call.silentTurns > 1) {
        setNotice('음성이 잘 안 들려요. 주변 소음이 크거나 마이크가 막혀 있으면 다시 듣기를 눌러 주세요.');
        setCallPhase('paused');
        return;
      }
      if (call.timer) clearTimeout(call.timer);
      call.timer = setTimeout(() => beginListeningRef.current?.(), 650);
    },
    onError: (message, code) => {
      const call = callRef.current;
      if (!call.active || code === 'aborted') return;
      setNotice(message);
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        call.recBusy = false;
        call.rec = null;
        setCallPhase('paused');
      }
    },
  }), [setCallPhase]);

  const beginListening = useCallback(() => {
    const call = callRef.current;
    if (!call.active) return;
    if (call.recBusy) return;
    if (call.timer) {
      clearTimeout(call.timer);
      call.timer = null;
    }
    setCallHeard('');
    setCallPhase('listening');

    if (!call.rec) {
      const rec = buildRecognizer();
      if (!rec) {
        setNotice('이 브라우저는 음성 인식을 지원하지 않아요. Chrome·Safari 최신 버전에서 시도해 주시거나, 아래 입력창에 영어로 적어 주세요.');
        endCallRef.current?.();
        return;
      }
      call.rec = rec;
    }

    try {
      call.rec.start();
      call.recBusy = true;
      call.startRetries = 0;
    } catch (e) {
      // 이미 돌고 있거나 상태가 꼬인 경우 — 최대 2회만 더 시도하고 멈춘다(권한 팝업 반복 방지)
      call.recBusy = false;
      call.startRetries = (call.startRetries || 0) + 1;
      if (call.startRetries >= 3) {
        setNotice('마이크를 열지 못했어요. 브라우저의 마이크 권한을 확인한 뒤 다시 듣기를 눌러 주세요.');
        setCallPhase('paused');
        call.rec = null;
        return;
      }
      call.rec = null; // 다음 시도는 새 인식기로
      call.timer = setTimeout(() => beginListeningRef.current?.(), 700);
    }
  }, [buildRecognizer, setCallPhase]);
  beginListeningRef.current = beginListening;

  /* 성우 오디오가 끝난 뒤 약 220ms 쉬었다가 다시 듣기 — 오디오 잔향을 자기 말로 인식하지 않게 */
  const resumeListeningSoon = useCallback((delay = 220) => {
    const call = callRef.current;
    if (!call.active) return;
    const token = call.token;
    if (call.timer) clearTimeout(call.timer);
    call.timer = setTimeout(() => {
      call.timer = null;
      if (!callRef.current.active || callRef.current.token !== token) return;
      beginListeningRef.current?.();
    }, delay);
  }, []);
  const resumeListeningSoonRef = useRef(null);
  resumeListeningSoonRef.current = resumeListeningSoon;

  /* ── 통화 시작 ── */
  const startCall = useCallback(() => {
    endCallRef.current?.();
    setNotice('');
    setVoiceHint('');
    if (!micSupported) {
      setNotice('이 브라우저는 음성 인식을 지원하지 않아요. Chrome·Safari 최신 버전에서 시도해 주시거나, 아래 입력창에 영어로 적어 주세요.');
      return;
    }

    // ① 마이크 권한은 통화 시작 때 이 한 번만 물어본다.
    //    (매 턴 새 인식기를 만들며 '허용하시겠습니까?'가 반복되는 문제의 근본 수정)
    micPermissionRef.current = ensureMicPermission();

    const call = callRef.current;
    call.active = true;
    call.token += 1;
    call.silentTurns = 0;
    call.recBusy = false;
    call.startRetries = 0;
    call.rec = null;
    setCallActive(true);
    setCallHeard('');
    setCallPhase('speaking');

    // ② 인사 발화는 사용자 제스처 안에서 바로 시작한다.
    //    (무음 준비발화를 먼저 넣고 그것을 cancel 하면 모바일의 오디오 잠금 해제가 무력화되므로
    //     통화 시작에서는 준비발화를 쓰지 않고 인사 자체를 첫 발화로 쓴다)
    const opening = buildOpening(scenarioId);
    speak(opening.english, `opening-${scenarioId}`, () => {
      if (!callRef.current.active) return;
      Promise.resolve(micPermissionRef.current)
        .then((perm) => {
          if (!callRef.current.active) return;
          if (perm && !perm.ok) {
            setNotice(perm.message);
            setCallPhase('paused');
            return;
          }
          // 인식기가 마이크를 닫은 직후(often 안드로이드 오디오 세션 해제) 잠기지 않도록 짧게 기다렸다 열기
          resumeListeningSoonRef.current?.(220);
        })
        .catch(() => {
          if (!callRef.current.active) return;
          resumeListeningSoonRef.current?.(220);
        });
    });
  }, [micSupported, scenarioId, speak, setCallPhase]);

  const send = useCallback(async (raw, opts = {}) => {
    const text = String(raw ?? input).trim();
    if (!text || busy) return;
    if (aiQuotaLocked) {
      setNotice('무료 테스트 5회를 모두 사용했습니다. 계속 실시간 AI 아바타와 대화하시려면 유료 플랜(또는 학원 가맹) 신청이 필요합니다.');
      return;
    }
    stopAllAudio();
    setInput('');
    setNotice('');
    setEngineNotice('');

    const localCorrection = correctEnglish(text);
    const studentMsgId = `s-${Date.now()}`;
    const historySnapshot = historyRef.current.slice(-GEMINI_HISTORY_TURNS);
    setMessages((prev) => [...prev, { id: studentMsgId, role: 'student', text, correction: localCorrection }]);
    historyRef.current = [...historyRef.current, { role: 'student', text }];
    setBusy(true);

    // ① 실시간 Gemini — 키가 있고 무료 AI 체험 횟수가 남았을 때만 호출한다.
    let reply = null;
    let engine = 'local';
    if (gemini.connected && aiQuotaLeft > 0) {
      const res = await requestGeminiTutor({
        apiKey: gemini.api_key,
        history: historySnapshot,
        studentText: text,
        scenarioId,
        scenario: getScenario(scenarioId),
        studentName,
      });
      if (res.ok) {
        engine = 'gemini';
        /* 정상 응답을 받은 턴만 무료 AI 체험 1회로 센다 (402·429·오류는 깎지 않는다) */
        const nextQuota = recordAiCall({ isMember: memberSession, userId: quotaId });
        setAiQuota(nextQuota);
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
        setEngineNotice(res.message);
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
    const hasIssues = !!reply.correction?.hasIssues || localCorrection.issues.length > 0;
    setStats((s) => ({ turns: s.turns + 1, corrections: s.corrections + (hasIssues ? 1 : 0) }));
    setBusy(false);
    if (callRef.current.active) setCallPhase('speaking');
    const callEndedMeanwhile = !!opts.fromCall && !callRef.current.active;
    if (callEndedMeanwhile) {
      // 통화를 끊은 뒤 도착한 답변 — 화면에만 남기고 소리는 내지 않는다.
      return;
    }
    if (opts.fromCall) {
      setCallPhase('speaking');
      // 인식기가 마이크를 닫은 직후 바로 speak() 하면 안드로이드에서 오디오 세션이 풀리며 소리가 씹힌다.
      // 잠시(약 220ms) 기다렸다 발화한다.
      await new Promise((resolve) => { setTimeout(resolve, 220); });
      if (!callRef.current.active) return;
    }
    speak(reply.english, tutorMsgId, () => {
      // 통화 모드: 영어 답변을 다 읽었으면 (한국어 팁 후) 다시 자동으로 듣는다.
      if (!callRef.current.active) return;
      const resume = () => {
        if (!callRef.current.active) return;
        resumeListeningSoonRef.current?.(220);
      };
      const tip = buildKoreanTip(reply.correction);
      if (callTipRef.current && tip) {
        setCallPhase('speaking');
        speakTipKo(tip, resume);
      } else {
        resume();
      }
    });
    if (inputRef.current) inputRef.current.focus();
  }, [busy, input, scenarioId, speak, speakTipKo, stopAllAudio, gemini, studentName, setCallPhase, aiQuotaLeft, aiQuotaLocked, memberSession, quotaId, variant, user, academyName, academyCode, usageSource]);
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
    setNotice('');
    const rec = createRecognizer({
      onResult: (text) => {
        setInput(text);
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
  const cleanTurns = Math.max(0, stats.turns - stats.corrections);
  const avatarListening = listening || (callActive && callState === 'listening');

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
              <ShieldCheck className="mr-1 w-3 h-3" /> {isGuest
                ? `무료 AI 체험 ${aiQuotaLeft}/${aiQuota.limit}`
                : isPreview
                  ? '원장님 미리보기'
                  : `오늘 AI 대화 ${aiQuotaLeft}/${aiQuota.limit}`}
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

          {/* 목소리 안내 — 실제 음성이 시작되지 않을 때만 뜼다 (정상 재생에는 안 나온다) */}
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
                  onClick={startCall}
                  disabled={aiQuotaLocked}
                  aria-disabled={aiQuotaLocked}
                  className={cn(
                    'flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-[13px] font-bold text-white shadow-sm transition active:scale-[0.99]',
                    aiQuotaLocked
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
                  버튼 한 번이면 손 안 대고 말로만 대화해요. 선생님이 먼저 인사하고, 말이 끝나면 자동으로 알아듣고 다시 질문합니다.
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
                    무료 테스트를 모두 사용해 새 대화는 유료 플랜(학원 가맹) 후 시작됩니다.
                  </p>
                )}
                {aiQuota.kind === 'member' && aiQuotaOver && (
                  <p className="mt-1 text-[10px] font-semibold leading-relaxed text-slate-500">
                    오늘 AI 대화 한도를 채워 내장 엔진으로 대화해요. 통화는 그대로 됩니다.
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
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-bold text-rose-700"
                    data-testid="tutor-call-state"
                  >
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', callState === 'listening' ? 'animate-pulse bg-rose-500' : 'bg-rose-400')} />
                    <span className="truncate">{callStatusText || '연결 중…'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={endCall}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-700"
                    data-testid="tutor-call-end"
                  >
                    <span className="text-[11px] leading-none">🔴</span>
                    대화 종료
                  </button>
                </div>

                {callState === 'paused' && (
                  <button
                    type="button"
                    onClick={() => {
                      const call = callRef.current;
                      call.silentTurns = 0;
                      call.startRetries = 0;
                      call.recBusy = false;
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
                  교정 내용을 한국어 음성으로도 들려주기
                </label>
              </div>
            )}
          </div>

          {/* 시나리오 선택 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <MessageSquare className="w-3.5 h-3.5" /> 상황별 회화 시나리오
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {TUTOR_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { stopAllAudio(); resetScenario(s.id); }}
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
                ? `실시간 Gemini 연결됨 · ${gemini.model || GEMINI_MODEL}`
                : aiQuotaLocked
                  ? '무료 테스트 5회 사용 완료 — 유료 플랜·학원 가맹 후 다시 대화할 수 있어요'
                  : aiQuotaOver
                    ? '내장 대화 엔진으로 연습 중 — 오늘 AI 대화 한도 사용 완료'
                    : '내장 대화 엔진 동작 중 — Gemini 키를 넣으면 실시간 티키타카'}
            </p>
            <p className={cn('mt-1 text-[10px] leading-relaxed', geminiReady && !aiQuotaOver ? 'text-emerald-700/80' : 'text-slate-500')}>
              {geminiReady && !aiQuotaOver
                ? (isAdminUser
                  ? `키 ${maskApiKey(gemini.api_key)} · ${gemini.source === 'firestore' ? 'Firestore 저장값' : '이 브라우저 저장값'} · 일일 한도 ${GEMINI_FREE_QUOTA.requests_per_day}회 · ${aiQuotaLabel}`
                  : `실시간 AI 티키타카 대화 엔진 연결됨 · ${aiQuotaLabel}`)
                : aiQuotaLocked
                  ? `체험 ${aiQuota.limit}회를 모두 사용했습니다 · ${aiQuotaLabel}`
                  : aiQuotaOver
                    ? `외부 API 호출 없는 내장 엔진으로 교정합니다 · ${aiQuotaLabel}`
                    : '외부 API 호출 없이 브라우저 안 규칙으로 교정합니다.'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {isAdminUser && (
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
                  <PlugZap className="w-3 h-3" /> 최근 답변 Gemini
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
                    : '🔊 TTS 발음 지원')
                : '🔇 이 브라우저는 TTS 미지원 — 자막으로 표시'}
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
                {stats.turns}턴 · 교정 {stats.corrections}건 · 오류 없는 문장 {cleanTurns}/{stats.turns}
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
            {aiQuotaLocked ? (
              <div
                className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-4 text-center"
                data-testid="tutor-ai-quota-done"
              >
                <p className="text-[15px] font-extrabold text-slate-900">🎟 무료 테스트 {aiQuota.limit}회를 모두 사용했습니다.</p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
                  계속 실시간 AI 아바타와 대화하시려면 <b className="font-bold text-indigo-700">유료 플랜(또는 학원 가맹)</b> 신청이 필요합니다.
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
            {aiQuota.kind === 'member' && aiQuotaOver && (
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
                placeholder={listening ? '듣고 있어요… 영어로 말해 보세요' : '영어로 답해 보세요. 예) I goed to school yesterday'}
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
          <div className="mb-1 flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-600">
              A
            </span>
            <span className="text-[10px] font-semibold text-indigo-500">Ava · 원어민 선생님</span>
            {message.praise && <span className="text-[10px] text-emerald-600">{message.praise}</span>}
            {message.engine === 'gemini' && (
              <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500">GEMINI</span>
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
