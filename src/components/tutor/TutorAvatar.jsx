import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * TutorAvatar — AI 아바타 튜터 "Ava" 의 3D 무대.
 *
 *  · Three.js(WebGL) 로 말할 때 입이 움직이고, 대기할 때 숨쉬기·눈깜빡임·고개 움직임이 동작한다.
 *  · WebGL 이 없거나 3D 청크 로드가 실패하면(사내망·구형 브라우저·CDN 차단) 같은 디자인의
 *    SVG 인터랙티브 아바타로 자동 폴백한다. → 어떤 환경에서도 빈 화면이 나오지 않는다.
 *  · 외부 CDN 을 쓰지 않는다. three 는 프로젝트 의존성(MIT)이고 동적 import 로만 불러온다.
 */
export default function TutorAvatar({
  speaking = false,
  energyRef: energyRefProp,
  primaryColor = '#2563EB',
  className,
  label = 'Ava',
}) {
  const hostRef = useRef(null);
  const internalEnergyRef = useRef(0);
  const energyRef = energyRefProp || internalEnergyRef;
  const speakingRef = useRef(speaking);
  const [mode, setMode] = useState('loading'); // loading | 3d | svg
  const [hint, setHint] = useState('');

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  /* ───────────── 3D 무대 ───────────── */
  useEffect(() => {
    let disposed = false;
    let cleanup = null;
    const host = hostRef.current;
    if (!host) return undefined;

    const webglSupported = (() => {
      try {
        const canvas = document.createElement('canvas');
        return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
      } catch (e) {
        return false;
      }
    })();

    if (!webglSupported) {
      setMode('svg');
      setHint('이 브라우저는 3D(WebGL)를 지원하지 않아 SVG 아바타로 표시합니다.');
      return undefined;
    }

    (async () => {
      try {
        const THREE = await import('three');
        if (disposed) return;
        cleanup = mountScene(THREE, host, { energyRef, speakingRef });
        setMode('3d');
      } catch (e) {
        if (disposed) return;
        setMode('svg');
        setHint('3D 아바타를 불러오지 못해 SVG 아바타로 자동 전환했습니다. 대화 기능은 그대로 동작합니다.');
      }
    })();

    return () => {
      disposed = true;
      if (cleanup) cleanup();
    };
  }, [energyRef]);

  return (
    <div
      className={cn('relative overflow-hidden rounded-3xl', className)}
      style={{
        background: 'radial-gradient(120% 90% at 50% 12%, #22315c 0%, #172038 55%, #0d1424 100%)',
      }}
      data-avatar-mode={mode}
    >
      {/* 배경 글로우 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(45% 38% at 50% 38%, ${primaryColor}55 0%, transparent 70%)`,
        }}
      />

      <div ref={hostRef} className="absolute inset-0" />

      {mode !== '3d' && <TutorAvatarSvg speaking={speaking} primaryColor={primaryColor} className="absolute inset-0" />}

      {/* 좌상단 상태 */}
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur',
            speaking ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-white/70'
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', speaking ? 'animate-pulse bg-emerald-400' : 'bg-white/40')} />
          {speaking ? '말하는 중' : mode === '3d' ? '3D 아바타' : 'SVG 아바타'}
        </span>
      </div>

      {/* 우상단 모드 표시 (정직하게) */}
      <div className="absolute right-3 top-3 rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-white/60 backdrop-blur">
        {mode === '3d' ? 'WebGL · Three.js' : mode === 'svg' ? 'SVG 폴백' : '아바타 준비 중'}
      </div>

      {/* 이름표 */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/55 to-transparent px-4 pb-3 pt-8">
        <div>
          <p className="text-sm font-bold text-white">{label}</p>
          <p className="text-[10px] text-white/60">AI 영어 튜터 · 언제나 여기 있어요</p>
        </div>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/70">
          {speaking ? 'Speaking' : 'Ready'}
        </span>
      </div>

      {hint && (
        <p className="pointer-events-none absolute left-3 right-3 top-10 rounded-lg bg-black/35 px-2 py-1 text-[10px] leading-snug text-white/60">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ───────────────────────────── Three.js 장면 ───────────────────────────── */

function mountScene(THREE, host, { energyRef, speakingRef }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    throw new Error('webgl_unavailable');
  }
  if (!renderer || !renderer.getContext()) throw new Error('webgl_unavailable');

  renderer.setPixelRatio(Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.setAttribute('data-testid', 'tutor-avatar-canvas');
  host.appendChild(canvas);

  /* 조명 */
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x2a3348, 0.9));
  const key = new THREE.DirectionalLight(0xfff6ec, 1.5);
  key.position.set(2.4, 3.6, 4.4);
  scene.add(key);
  const rim = new THREE.PointLight(0x8fd4ff, 22, 14, 2);
  rim.position.set(-3.4, 1.6, 2.6);
  scene.add(rim);
  const warm = new THREE.PointLight(0xffd9b0, 12, 14, 2);
  warm.position.set(2.8, 0.4, 2.4);
  scene.add(warm);

  /* 재질 */
  const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.04, ...opts });
  const skinMat = M(0xf7c6a3, { roughness: 0.66 });
  const skinDark = M(0xe9b191, { roughness: 0.68 });
  const hairMat = M(0x271f1c, { roughness: 0.45, metalness: 0.14 });
  const eyeWhiteMat = M(0xfdfdfd, { roughness: 0.16, metalness: 0.02 });
  const irisMat = M(0x2b3245, { roughness: 0.22 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lipMat = M(0xc2606b, { roughness: 0.42 });
  const mouthMat = M(0x7c2f3a, { roughness: 0.6 });
  const shirtMat = M(0x2a3a63, { roughness: 0.78 });
  const shirtLight = M(0x3a4d7d, { roughness: 0.74 });
  const mintMat = M(0x6ee7b7, { roughness: 0.32, emissive: 0x0e3b2b, emissiveIntensity: 0.6 });
  const goldMat = M(0xc9a24d, { roughness: 0.3, metalness: 0.6 });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xef8b8b, transparent: true, opacity: 0.28 });

  const root = new THREE.Group();
  root.position.y = 0;
  scene.add(root);

  /* ── 몸통 ── */
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.06, 1.7, 44), shirtMat);
  torso.position.y = -1.35;
  root.add(torso);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.95, 44, 30), shirtMat);
  shoulders.position.set(0, -0.5, 0);
  shoulders.scale.set(1.14, 0.54, 0.88);
  root.add(shoulders);

  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 14, 40, Math.PI), shirtLight);
  hood.position.set(0, -0.16, -0.18);
  hood.rotation.set(0.5, 0, 0);
  root.add(hood);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.055, 14, 40), M(0xf4f6fb, { roughness: 0.6 }));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, -0.08, 0.03);
  root.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 24), skinMat);
  neck.position.y = 0.16;
  root.add(neck);

  /* 후드 스트링 */
  [-0.14, 0.14].forEach((x) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.3, 8), M(0xe6ebf5, { roughness: 0.5 }));
    cord.position.set(x, -0.28, 0.62);
    cord.rotation.x = 0.14;
    root.add(cord);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), goldMat);
    tip.position.set(x, -0.43, 0.65);
    root.add(tip);
  });

  /* ── 머리 ── */
  const head = new THREE.Group();
  head.position.set(0, 1.05, 0);
  root.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 48), skinMat);
  skull.scale.set(0.97, 1.0, 0.95);
  head.add(skull);

  /* 볼·턱을 부드럽게 */
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.7, 32, 26), skinMat);
  jaw.position.set(0, -0.24, 0.12);
  jaw.scale.set(1.03, 0.74, 0.95);
  head.add(jaw);

  [-0.95, 0.95].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), skinMat);
    ear.position.set(x, -0.02, 0.0);
    ear.scale.set(0.36, 0.62, 0.44);
    head.add(ear);
  });

  /* ── 머리카락 ── */
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.03, 48, 36, 0, Math.PI * 2, 0, Math.PI * 0.42),
    hairMat
  );
  hairCap.position.set(0, 0.1, -0.02);
  hairCap.scale.set(0.99, 1.06, 0.99);
  head.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 32), hairMat);
  hairBack.position.set(0, 0.04, -0.34);
  hairBack.scale.set(0.96, 0.92, 0.7);
  head.add(hairBack);

  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 24), hairMat);
  fringe.position.set(0.16, 0.78, 0.44);
  fringe.scale.set(1.5, 0.5, 0.6);
  head.add(fringe);
  const fringe2 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 20), hairMat);
  fringe2.position.set(-0.52, 0.72, 0.36);
  fringe2.scale.set(0.9, 0.5, 0.6);
  head.add(fringe2);
  const fringe3 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 20), hairMat);
  fringe3.position.set(-0.12, 0.86, 0.42);
  fringe3.scale.set(1.0, 0.44, 0.56);
  head.add(fringe3);

  [-0.88, 0.88].forEach((x) => {
    const side = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 20), hairMat);
    side.position.set(x, 0.16, -0.08);
    side.scale.set(0.32, 0.9, 0.66);
    head.add(side);
  });

  /* 앞머리 — 일자로 잘린 헬멧 느낌을 없앤다 */
  [
    [-0.62, 0.48, 0.66, 0.92, 0.78, 0.55, 0.3],
    [-0.26, 0.56, 0.72, 0.86, 0.92, 0.5, 0.14],
    [0.1, 0.58, 0.71, 0.9, 0.86, 0.5, -0.06],
    [0.46, 0.52, 0.67, 0.86, 0.76, 0.5, -0.26],
  ].forEach(([x, y, z, sx, sy, sz, rz]) => {
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 20), hairMat);
    bang.position.set(x, y, z);
    bang.scale.set(sx, sy, sz);
    bang.rotation.z = rz;
    head.add(bang);
  });

  /* ── 눈 ── */
  const eyes = [];
  [-0.36, 0.36].forEach((x) => {
    const eye = new THREE.Group();
    eye.position.set(x, 0.03, 0.836);
    head.add(eye);
    eyes.push(eye);

    const white = new THREE.Mesh(new THREE.SphereGeometry(0.19, 26, 22), eyeWhiteMat);
    white.scale.set(1, 0.95, 0.6);
    eye.add(white);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.087, 20, 16), irisMat);
    iris.position.set(0, -0.004, 0.122);
    iris.scale.set(1, 1, 0.75);
    eye.add(iris);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), shineMat);
    shine.position.set(0.028, 0.04, 0.172);
    eye.add(shine);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.034, 0.055), hairMat);
    brow.position.set(0, 0.355, -0.02);
    brow.rotation.z = x < 0 ? 0.1 : -0.1;
    eye.add(brow);
  });

  /* ── 볼 · 코 ── */
  [-0.58, 0.58].forEach((x) => {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), cheekMat);
    cheek.position.set(x, -0.26, 0.76);
    cheek.rotation.y = x < 0 ? -0.42 : 0.42;
    head.add(cheek);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 14), skinDark);
  nose.position.set(0, -0.16, 0.95);
  nose.scale.set(0.95, 1.15, 1);
  head.add(nose);

  /* ── 입 (립싱크) ── */
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.43, 0.86);
  head.add(mouthGroup);

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.03, 10, 30, Math.PI), lipMat);
  smile.rotation.z = Math.PI;
  smile.position.z = 0.02;
  mouthGroup.add(smile);

  const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), mouthMat);
  openMouth.scale.set(1.4, 0.04, 0.5);
  openMouth.position.set(0, -0.01, 0.0);
  mouthGroup.add(openMouth);


  /* ── 안경 ── */
  [-0.36, 0.36].forEach((x) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.015, 12, 44), goldMat);
    ring.position.set(x, 0.03, 0.945);
    head.add(ring);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.016), goldMat);
  bridge.position.set(0, 0.05, 0.94);
  head.add(bridge);
  [-0.6, 0.6].forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.016), goldMat);
    arm.position.set(x, 0.04, 0.86);
    arm.rotation.y = x < 0 ? 0.6 : -0.6;
    head.add(arm);
  });

  /* ── 이어피스 (AI 튜터) ── */
  const earPiece = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 10, 24), mintMat);
  earPiece.position.set(-0.97, -0.02, 0.08);
  earPiece.rotation.y = Math.PI / 2;
  head.add(earPiece);

  const clock = new THREE.Clock();
  let frame = 0;
  let blinkAt = 1.4 + Math.random() * 2.2;
  let blinkStart = -1;
  let mouthOpen = 0;
  let pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };

  const onPointerMove = (event) => {
    const rect = host.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  };
  const onPointerLeave = () => { pointer = { x: 0, y: 0 }; };
  host.addEventListener('pointermove', onPointerMove);
  host.addEventListener('pointerleave', onPointerLeave);

  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0.98, 9.0);
    camera.lookAt(0, 0.5, 0);
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(host);
  else window.addEventListener('resize', resize);

  const animate = () => {
    frame = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const speaking = !!speakingRef.current;
    const energy = Math.max(0, Math.min(1, energyRef.current || 0));

    // 숨쉬기
    const breath = Math.sin(t * 1.55);
    root.position.y = breath * 0.011;
    shoulders.scale.y = 0.54 + breath * 0.006;
    shoulders.position.y = -0.5 + breath * 0.008;

    // 고개 — 마우스를 살짝 따라본다
    look.x += (pointer.x * 0.24 - look.x) * 0.06;
    look.y += (pointer.y * 0.12 - look.y) * 0.06;
    head.rotation.y = look.x + Math.sin(t * 0.7) * 0.03;
    head.rotation.z = Math.sin(t * 0.9) * 0.016 - look.x * 0.05;
    head.rotation.x = -look.y * 0.55 + (speaking ? Math.sin(t * 2.6) * 0.03 : Math.sin(t * 0.8) * 0.012);

    // 눈 깜빡임
    if (blinkStart < 0 && t > blinkAt) {
      blinkStart = t;
      blinkAt = t + 2.2 + Math.random() * 3.2;
    }
    let openness = 1;
    if (blinkStart >= 0) {
      const bp = t - blinkStart;
      if (bp < 0.16) openness = Math.max(0.08, Math.abs(Math.cos((bp / 0.16) * Math.PI)));
      else blinkStart = -1;
    }
    eyes.forEach((eye) => {
      eye.scale.y += (openness - eye.scale.y) * 0.55;
    });

    // 입 — 말할 때 벌어졌다 닫히며 에너지에 반응
    const target = speaking ? 0.12 + energy * 0.95 : 0.05;
    mouthOpen += (target - mouthOpen) * (speaking ? 0.5 : 0.16);
    openMouth.scale.y = 0.03 + mouthOpen * 1.0;
    openMouth.scale.x = 1.45 * (1 - mouthOpen * 0.12);
    openMouth.position.y = -0.01 - mouthOpen * 0.02;
    smile.visible = mouthOpen < 0.2;
    smile.scale.y = 1 - Math.min(0.4, mouthOpen);

    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frame);
    host.removeEventListener('pointermove', onPointerMove);
    host.removeEventListener('pointerleave', onPointerLeave);
    if (observer) observer.disconnect();
    else window.removeEventListener('resize', resize);
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    try {
      renderer.dispose();
    } catch (e) {
      /* noop */
    }
    if (canvas.parentNode === host) host.removeChild(canvas);
  };
}

