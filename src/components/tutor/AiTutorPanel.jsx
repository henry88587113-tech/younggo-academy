import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Mic,
  Square,
  Send,
  Volume2,
  Sparkles,
  Info,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wand2,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import TutorAvatar from '@/components/tutor/TutorAvatar';
import {
  TUTOR_SCENARIOS,
  TUTOR_ENGINE_STATUS,
  correctEnglish,
  buildTutorTurn,
  buildOpening,
  externalEngineSlot,
  externalEngineAdapter,
  getScenario,
} from '@/lib/aiTutor';
import {
  speakTutor,
  stopTutorSpeech,
  recognitionSupported,
  createRecognizer,
  ttsSupported,
} from '@/lib/tutorSpeech';
import { cn } from '@/lib/utils';

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * AiTutorPanel — AI 아바타 영어 튜터 화면 본체.
 *  · 학생 포털(/student/tutor), 학원 공개 사이트 체험, 원장님 미리보기에서 같은 컴포넌트를 쓴다.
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
  const [keyOpen, setKeyOpen] = useState(false);

  const energyRef = useRef(0);
  const speechRef = useRef(null);
  const recogRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const turnRef = useRef(0);

  const micSupported = useMemo(() => recognitionSupported(), []);
  const voiceSupported = useMemo(() => ttsSupported(), []);

  const resetScenario = useCallback((id) => {
    const opening = buildOpening(id);
    turnRef.current = 0;
    setScenarioId(id);
    setStats({ turns: 0, corrections: 0 });
    setInput('');
    setNotice('');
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

    const correction = correctEnglish(text);
    const studentMsgId = `s-${Date.now()}`;
    setMessages((prev) => [...prev, { id: studentMsgId, role: 'student', text, correction }]);
    setBusy(true);

    // 외부 엔진(Gemini Live 등) 슬롯 — 연결 전에는 ok:false 로 내장 엔진을 쓴다.
    let reply = buildTutorTurn({
      scenarioId,
      turnIndex: turnRef.current,
      studentText: correction.corrected,
      correction,
    });
    try {
      const external = await externalEngineAdapter({ scenarioId, text: correction.corrected, correction });
      if (external && external.ok && external.english) {
        reply = { ...reply, ...external };
      }
    } catch (e) {
      /* 외부 엔진 실패 → 내장 엔진 응답 유지 */
    }

    await sleep(420);
    turnRef.current += 1;
    const tutorMsgId = `t-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tutorMsgId,
        role: 'tutor',
        text: reply.english,
        korean: reply.korean,
        chips: reply.chips,
        praise: reply.praise,
        coachTip: reply.coachTip,
      },
    ]);
    setStats((s) => ({
      turns: s.turns + 1,
      corrections: s.corrections + (correction.issues.length > 0 ? 1 : 0),
    }));
    setBusy(false);
    speak(reply.english, tutorMsgId);
    if (inputRef.current) inputRef.current.focus();
  }, [busy, input, scenarioId, speak, stopAllAudio]);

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

  const scenario = getScenario(scenarioId);
  const cleanTurns = Math.max(0, stats.turns - stats.corrections);
  const isGuest = variant === 'guest';
  const isPreview = variant === 'preview';

  return (
    <div className="w-full" data-testid="ai-tutor-panel">
      {/* 상단 머리말 (학생 포털) */}
      {variant === 'page' && (
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">🎙️ AI 아바타 영어 튜터</h1>
            <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100">프리미엄</Badge>
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
              <ShieldCheck className="mr-1 w-3 h-3" /> 과금 0원
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {studentName ? `${studentName}님, ` : ''}3D 아바타 <b>Ava</b>와 영어로 대화하고, 틀린 문장은 그 자리에서 교정받으세요.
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
          <TutorAvatar
            speaking={speaking}
            energyRef={energyRef}
            primaryColor={primaryColor}
            className={cn('w-full shadow-sm', isGuest ? 'aspect-[5/4] max-h-[260px]' : 'aspect-[4/3] max-h-[380px] sm:aspect-[4/5] sm:max-h-none')}
          />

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
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-emerald-800">
              <ShieldCheck className="mt-0.5 w-3.5 h-3.5 shrink-0" />
              {TUTOR_ENGINE_STATUS.badge}
            </p>
            <button
              type="button"
              onClick={() => setKeyOpen(true)}
              className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-2"
            >
              <Info className="w-3 h-3" /> 연결 슬롯 자세히
            </button>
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
              isGuest ? 'h-[300px]' : 'h-[380px] lg:h-[470px]'
            )}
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
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Ava가 문장을 확인하는 중…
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

      <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              외부 실시간 엔진 연결 슬롯
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-slate-600">
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-800">
              지금 이 화면은 <b>내장 규칙 엔진</b>으로 동작합니다. 외부 API 호출이 없어 <b>과금 0원</b>입니다.
            </p>
            <div>
              <p className="text-[12px] font-semibold text-slate-700">연결하면 달라지는 것</p>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                Gemini Live 같은 실시간 음성 엔진을 붙이면 자유로운 주제의 긴 대화·억양 피드백까지 가능합니다.
                대신 대화량에 따라 요금이 발생합니다. 학원 시범 단계에서는 내장 엔진으로 먼저 검증하고,
                원장님이 켤 때만 외부 엔진을 연결하는 구조를 권합니다.
              </p>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-[12px] text-slate-500">
              {externalEngineSlot().steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <p className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
              adapter 반환값: {externalEngineSlot().returnShape}
            </p>
            <p className="text-[11px] text-slate-400">
              키는 브라우저에 저장하지 않습니다. 서버 프록시가 준비되면 <b>externalEngineAdapter()</b> 한 곳만 바꾸면 됩니다.
            </p>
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
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-600">A</span>
            <span className="text-[10px] font-semibold text-indigo-500">Ava · AI 튜터</span>
            {message.praise && <span className="text-[10px] text-emerald-600">{message.praise}</span>}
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
      </div>
    );
  }

  if (!hasIssues) {
    return (
      <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-2.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" /> 문법 오류 없음
        </p>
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

      {issues.map((issue) => (
        <div key={`${issue.from}-${issue.to}`} className="rounded-lg bg-white px-2 py-1.5">
          <p className="text-[11px] leading-snug">
            <span className="text-rose-500 line-through decoration-rose-300">{issue.from}</span>
            <span className="mx-1 text-slate-400">→</span>
            <span className="font-semibold text-emerald-700">{issue.to}</span>
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-500">{issue.why}</p>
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
