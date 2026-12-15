import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { syntheticLipSyncLevel } from '@/lib/lipSync';

/**
 * HumanTutorAvatar — AI 튜터 "Ava" 의 사람 선생님 아바타 무대.
 *
 *  · 사진은 실제 원어민 선생님 느낌의 인물 사진(public/tutor-ava-human.jpg)을 쓴다.
 *    (도형 기반 3D 캐릭터 대신 기본 아바타. 3D 는 화면에서 토글로만 쓸 수 있다.)
 *  · 사진은 그대로 두고(가짜 입 스티커 없음) 눈꺼풀·빛 링·음성 파형으로 "정말 대화하는 느낌"을 만든다.
 *      - 말할 때: 카드 테두리 빛 링이 실제 음량(energyRef)에 맞춰 맥동하고, 하단 음성 파형(5개 막대)이 출렁이며, 고개가 말의 리듬으로 살짝 끄덕인다.
 *      - 대기할 때: 아주 미세한 숨쉬기(상하 1~2px)와 빛 번짐
 *      - 상태 배지: 듣는 중… / 생각 중… / 말하는 중… / 준비됨
 *  · 사진이 object-cover 로 잘려도 구도가 자연스럽도록 표시 영역을 계산해 배치한다.
 */

const IMG_W = 1024;
const IMG_H = 1536;
/** 사진에서 화면 중심에 두고 싶은 지점(입 부근) 비율 — 구도 잡기용 */
const FACE_FOCUS = { y: 0.43 };
/** 사진 안에서의 눈 위치 (비율) — 깜박임 오버레이용 */
const EYES = [{ x: 0.356, y: 0.306 }, { x: 0.698, y: 0.309 }];
/** 음성 파형 막대 — 가운데가 가장 크게 출렁이도록 */
const BAR_WEIGHTS = [0.56, 0.86, 1, 0.86, 0.56];

