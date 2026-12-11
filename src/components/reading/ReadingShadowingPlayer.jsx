import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, RotateCcw, Mic, MicOff, Volume2,
  Eye, EyeOff, Gauge, Sparkles, Check, ChevronDown,
} from 'lucide-react';
import { READING_COURSES, getReadingCourse, READING_ACCENT, gradeShadowing, shadowFeedback } from '@/data/readingShadowing';
import { speakTutor, stopTutorSpeech, ttsSupported, recognitionSupported, createRecognizer } from '@/lib/tutorSpeech';

const SPEEDS = [0.75, 1];

/**
 * ReadingShadowingPlayer — 가사 싱크형 읽기 연습(리딩 쉐도잉)
 *
 * · 문장 리스트가 부드럽게 흐르고, 지금 읽는 줄만 가운데에서 크고 밝게 보인다.
 * · 지난 줄·다음 줄은 흐리게(opacity/blur) 처리해 시선이 현재 줄에 머문다.
 * · TTS 로 한 줄씩 자동 재생, 문장을 누르면 그 줄부터 재생.
 * · 한국어 읽기 힌트 + 짧은 뜻 ON/OFF (실전 연습 모드).
 * · 마이크로 따라 말하면 브라우저 음성 인식으로 단어 일치율을 계산해 피드백한다.
 *   (서버 호출 없음 — 통신비 0원)
 */