/* ───────────────────────────── SVG 폴백 아바타 ───────────────────────────── */

function TutorAvatarSvg({ speaking, primaryColor, className }) {
  return (
    <svg
      viewBox="0 0 400 500"
      className={cn('tutor-svg h-full w-full', speaking && 'is-speaking', className)}
      data-testid="tutor-avatar-svg"
      role="img"
      aria-label="AI 영어 튜터 아바타"
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <radialGradient id="tg-bg" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#2b3d6b" />
          <stop offset="60%" stopColor="#17223c" />
          <stop offset="100%" stopColor="#0c1322" />
        </radialGradient>
        <radialGradient id="tg-glow" cx="50%" cy="42%" r="50%">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.5" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tg-shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#26365c" />
          <stop offset="100%" stopColor="#16203a" />
        </linearGradient>
        <linearGradient id="tg-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbd2b4" />
          <stop offset="100%" stopColor="#eeb391" />
        </linearGradient>
        <linearGradient id="tg-hair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a2a26" />
          <stop offset="100%" stopColor="#1d1513" />
        </linearGradient>
      </defs>

      <rect width="400" height="500" fill="url(#tg-bg)" />
      <ellipse cx="200" cy="210" rx="190" ry="180" fill="url(#tg-glow)" />

      <g className="tutor-head">
        {/* 몸 */}
        <path d="M104 500 C104 402 148 356 200 356 C252 356 296 402 296 500 Z" fill="url(#tg-shirt)" />
        <rect x="176" y="318" width="48" height="58" rx="20" fill="url(#tg-skin)" />
        <ellipse cx="200" cy="362" rx="34" ry="12" fill="#eef2ff" opacity="0.9" />
        <circle cx="252" cy="430" r="15" fill="#6ee7b7" />
        <circle cx="252" cy="430" r="18" fill="none" stroke="#c9a24d" strokeWidth="3" />

        {/* 머리 */}
        <ellipse cx="88" cy="212" rx="16" ry="24" fill="#eeb391" />
        <ellipse cx="312" cy="212" rx="16" ry="24" fill="#eeb391" />
        <ellipse cx="200" cy="210" rx="108" ry="116" fill="url(#tg-skin)" />

        {/* 머리카락 */}
        <path
          d="M92 196 C92 96 300 88 310 206 C310 170 296 140 268 128 C240 116 172 118 140 134 C112 148 96 172 92 196 Z"
          fill="url(#tg-hair)"
        />
        <path d="M118 132 C150 108 250 104 288 140 C266 126 232 120 200 122 C168 124 140 128 118 132 Z" fill="#4a3733" opacity="0.7" />
        <path d="M96 190 C86 226 90 268 100 292 C84 268 80 224 96 190 Z" fill="url(#tg-hair)" />

        {/* 눈썹 */}
        <path d="M142 178 Q164 168 186 176" stroke="#2a1f1c" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M214 176 Q236 168 258 178" stroke="#2a1f1c" strokeWidth="7" strokeLinecap="round" fill="none" />

        {/* 눈 */}
        <g className="tutor-eyes">
          <ellipse cx="164" cy="205" rx="22" ry="24" fill="#ffffff" />
          <ellipse cx="236" cy="205" rx="22" ry="24" fill="#ffffff" />
          <circle cx="166" cy="207" r="11" fill="#2c3448" />
          <circle cx="234" cy="207" r="11" fill="#2c3448" />
          <circle cx="170" cy="202" r="4" fill="#ffffff" />
          <circle cx="238" cy="202" r="4" fill="#ffffff" />
        </g>

        {/* 안경 */}
        <circle cx="164" cy="204" r="34" fill="none" stroke="#c9a24d" strokeWidth="4" />
        <circle cx="236" cy="204" r="34" fill="none" stroke="#c9a24d" strokeWidth="4" />
        <line x1="198" y1="202" x2="202" y2="202" stroke="#c9a24d" strokeWidth="4" />
        <line x1="130" y1="200" x2="112" y2="196" stroke="#c9a24d" strokeWidth="4" />
        <line x1="270" y1="200" x2="288" y2="196" stroke="#c9a24d" strokeWidth="4" />

        {/* 볼 */}
        <ellipse cx="130" cy="248" rx="20" ry="11" fill="#f08c8c" opacity="0.3" />
        <ellipse cx="270" cy="248" rx="20" ry="11" fill="#f08c8c" opacity="0.3" />

        {/* 코 */}
        <path d="M200 226 Q208 244 198 248" stroke="#d99a78" strokeWidth="5" strokeLinecap="round" fill="none" />

        {/* 입 — 말할 때 벌어짐 */}
        <ellipse className="tutor-mouth" cx="200" cy="272" rx="20" ry="8" fill="#b44f5b" />

        {/* 이어피스 */}
        <circle cx="96" cy="236" r="7" fill="#6ee7b7" />
        <path d="M96 236 Q86 262 120 268" stroke="#c9a24d" strokeWidth="4" fill="none" />
      </g>
    </svg>
  );
}