/** '#2563EB' → 'rgba(37,99,235,0.42)' — 프레임마다 빛 세기를 바꿔야 해서 필요하다 */
function withAlpha(hex, alpha) {
  const raw = String(hex || '#2563eb').replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n) || full.length !== 6) return `rgba(37,99,235,${alpha})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function nextBlinkDelay() {
  return 2200 + Math.random() * 3600;
}

/**
 * 사진 미리 받기 — 모듈이 로드되는 순간부터 내려받기 시작한다.
 * (원본 PNG 2MB → 같은 해상도 JPEG 155KB 로 줄여, 화면을 열면 바로 보인다)
 */
const AVATAR_SRC = `${import.meta.env.BASE_URL}tutor-ava-human.jpg`;
let avatarPreloaded = false;
function preloadAvatar() {
  if (avatarPreloaded || typeof window === 'undefined') return;
  avatarPreloaded = true;
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = AVATAR_SRC;
  } catch (e) {
    /* noop */
  }
}
preloadAvatar();

export default function HumanTutorAvatar({
  speaking = false,
  listening = false,
  thinking = false,
  energyRef: energyRefProp,
  primaryColor = '#2563EB',
  className,
  name = 'Ava',
  subtitle = '원어민 영어 선생님 · 언제나 여기 있어요',
  topRight = null,
  minimal = false,
}) {
  const stageRef = useRef(null);
  const faceRef = useRef(null);
  const glowRef = useRef(null);
  const haloRef = useRef(null); // 카드 테두리 빛 링 (음량에 맞춰 맥동)
  const rippleRef = useRef(null); // 한 박자 늦게 따라오는 안쪽 링
  const barRefs = useRef([]); // 하단 음성 파형 막대
  const lidRefs = useRef([null, null]);
  const localEnergyRef = useRef(0);
  const energyRef = energyRefProp || localEnergyRef;
  const speakingRef = useRef(speaking);
  const listeningRef = useRef(listening);
  const [box, setBox] = useState({ w: 0, h: 0, left: 0, top: 0 });
  const [photoReady, setPhotoReady] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    preloadAvatar();
  }, []);

  /* 이미 캐시에 있으면 onLoad 가 오지 않을 수 있으므로, 붙는 즉시 한 번 확인한다 */
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setPhotoReady(true);
  }, []);

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      if (!cw || !ch) return;
      const scale = Math.max(cw / IMG_W, ch / IMG_H);
      const w = IMG_W * scale;
      const h = IMG_H * scale;
      // 사진을 위에 붙이면 세로로 긴 화면에서 입이 이름표에 가린다.
      // 입이 무대 높이의 54% 지점에 오도록 사진을 위로 당긴다(위아래 한계 안에서).
      const idealTop = ch * 0.54 - FACE_FOCUS.y * h;
      const top = Math.max(ch - h, Math.min(0, idealTop));
      setBox({ w, h, left: (cw - w) / 2, top });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    else window.addEventListener('resize', measure);
    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', measure);
    };
  }, []);

  /* 입·눈·호흡 — 한 프레임 루프에서 모두 처리 (실제 음성 파형 → 입 벌림) */
  useEffect(() => {
    let raf = 0;
    let current = 0;
    let lid = 0;
    let lag = 0; // 빛 링이 한 박자 늦게 따라오는 값
    let blinkAt = performance.now() + nextBlinkDelay();
    let blinkStart = 0;
    let lastTs = performance.now();
    let quietMs = 0; // 실제 음성이 0으로만 들어오는 환경(무음 기기·미리듣기 차단) 감지용
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const t = now / 1000;
      const rawEnergy = Math.min(1, Math.max(0, energyRef.current || 0));
      if (rawEnergy > 0.05) quietMs = 0;
      else if (speakingRef.current) quietMs += dt * 1000;
      // 실제 파형이 계속 0 이면(무음 장치·오디오 잠금) 말소리 대체 파형으로 입을 계속 움직인다
      const useFallback = speakingRef.current && quietMs > 650;
      const target = speakingRef.current ? (useFallback ? syntheticLipSyncLevel(t) : rawEnergy) : 0;
      current += (target - current) * (target > current ? 0.5 : 0.22);
      const open = current;
      lag += (open - lag) * 0.09; // 테두리 빛이 살짝 늦게 번지며 따라온다
      if (glowRef.current) {
        glowRef.current.style.opacity = String(0.14 + open * 0.46);
        glowRef.current.style.transform = `translate(-50%, -50%) scale(${1 + open * 0.07})`;
      }
      /* 목소리 빛 링 — 카드 테두리가 음량에 맞춰 맥동한다(입 스티커 대신) */
      if (haloRef.current) {
        haloRef.current.style.opacity = String(0.1 + open * 0.7);
        haloRef.current.style.transform = `scale(${1 + open * 0.008})`;
        // QA 확인용: 지금 링이 실제 음성 파형인지(analyser) 대체 파형인지(fallback)
        haloRef.current.dataset.lip = useFallback ? 'fallback' : rawEnergy > 0.05 ? 'analyser' : 'silent';
        haloRef.current.dataset.energy = open.toFixed(2);
      }
      if (rippleRef.current) {
        rippleRef.current.style.opacity = String(0.04 + lag * 0.5);
      }
      /* 하단 파형 막대 — 실제 음량(open)에 막대별 무게·위상을 곱해 출렁인다 */
      barRefs.current.forEach((el, i) => {
        if (!el) return;
        const weight = BAR_WEIGHTS[i] ?? 0.6;
        const wobble = 0.62 + 0.38 * Math.sin(t * 8.6 + i * 1.9);
        el.style.height = `${(3 + open * weight * (10 + 9 * wobble)).toFixed(2)}px`;
        el.style.opacity = String(open > 0.03 ? 0.55 + Math.min(0.45, open) : 0.3);
      });

      /* 눈 깜박임 */
      if (blinkStart === 0 && now >= blinkAt) blinkStart = now;
      if (blinkStart > 0) {
        const p = (now - blinkStart) / 150;
        if (p >= 1) { blinkStart = 0; lid = 0; blinkAt = now + nextBlinkDelay(); }
        else lid = p < 0.5 ? p * 2 : (1 - p) * 2;
      }
      lidRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = String(lid * 0.85);
        el.style.transform = `translate(-50%, -50%) scaleY(${0.15 + lid * 0.85})`;
      });

      /* 고개 — 호흡 + 들을 때 끄덕임 + 말할 때 말의 리듬 */
      if (faceRef.current) {
        const breath = Math.sin(t * 1.15) * 1.6;
        const nod = listeningRef.current ? Math.sin(t * 3.4) * 1.1 : 0;
        const talkNod = open * (Math.sin(t * 2.4) * 1.5 + Math.sin(t * 7.2) * 0.6);
        const bounce = -open * 2.2;
        faceRef.current.style.transform =
          `translateY(${breath + nod + talkNod + bounce}px) scale(${1 + Math.sin(t * 1.15) * 0.002 + open * 0.004})`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [energyRef]);

  const state = thinking ? 'thinking' : speaking ? 'speaking' : listening ? 'listening' : 'ready';
  const statusLabel = {
    thinking: '생각 중…',
    speaking: '말하는 중…',
    listening: '듣는 중…',
    ready: '준비됨',
  }[state];

  return (
    <div
      className={cn('relative overflow-hidden rounded-3xl bg-slate-900', className)}
      style={{ background: 'radial-gradient(120% 90% at 50% 10%, #2a3c63 0%, #17233c 55%, #0c1322 100%)' }}
      data-testid="tutor-avatar-human"
      data-avatar-state={state}
    >
      {/* 무대 조명 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(52% 44% at 50% 30%, ${primaryColor}44 0%, transparent 72%)` }}
      />

      <div ref={stageRef} className="absolute inset-0 overflow-hidden">
        {box.w > 0 && (
          <div
            className={cn('ava-photo absolute', state !== 'ready' && 'ava-photo--active')}
            style={{ width: box.w, height: box.h, left: box.left, top: box.top }}
          >
            <div ref={faceRef} className="h-full w-full will-change-transform" style={{ transformOrigin: '50% 60%' }}>
            <img
              ref={imgRef}
              src={AVATAR_SRC}
              alt="AI 영어 튜터 Ava — 사람 선생님 아바타"
              className="h-full w-full select-none object-cover transition-opacity duration-200"
              style={{ opacity: photoReady ? 1 : 0 }}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onLoad={() => setPhotoReady(true)}
              draggable="false"
            />

            {/* 사진이 붙기 전 잠깐 보이는 부드러운 자리(번쩍임 방지) */}
            {!photoReady && (
              <div
                aria-hidden="true"
                className="absolute inset-0 animate-pulse"
                style={{ background: `linear-gradient(160deg, ${primaryColor}22 0%, #1b2743 55%, #0d1527 100%)` }}
              />
            )}

            {/* 말할 때 얼굴 뒤 따뜻한 빛 */}
            <div
              ref={glowRef}
              className="pointer-events-none absolute rounded-full"
              style={{
                left: '50%',
                top: '34%',
                width: '62%',
                aspectRatio: '1 / 1',
                transform: 'translate(-50%, -50%)',
                opacity: 0.16,
                background: `radial-gradient(circle, ${primaryColor}66 0%, ${primaryColor}22 45%, transparent 70%)`,
                mixBlendMode: 'screen',
              }}
            />

            {/* 눈꺼풀 — 깜박임 */}
            {EYES.map((eye, i) => (
              <span
                key={i}
                ref={(el) => { lidRefs.current[i] = el; }}
                className="pointer-events-none absolute"
                aria-hidden="true"
                style={{
                  left: `${eye.x * 100}%`,
                  top: `${eye.y * 100}%`,
                  width: '4.4%',
                  height: '2.2%',
                  borderRadius: '999px',
                  background: 'linear-gradient(to bottom, rgba(38,26,22,0.85) 0%, rgba(60,42,34,0.35) 100%)',
                  filter: 'blur(0.7px)',
                  transform: 'translate(-50%, -50%) scaleY(0.15)',
                  opacity: 0,
                  willChange: 'transform, opacity',
                }}
              />
            ))}

            </div>

            {/* 아래쪽 비네트 — 이름표가 사진 위에서 읽히도록 */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/10 via-transparent to-transparent" />
          </div>
        )}
      </div>

      {/* 목소리 빛 링 — 말할 때 실제 음량에 맞춰 카드 테두리가 맥동한다(가짜 입 대신) */}
      <div
        ref={haloRef}
        className="pointer-events-none absolute inset-0 rounded-3xl"
        style={{
          boxShadow: `inset 0 0 0 2px ${withAlpha(primaryColor, 0.6)}, inset 0 0 30px ${withAlpha(primaryColor, 0.45)}`,
          opacity: 0.1,
          willChange: 'opacity, transform',
        }}
        data-testid="tutor-avatar-halo"
        aria-hidden="true"
      />
      <div
        ref={rippleRef}
        className="pointer-events-none absolute inset-[8px] rounded-[18px]"
        style={{
          boxShadow: `inset 0 0 0 1px ${withAlpha(primaryColor, 0.55)}, inset 0 0 18px ${withAlpha(primaryColor, 0.28)}`,
          opacity: 0.05,
          willChange: 'opacity',
        }}
        aria-hidden="true"
      />

      {/* 듣는 중 — 테두리 펄스 */}
      {listening && (
        <div
          className="ava-listen-ring pointer-events-none absolute inset-0 rounded-3xl"
          style={{ boxShadow: `inset 0 0 0 2px ${primaryColor}, inset 0 0 26px ${primaryColor}55` }}
        />
      )}

      {/* 좌상단 상태 배지 */}
      {!minimal && (
      <>
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md transition-colors',
            state === 'speaking' && 'bg-emerald-400/25 text-emerald-100',
            state === 'listening' && 'bg-sky-400/25 text-sky-100',
            state === 'thinking' && 'bg-amber-300/25 text-amber-100',
            state === 'ready' && 'bg-white/12 text-white/80'
          )}
          data-testid="tutor-avatar-status"
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              state === 'speaking' && 'animate-pulse bg-emerald-300',
              state === 'listening' && 'animate-pulse bg-sky-300',
              state === 'thinking' && 'animate-ping bg-amber-300',
              state === 'ready' && 'bg-emerald-300/80'
            )}
          />
          {statusLabel}
        </span>
        <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium text-white/60 backdrop-blur-md">
          LIVE AI
        </span>
      </div>

      {topRight && <div className="absolute right-3 top-3">{topRight}</div>}

      {/* 이름표 */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-4 pb-3 pt-10">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-white">
            {name}
            <span className="rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-200">원어민 선생님</span>
          </p>
          <p className="truncate text-[10px] text-white/65">{subtitle}</p>
        </div>
        {speaking ? (
          <span className="flex h-6 items-end gap-[3px]" data-testid="tutor-avatar-wave" aria-hidden="true">
            {BAR_WEIGHTS.map((_, i) => (
              <span
                key={i}
                ref={(el) => { barRefs.current[i] = el; }}
                className="w-[3px] rounded-full"
                style={{
                  height: `${3 + (BAR_WEIGHTS[i] || 0.6) * 12}px`,
                  background: 'linear-gradient(to top, rgba(37,99,235,0.55), #a7f3d0)',
                  willChange: 'height, opacity',
                }}
              />
            ))}
          </span>
        ) : (
          <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-medium text-white/75">
            {state === 'listening' ? 'Listening' : state === 'thinking' ? 'Thinking' : 'Ready'}
          </span>
        )}
      </div>
      </>
      )}
    </div>
  );
}