export default function ReadingShadowingPlayer({ variant = 'student', academyName = '', onClose }) {
  const [courseKey, setCourseKey] = useState('초등');
  const [pieceIndex, setPieceIndex] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hintOn, setHintOn] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [shadowMode, setShadowMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [graded, setGraded] = useState(null);
  const [done, setDone] = useState({});
  const [notice, setNotice] = useState('');
  const [offset, setOffset] = useState(0);
  const [showPicker, setShowPicker] = useState(false);

  const stageRef = useRef(null);
  const lineRefs = useRef([]);
  const speakRef = useRef(null);
  const timerRef = useRef(null);
  const recRef = useRef(null);
  const transcriptRef = useRef('');
  const gradedRef = useRef(null);
  const playingRef = useRef(false);
  const shadowRef = useRef(false);
  const lineIndexRef = useRef(0);
  const genRef = useRef(0);
  const linesRef = useRef([]);

  const course = getReadingCourse(courseKey);
  const piece = course.pieces[pieceIndex] || course.pieces[0];
  const lines = piece.lines;
  const lineKey = `${course.key}|${piece.id}|${lineIndex}`;
  const doneCount = lines.filter((_, i) => done[`${course.key}|${piece.id}|${i}`] !== undefined).length;
  const accent = READING_ACCENT[course.accent] || READING_ACCENT.violet;

  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { shadowRef.current = shadowMode; }, [shadowMode]);
  useEffect(() => { lineIndexRef.current = lineIndex; }, [lineIndex]);
  useEffect(() => { linesRef.current = lines; }, [lines]);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const stopAll = useCallback(() => {
    genRef.current += 1;
    clearTimer();
    try { speakRef.current?.cancel(); } catch (e) { /* noop */ }
    speakRef.current = null;
    try { recRef.current?.abort?.(); } catch (e) { /* noop */ }
    recRef.current = null;
    setListening(false);
    stopTutorSpeech();
  }, []);

  const finishListen = useCallback((text) => {
    const said = String(text || '').trim();
    setListening(false);
    try { recRef.current?.stop?.(); } catch (e) { /* noop */ }
    recRef.current = null;
    const line = linesRef.current[lineIndexRef.current];
    if (!line) return;
    if (!said) {
      setNotice('소리가 잘 안 들렸어요. 마이크를 다시 눌러 한 번 더 읽어 보세요.');
      return;
    }
    const result = gradeShadowing(line.en, said);
    setGraded(result);
    gradedRef.current = result;
    setDone((prev) => {
      const key = `${course.key}|${piece.id}|${lineIndexRef.current}`;
      const prevScore = prev[key];
      return { ...prev, [key]: prevScore === undefined ? result.score : Math.max(prevScore, result.score) };
    });
    if (result.score >= 70) setNotice('');
    // 따라 말하기 자동 모드 — 잠시 뒤 다음 줄로 넘어가 계속 이어 읽는다
    if (shadowRef.current) {
      timerRef.current = setTimeout(() => {
        if (lineIndexRef.current + 1 >= linesRef.current.length) { setPlaying(false); return; }
        setLineIndex(lineIndexRef.current + 1);
        setPlaying(true);
      }, 1200);
    }
  }, [course.key, piece.id]);

  const startListen = useCallback((auto = false) => {
    setNotice('');
    setTranscript('');
    transcriptRef.current = '';
    setGraded(null);
    gradedRef.current = null;
    if (!recognitionSupported()) {
      setNotice('이 브라우저는 음성 인식을 지원하지 않아요. Chrome·Edge에서 마이크를 쓸 수 있고, 지금은 문장을 직접 읽고 아래 ‘완료’로 표시해도 됩니다.');
      setPlaying(false);
      return;
    }
    clearTimer();
    try { speakRef.current?.cancel(); } catch (e) { /* noop */ }
    speakRef.current = null;
    try { recRef.current?.abort?.(); } catch (e) { /* noop */ }
    if (!auto) setPlaying(false);
    const rec = createRecognizer({
      onResult: (text, isFinal) => {
        transcriptRef.current = text;
        setTranscript(text);
        if (isFinal) finishListen(text);
      },
      onEnd: () => {
        setListening(false);
        const said = transcriptRef.current;
        if (said && !gradedRef.current) finishListen(said);
      },
      onError: (message) => {
        setListening(false);
        setNotice(message);
      },
    });
    if (!rec) {
      setNotice('이 브라우저에서는 마이크 인식을 시작할 수 없어요.');
      return;
    }
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch (e) {
      setListening(false);
      setNotice('마이크를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  }, [clearTimer, finishListen]);

  const speakLine = useCallback((index) => {
    const line = linesRef.current[index];
    if (!line) return;
    const gen = ++genRef.current; // 이전 발화의 onEnd 가 끼어들지 않게 세대 표시
    clearTimer();
    try { speakRef.current?.cancel(); } catch (e) { /* noop */ }
    const handle = speakTutor({
      text: line.en,
      lang: 'en-US',
      rate: speed,
      onEnd: () => {
        if (gen !== genRef.current) return;
        if (!playingRef.current) return;
        if (shadowRef.current && index + 1 <= linesRef.current.length - 1) {
          // 따라 말하기 모드: 다음 줄로 넘어가기 전에 마이크를 잠깐 연다
          timerRef.current = setTimeout(() => startListen(true), 250);
          return;
        }
        timerRef.current = setTimeout(() => {
          if (!playingRef.current) return;
          if (index + 1 >= linesRef.current.length) {
            setPlaying(false);
            return;
          }
          setLineIndex(index + 1); // 발화는 [playing, lineIndex] 효과가 한 번만 담당한다
        }, 420);
      },
    });
    speakRef.current = handle;
  }, [speed, startListen]);

  // 재생 시작/정지 · 문장 이동 · 속도 변경 → 한 곳에서만 발화 (중복 발화로 줄을 건너뛰지 않게)
  useEffect(() => {
    if (!playing) {
      genRef.current += 1;
      clearTimer();
      try { speakRef.current?.cancel(); } catch (e) { /* noop */ }
      speakRef.current = null;
      return;
    }
    speakLine(lineIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, lineIndex, speed]);

  // 문장이 바뀌면 이전 피드백 정리
  useEffect(() => {
    setGraded(null);
    gradedRef.current = null;
    setTranscript('');
  }, [lineIndex]);

  // 현재 줄을 가운데로 (첫 줄·마지막 줄도 가운데에 올 수 있게 위/아래 여백을 둔다)
  useEffect(() => {
    const stage = stageRef.current;
    const el = lineRefs.current[lineIndex];
    if (!stage || !el) return;
    const half = stage.clientHeight / 2;
    const target = el.offsetTop + el.offsetHeight / 2 - half;
    setOffset(-target);
  }, [lineIndex, lines, hintOn, courseKey, pieceIndex, pad]);

  const [pad, setPad] = useState(0);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => setPad(Math.round(stage.clientHeight / 2));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const jumpTo = (index) => {
    setLineIndex(index);
    setPlaying(true);
  };

  const restart = () => {
    clearTimer();
    setLineIndex(0);
    setGraded(null);
    setTranscript('');
    setPlaying(true);
  };

  const changePiece = (index) => {
    stopAll();
    setPlaying(false);
    setPieceIndex(index);
    setLineIndex(0);
    setGraded(null);
    setShowPicker(false);
  };

  const changeCourse = (key) => {
    stopAll();
    setPlaying(false);
    setCourseKey(key);
    setPieceIndex(0);
    setLineIndex(0);
    setGraded(null);
  };

  const markDone = () => {
    setDone((prev) => ({ ...prev, [lineKey]: prev[lineKey] ?? 100 }));
    if (lineIndex + 1 < lines.length) setLineIndex(lineIndex + 1);
  };

  const feedback = graded ? shadowFeedback(graded.score) : null;
  const allDone = doneCount === lines.length;

  const distanceClass = (i) => {
    const d = Math.abs(i - lineIndex);
    if (d === 0) return 'opacity-100 blur-0 scale-100';
    if (d === 1) return 'opacity-50 blur-[0.6px] scale-[0.97]';
    if (d === 2) return 'opacity-30 blur-[1.6px] scale-95';
    return 'opacity-[0.16] blur-[2.4px] scale-90';
  };

  return (
    <div className="w-full" data-testid="reading-player">
      {/* 코스 선택 */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {READING_COURSES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => changeCourse(c.key)}
              data-testid={`reading-course-${c.key}`}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                c.key === course.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-medium text-slate-400">{course.desc}</span>
      </div>

      {/* 지문 선택 */}
      <div className="relative mt-3">
        <button
          type="button"
          onClick={() => setShowPicker((v) => !v)}
          data-testid="reading-piece-picker"
          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm hover:border-slate-300"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white ${accent.chip}`}>{piece.type}</span>
              <span className="truncate text-sm font-bold text-slate-900">{piece.title}</span>
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-slate-400">{piece.scene} · {lines.length}문장</span>
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${showPicker ? 'rotate-180' : ''}`} />
        </button>
        {showPicker && (
          <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            {course.pieces.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => changePiece(i)}
                className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm hover:bg-slate-50 ${i === pieceIndex ? 'bg-indigo-50/60 font-bold text-indigo-700' : 'text-slate-700'}`}
              >
                <span className="truncate">{p.title}</span>
                <span className="shrink-0 text-[10px] text-slate-400">{p.type} · {p.lines.length}문장</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 가사 싱크 무대 */}
      <div
        className="relative mt-3 overflow-hidden rounded-3xl bg-[#08080f] shadow-[0_20px_60px_-25px_rgba(76,29,149,0.65)] ring-1 ring-white/5"
        data-testid="reading-stage"
      >
        <div className={`pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b ${accent.glow} to-transparent`} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-[#08080f] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-[#08080f] to-transparent" />

        <div
          ref={stageRef}
          className="relative h-[360px] overflow-hidden px-5 sm:h-[420px] sm:px-8"
          style={{ maskImage: 'linear-gradient(to bottom, transparent, black 8%, black 92%, transparent)' }}
        >
          <div
            className="relative transition-transform duration-700 ease-out"
            style={{ transform: `translateY(${offset}px)`, paddingTop: pad, paddingBottom: pad }}
          >
            {lines.map((line, i) => {
              const isActive = i === lineIndex;
              const scoreForLine = done[`${course.key}|${piece.id}|${i}`];
              return (
                <button
                  key={`${line.en}-${i}`}
                  ref={(el) => { lineRefs.current[i] = el; }}
                  type="button"
                  data-line-index={i}
                  data-active={isActive ? '1' : '0'}
                  onClick={() => jumpTo(i)}
                  className={`block w-full px-1 py-3 text-left transition-all duration-500 sm:py-4 ${distanceClass(i)}`}
                >
                  <span className="flex items-start gap-2">
                    <span className="mt-2 w-4 shrink-0 text-[10px] font-mono text-white/30">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block leading-snug tracking-tight ${
                          isActive
                            ? 'text-[22px] font-extrabold text-white sm:text-[30px]'
                            : 'text-[17px] font-semibold text-white sm:text-xl'
                        }`}
                      >
                        {line.en}
                      </span>
                      {isActive && hintOn && (
                        <span className="mt-1.5 block text-[13px] font-semibold text-indigo-200/90 sm:text-sm" data-testid="reading-hint">
                          {line.hint}
                          <span className="mt-0.5 block text-[11px] font-medium text-white/55">{line.ko}</span>
                        </span>
                      )}
                      {isActive && !hintOn && (
                        <span className="mt-1 block text-[11px] font-medium text-white/35">힌트 꺼짐 · 영어 원문만 보고 읽어 보세요</span>
                      )}
                    </span>
                    {scoreForLine !== undefined && (
                      <span className={`mt-0.5 flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        scoreForLine >= 70 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/60'
                      }`}>
                        <Check className="h-3 w-3" />{scoreForLine}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 진행 게이지 */}
        <div className="relative z-30 flex items-center gap-2 px-5 pb-1 sm:px-8">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full ${accent.chip} transition-all duration-500`}
              style={{ width: `${(doneCount / lines.length) * 100}%` }}
            />
          </div>
          <span className="text-[10px] font-semibold text-white/50">완료 {doneCount}/{lines.length}</span>
        </div>

        {/* 따라 말하기 결과 */}
        <div className="relative z-30 min-h-[46px] px-5 py-2 sm:px-8">
          {listening && (
            <p className="flex items-center gap-2 text-[12px] font-semibold text-rose-300" data-testid="reading-listening">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
              </span>
              듣고 있어요… 지금 문장을 소리 내어 읽어 보세요
              {transcript ? <span className="font-normal text-white/50">“{transcript}”</span> : null}
            </p>
          )}
          {!listening && graded && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-white/70" data-testid="reading-score">
              <span className="font-black text-white">{graded.score}점</span>
              <span className={`font-bold ${feedback.tone}`}>{feedback.label}</span>
              {graded.missing?.length ? <span className="text-white/40">놓친 단어: {graded.missing.join(', ')}</span> : null}
            </p>
          )}
          {!listening && !graded && !notice && (
            <p className="text-[11px] text-white/35">줄을 누르면 그 문장부터 재생돼요 · 마이크로 따라 읽으면 발음을 확인해 줘요</p>
          )}
          {notice && <p className="text-[11px] font-medium text-amber-300/90">{notice}</p>}
        </div>

        {/* 컨트롤 */}
        <div className="relative z-30 flex flex-wrap items-center justify-center gap-2 border-t border-white/5 bg-white/[0.02] px-4 py-3">
          <button type="button" onClick={restart} aria-label="처음부터" className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white">
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="이전 문장"
            onClick={() => setLineIndex((i) => Math.max(0, i - 1))}
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <SkipBack className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            data-testid="reading-play"
            aria-label={playing ? '일시정지' : '재생'}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-900/40 transition hover:scale-[1.03]"
          >
            {playing ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
          </button>
          <button
            type="button"
            aria-label="다음 문장"
            onClick={() => setLineIndex((i) => Math.min(lines.length - 1, i + 1))}
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <SkipForward className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={listening ? () => finishListen(transcriptRef.current) : () => startListen(false)}
            data-testid="reading-mic"
            aria-label={listening ? '녹음 끝내기' : '따라 말하기'}
            className={`ml-1 flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition ${
              listening
                ? 'bg-rose-500 text-white shadow-lg shadow-rose-900/30'
                : 'bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/15'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {listening ? '끝내기' : '따라 말하기'}
          </button>
        </div>
      </div>

      {/* 옵션 */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setHintOn((v) => !v)}
          data-testid="reading-hint-toggle"
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
            hintOn ? 'bg-indigo-50 text-indigo-700 ring-indigo-200' : 'bg-white text-slate-500 ring-slate-200'
          }`}
        >
          {hintOn ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          발음 힌트 {hintOn ? 'ON' : 'OFF'}
        </button>
        <div className="flex items-center gap-1 rounded-full bg-white p-0.5 ring-1 ring-inset ring-slate-200" data-testid="reading-speed">
          <Gauge className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                speed === s ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShadowMode((v) => !v)}
          data-testid="reading-shadow-mode"
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
            shadowMode ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-white text-slate-500 ring-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          따라 말하기 자동 {shadowMode ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={markDone}
          className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
        >
          <Check className="h-3.5 w-3.5" /> 이 문장 완료 표시
        </button>
        {allDone && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700" data-testid="reading-all-done">
            <Check className="h-3.5 w-3.5" /> 모든 문장 완료!
          </span>
        )}
      </div>

      {!ttsSupported() && (
        <p className="mt-2 flex items-center gap-1 text-[11px] text-amber-600">
          <Volume2 className="h-3.5 w-3.5" /> 이 브라우저는 음성 재생을 지원하지 않아 자동 재생이 제한됩니다. (Chrome·Edge 권장)
        </p>
      )}
      {variant === 'guest' && academyName ? (
        <p className="mt-2 text-[11px] text-slate-400">{academyName} 체험 · 로그인 없이 4개 코스 지문을 미리 연습해 볼 수 있어요.</p>
      ) : null}
      {onClose ? (
        <button type="button" onClick={onClose} className="mt-3 text-xs font-semibold text-slate-500 underline">
          닫기
        </button>
      ) : null}
    </div>
  );
}
