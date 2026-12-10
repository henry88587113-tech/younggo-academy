import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  loadGeminiSettings,
  saveGeminiSettings,
  requestGeminiTutor,
  testGeminiKey,
  maskApiKey,
  GEMINI_MODEL,
  GEMINI_STUDIO_URL,
  GEMINI_FREE_QUOTA,
} from '@/lib/geminiTutor';
import {
  speakTutor,
  stopTutorSpeech,
  recognitionSupported,
  createRecognizer,
  ttsSupported,
} from '@/lib/tutorSpeech';
import { cn } from '@/lib/utils';

const AVATAR_MODE_KEY = 'playon_tutor_avatar_mode_v1';

function readAvatarMode() {
  try {
    const value = localStorage.getItem(AVATAR_MODE_KEY);
    return value === '3d' ? '3d' : 'human';
  } catch (e) {
    return 'human';
  }
}

/**
 * AiTutorPanel — AI 아바타 영어 튜터 화면 본체.
 *  · 학생 포털(/student/tutor), 학원 공개 사이트 체험, 원장님 미리보기에서 같은 컴포넌트를 쓴다.
 *  · 기본 아바타는 사람 선생님 사진(HumanTutorAvatar). 도형 3D 캐릭터는 토글로만.
 *  · 대화 엔진은 Gemini `gemini-3.5-flash-lite` 실시간 티키타카.
 *    키가 없거나 한도 초과·오류면 내장 규칙 엔진(과금 0원)으로 자동 폴백한다.
 *  · variant: 'page' | 'guest' | 'preview'
 */
export default function AiTutorPanel({
  variant = 'page',
  academyName,
  primaryColor = '#2563EB',
  studentName,
}) {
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

  const energyRef = useRef(0);
  const speechRef = useRef(null);
  const recogRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const turnRef = useRef(0);
  const historyRef = useRef([]);

  const micSupported = useMemo(() => recognitionSupported(), []);
  const voiceSupported = useMemo(() => ttsSupported(), []);
  const geminiReady = !!gemini.connected;

  /* ── Gemini 키 불러오기 (Firestore hq_settings/gemini > localStorage) ── */
  useEffect(() => {
    let alive = true;
    loadGeminiSettings()
      .then((settings) => {
        if (!alive) return;
        setGemini(settings);
        setKeyDraft('');
      })
      .catch(() => {
        if (alive) setGemini({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'error' });
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(AVATAR_MODE_KEY, avatarMode);
    } catch (e) {
      /* noop */
    }
  }, [avatarMode]);

  const resetScenario = useCallback((id) => {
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
    try {
      if (recogRef.current) recogRef.current.abort();
    } catch (e) {
      /* noop */
    }
  }, []);

  const speak = useCallback((text, messageId) => {
    if (speechRef.current) speechRef.current.cancel();
    setSpeaking(true);
    setPlayingId(messageId || null);
    speechRef.current = speakTutor({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onStart: () => setSpeaking(true),
      onEnd: () => {
        energyRef.current = 0;
        setSpeaking(false);
        setPlayingId(null);
      },
    });
  }, []);

  const stopAllAudio = useCallback(() => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    energyRef.current = 0;
    setSpeaking(false);
    setPlayingId(null);
  }, []);

  const send = useCallback(async (raw) => {
    const text = String(raw ?? input).trim();
    if (!text || busy) return;
    stopAllAudio();
    setInput('');
    setNotice('');
    setEngineNotice('');

    const localCorrection = correctEnglish(text);
    const studentMsgId = `s-${Date.now()}`;
    const historySnapshot = historyRef.current.slice(-10);
    setMessages((prev) => [...prev, { id: studentMsgId, role: 'student', text, correction: localCorrection }]);
    historyRef.current = [...historyRef.current, { role: 'student', text }];
    setBusy(true);

    // ① 실시간 Gemini — 키가 있을 때만 호출한다.
    let reply = null;
    let engine = 'local';
    if (gemini.connected) {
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
        reply = {
          english: res.english,
          korean: res.korean,
          chips: res.chips,
          praise: res.praise,
          correction: { ...res.correction, original: text },
        };
        // 학생 말풍선의 교정 카드를 Gemini 교정으로 바꾼다.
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
    speak(reply.english, tutorMsgId);
    if (inputRef.current) inputRef.current.focus();
  }, [busy, input, scenarioId, speak, stopAllAudio, gemini, studentName]);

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
  const isGuest = variant === 'guest';
  const isPreview = variant === 'preview';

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

  return (
    <div className="w-full" data-testid="ai-tutor-panel" data-tutor-engine={geminiReady ? 'gemini' : 'local'}>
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
              <ShieldCheck className="mr-1 w-3 h-3" /> {geminiReady ? '무료 키 · 과금 0원' : '과금 0원'}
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
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* ── 왼쪽: 아바타 무대 ── */}
        <div className="space-y-3">
          {avatarMode === 'human' ? (
            <HumanTutorAvatar
              speaking={speaking}
              listening={listening}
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
              geminiReady ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-slate-50'
            )}
            data-testid="tutor-engine-status"
          >
            <p
              className={cn(
                'flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed',
                geminiReady ? 'text-emerald-800' : 'text-slate-600'
              )}
            >
              {geminiReady ? <Zap className="mt-0.5 w-3.5 h-3.5 shrink-0" /> : <ShieldCheck className="mt-0.5 w-3.5 h-3.5 shrink-0" />}
              {geminiReady
                ? `실시간 Gemini 연결됨 · ${gemini.model || GEMINI_MODEL}`
                : '무료 내장 엔진 동작 중 — Gemini 키를 넣으면 실시간 티키타카'}
            </p>
            <p className={cn('mt-1 text-[10px] leading-relaxed', geminiReady ? 'text-emerald-700/80' : 'text-slate-500')}>
              {geminiReady
                ? `키 ${maskApiKey(gemini.api_key)} · ${gemini.source === 'firestore' ? 'Firestore 저장값' : '이 브라우저 저장값'} · 무료 한도 하루 ${GEMINI_FREE_QUOTA.requests_per_day}회`
                : '외부 API 호출 없이 브라우저 안 규칙으로 교정합니다(과금 0원).'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={() => setKeyOpen(true)}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2"
                data-testid="tutor-open-key"
              >
                <KeyRound className="w-3 h-3" /> Gemini API 키 설정
              </button>
              {lastEngine === 'gemini' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                  <PlugZap className="w-3 h-3" /> 최근 답변 Gemini
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-400">
            <span className={cn('rounded-full px-2 py-0.5', voiceSupported ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700')}>
              {voiceSupported ? '🔊 TTS 발음 지원' : '🔇 이 브라우저는 TTS 미지원 — 자막으로 표시'}
            </span>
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
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant={listening ? 'default' : 'outline'}
                onClick={toggleListening}
                className={cn('h-10 w-10 shrink-0', listening && 'bg-rose-600 hover:bg-rose-700')}
                title={micSupported ? '영어로 말하기' : '이 브라우저는 음성 인식을 지원하지 않습니다'}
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
            </p>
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
                : '아직 키가 없습니다. 지금은 내장 규칙 엔진(과금 0원)으로 대화합니다.'}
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
              <li>· 무료 등급 하루 {GEMINI_FREE_QUOTA.requests_per_day}회 · 한도를 넘거나 키가 없으면 내장 엔진으로 자동 폴백</li>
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
