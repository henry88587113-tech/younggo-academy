import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Crown, Loader2, MonitorPlay, QrCode, Radio, Swords, Timer, Trophy, Users, Volume2, VolumeX,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  CLASS_BATTLE_MAX_PLAYERS, CLASS_BATTLE_POLL_MS, getClassBattleRoom, normalizeBattleCode, rankBattlePlayers, battleCurrentIndex,
} from '@/lib/classBattle.js';
import { qrSvg } from '@/lib/qrEncode.js';

/**
 * ClassBattleStage — Zoom 화면 공유용 16:9 실시간 중계화면 (#/battle/s/:code)
 *
 * 2026-12-17 성헌님 요청([#37400]) — 플레이온 모든 중계화면을 배틀링고 챔피언십 골드 16:9 로 통일.
 *  · 딥 네이비 무대 + 골드 챔피언십 프레임·배지 + 상단 라이브 티커 + 좌(문제·레이스 트랙)/우(리더보드).
 *  · 종료되면 1·2·3위 시상대 + Web Audio 팡파레 + 색종이.
 *
 * 동작은 예전 그대로다(바뀐 것은 화면뿐):
 *  · 방 문서 1건을 1.2초마다 읽어 순위표·학생별 진행도·지금 푸는 문제를 그린다(읽기 1건/1.2초).
 *  · 학생이 문제를 풀면 그 자리에서 점수·순위가 움직인다.
 *  · 방장이 [게임 끝내기]를 누르면(또는 전원 완주) 우승 화면이 뜬다.
 *  · 학원 격리: 이 브라우저가 다른 학원 원장 화면을 쓰고 있으면 이 방을 열지 않는다.
 */
const OWNER_CACHE_KEY = 'playon_battle_owner_v1';

function readOwnerCache() {
  try {
    const raw = localStorage.getItem(OWNER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

/** 팡파레 — 오디오 파일 없이 WebAudio 로 만든다(비용 0원) */
function playFanfare() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.45);
    });
    setTimeout(() => ctx.close?.(), 1800);
  } catch (e) {
    /* 소리가 막혀도 화면은 그대로 */
  }
}

function burstConfetti() {
  try {
    const colors = ['#F6DE94', '#FBBF24', '#E7C873', '#FFFFFF', '#93C5FD'];
    confetti({ particleCount: 130, spread: 84, origin: { y: 0.62 }, colors });
    setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0 }, colors }), 250);
    setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1 }, colors }), 400);
  } catch (e) {
    /* 색종이 실패는 무시 */
  }
}

const MEDALS = ['🥇', '🥈', '🥉'];

function formatClock(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** 상단 라이브 티커 문장 — 학원·단원·문제·선두 3명을 한 줄로 흘린다 */
function buildTickerText({ room, ranked, total, currentIndex, finished }) {
  if (!room) return '플레이온 수업 대결 중계를 준비하고 있습니다.';
  const parts = [];
  parts.push(`${room.academy_name || '학원'} · ${room.unit_title || '오늘 수업'}`);
  parts.push(`방 코드 ${room.code}`);
  if (finished) {
    parts.push('경기 종료 · 최종 순위 발표');
  } else if (room.status === 'playing') {
    parts.push(`문제 ${Math.min(currentIndex + 1, total || 0)} / ${total || 0} 진행 중`);
  } else {
    parts.push('학생 입장을 기다리는 중');
  }
  parts.push(`참가 ${ranked.length}명`);
  ranked.slice(0, 3).forEach((p, i) => {
    parts.push(`${i + 1}위 ${p.name} ${p.score}점`);
  });
  parts.push(`정답 1개당 ${room.score_per_answer || 100}점`);
  return parts.join('     •     ');
}

export default function ClassBattleStage() {
  const { code: rawCode } = useParams();
  const code = normalizeBattleCode(rawCode);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const owner = useRef(readOwnerCache());
  const celebratedRef = useRef(false);

  const refresh = useCallback(async () => {
    const fresh = await getClassBattleRoom(code).catch(() => null);
    setRoom(fresh);
    setLoading(false);
    return fresh;
  }, [code]);

  useEffect(() => {
    if (!code) {
      setLoading(false);
      return undefined;
    }
    refresh();
    const timer = setInterval(refresh, CLASS_BATTLE_POLL_MS);
    return () => clearInterval(timer);
  }, [code, refresh]);

  /* 학원 격리 — 이 브라우저가 다른 학원의 원장 화면을 쓰고 있으면 열지 않는다 */
  useEffect(() => {
    const mine = owner.current;
    if (room && mine?.academy_id && room.academy_id && String(mine.academy_id) !== String(room.academy_id)) {
      setBlocked(true);
    } else {
      setBlocked(false);
    }
  }, [room]);

  const ranked = useMemo(() => rankBattlePlayers(room?.players), [room]);
  const total = room?.questions?.length || room?.question_count || 0;
  const currentIndex = room ? battleCurrentIndex(room) : 0;
  const question = room?.questions?.[currentIndex] || null;
  const accent = room?.accent || '#4F46E5';
  const isFinished = room?.status === 'finished';
  const playing = room?.status === 'playing';

  /* 경과 시간 — 시작(없으면 방 개설)부터 지금까지, 끝난 방은 종료 시각에서 멈춘다 */
  useEffect(() => {
    if (!playing && !isFinished) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [playing, isFinished]);

  const startMs = Number(room?.started_ms || room?.created_ms || 0);
  const endMs = isFinished ? Number(room?.ended_ms || 0) || now : now;
  const elapsed = startMs ? Math.max(0, endMs - startMs) : 0;

  /* 중계화면은 줌 화면 공유용 — 우하단 AI 도우미·버그 신고 버튼은 이 화면에서만 숨긴다 */
  useEffect(() => {
    document.body.classList.add('po-broadcast-live');
    return () => {
      document.body.classList.remove('po-broadcast-live');
      // 우승 색종이가 다음 화면(방 코드 입구·다른 중계)까지 따라가지 않게 정리한다.
      try {
        confetti.reset();
      } catch (e) {
        /* noop */
      }
    };
  }, []);

  useEffect(() => {
    if (!isFinished || celebratedRef.current) return;
    celebratedRef.current = true;
    burstConfetti();
    if (soundOn) playFanfare();
  }, [isFinished, soundOn]);

  if (loading) {
    return (
      <div className="po-navy flex min-h-screen items-center justify-center text-amber-100">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="po-navy flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center text-white">
        <Swords className="h-9 w-9 text-amber-300/70" />
        <h1 className="text-2xl font-black">다른 학원의 대결방입니다</h1>
        <p className="max-w-md text-sm text-slate-400">
          이 중계화면은 <b className="text-amber-100">{room?.academy_name || '다른 학원'}</b>의 방({code})입니다.
          우리 학원 방은 원장 화면의 [수업 대결방]에서 열어 주세요.
        </p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="po-navy flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center text-white">
        <Swords className="h-9 w-9 text-amber-300/70" />
        <h1 className="text-2xl font-black">방을 찾을 수 없습니다</h1>
        <p className="text-sm text-slate-400">방이 닫혔거나 코드가 다릅니다. 원장 화면에서 새 대결방을 열어 주세요.</p>
      </div>
    );
  }

  const joinUrl = (() => {
    try {
      return `${window.location.origin}${window.location.pathname}#/battle/j/${room.code}`;
    } catch (e) {
      return '';
    }
  })();

  const tickerText = buildTickerText({ room, ranked, total, currentIndex, finished: isFinished });
  const tickerSeconds = Math.max(18, Math.min(60, Math.round(tickerText.length * 0.16)));
  const done = ranked.filter((p) => p.finished_ms).length;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#03060d] p-0 sm:p-4">
      <div
        className="po-navy relative flex aspect-video w-full max-w-[1600px] flex-col overflow-hidden text-slate-100 ring-1 ring-amber-200/25"
        style={{ boxShadow: '0 0 0 1px rgba(246,222,148,.12), 0 40px 90px rgba(0,0,0,.7)' }}
        data-testid="battle-stage"
      >
        {/* 무대 조명 */}
        <div className="pointer-events-none absolute -left-[8%] top-0 h-[62%] w-[46%] bg-[radial-gradient(circle_at_top_left,rgba(190,18,60,0.18),transparent_66%)]" />
        <div className="pointer-events-none absolute -right-[8%] top-0 h-[62%] w-[46%] bg-[radial-gradient(circle_at_top_right,rgba(29,78,216,0.2),transparent_66%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-[radial-gradient(ellipse_at_50%_120%,rgba(246,222,148,0.14),transparent_68%)]" />
        <div className="pointer-events-none absolute inset-0 po-grid opacity-[0.55]" />

        {/* ── 상단 챔피언십 골드 헤더 ─────────────────────────── */}
        <header className="po-gold relative mx-[1.5%] mt-[1.2%] flex shrink-0 items-center gap-[1vw] px-[1.2%] py-[0.7%]">
          <span className="pointer-events-none absolute inset-x-[6%] top-0 h-px bg-gradient-to-r from-transparent via-amber-100/70 to-transparent" />

          <span className="relative grid h-[clamp(30px,3.1vw,52px)] w-[clamp(30px,3.1vw,52px)] shrink-0 place-items-center rounded-full border border-amber-200/60 bg-[radial-gradient(circle_at_35%_28%,#fdf3c8,#c9a250_52%,#6d5218)] shadow-[0_0_30px_-8px_rgba(246,222,148,0.95)]">
            <span className="text-[clamp(12px,1.2vw,20px)] font-black text-[#0a0f1e]">
              {(room.academy_name || 'P').slice(0, 1)}
            </span>
          </span>

          <div className="min-w-0">
            <p className="truncate text-[clamp(9px,0.78vw,14px)] font-black uppercase leading-none tracking-[0.32em] po-gold-text">
              PLAYON CHAMPIONSHIP
            </p>
            <p className="mt-[0.35vw] truncate text-[clamp(13px,1.42vw,26px)] font-black leading-none text-white">
              {room.academy_name}
            </p>
          </div>

          <div className="mx-[0.4vw] flex min-w-0 flex-1 items-center gap-[0.7vw] rounded-full border border-amber-200/25 bg-black/35 px-[0.9vw] py-[0.4vw] shadow-[inset_0_1px_0_rgba(255,241,196,0.12)]">
            <span
              className="grid h-[clamp(16px,1.5vw,26px)] w-[clamp(16px,1.5vw,26px)] shrink-0 place-items-center rounded-md text-[clamp(8px,0.8vw,13px)] font-black text-white"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            >
              {room.track === 'korean' ? '한' : 'EN'}
            </span>
            <span data-no-i18n className="min-w-0 truncate text-[clamp(10px,1.02vw,18px)] font-bold text-amber-50">
              {room.unit_title}
            </span>
            <span className="h-[1vw] w-px shrink-0 bg-amber-200/25" />
            <span className="shrink-0 font-mono text-[clamp(9px,0.86vw,15px)] font-bold tracking-[0.12em] text-amber-100/80" data-no-i18n>
              {room.code}
            </span>
            {room.level ? (
              <>
                <span className="h-[1vw] w-px shrink-0 bg-amber-200/25" />
                <span className="shrink-0 truncate text-[clamp(9px,0.82vw,14px)] font-semibold text-slate-400">{room.level}</span>
              </>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-[0.7vw]">
            {isFinished ? (
              <span className="inline-flex items-center gap-[0.35vw] rounded-full border border-amber-300/50 bg-amber-400/15 px-[0.8vw] py-[0.35vw] text-[clamp(9px,0.85vw,15px)] font-black tracking-[0.14em] text-amber-200">
                <Trophy className="h-[clamp(10px,0.95vw,16px)] w-[clamp(10px,0.95vw,16px)]" /> 종료
              </span>
            ) : playing ? (
              <span className="inline-flex items-center gap-[0.35vw] rounded-full bg-gradient-to-r from-rose-600 to-rose-500 px-[0.8vw] py-[0.35vw] text-[clamp(9px,0.85vw,15px)] font-black tracking-[0.14em] text-white shadow-[0_0_26px_-8px_rgba(244,63,94,0.95)]">
                <Radio className="h-[clamp(10px,0.95vw,16px)] w-[clamp(10px,0.95vw,16px)] animate-pulse" /> LIVE
              </span>
            ) : (
              <span className="inline-flex items-center gap-[0.35vw] rounded-full border border-amber-200/40 bg-amber-400/10 px-[0.8vw] py-[0.35vw] text-[clamp(9px,0.85vw,15px)] font-black tracking-[0.14em] text-amber-200">
                <Timer className="h-[clamp(10px,0.95vw,16px)] w-[clamp(10px,0.95vw,16px)]" /> 대기
              </span>
            )}
            <span className="inline-flex items-center gap-[0.3vw] rounded-full border border-amber-200/20 bg-black/40 px-[0.7vw] py-[0.35vw] font-mono text-[clamp(9px,0.85vw,15px)] tabular-nums text-amber-100/90">
              <Timer className="h-[clamp(10px,0.9vw,15px)] w-[clamp(10px,0.9vw,15px)] text-amber-200/70" /> {formatClock(elapsed)}
            </span>
            <span className="inline-flex items-center gap-[0.3vw] rounded-full border border-amber-200/20 bg-black/40 px-[0.7vw] py-[0.35vw] font-mono text-[clamp(9px,0.85vw,15px)] tabular-nums text-slate-200">
              <Users className="h-[clamp(10px,0.9vw,15px)] w-[clamp(10px,0.9vw,15px)] text-amber-200/70" /> {ranked.length}
            </span>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="rounded-full border border-amber-200/25 bg-black/40 p-[0.45vw] text-amber-100 hover:bg-amber-200/15"
              aria-label={soundOn ? '소리 끄기' : '소리 켜기'}
              title={soundOn ? '소리 끄기' : '소리 켜기'}
            >
              {soundOn
                ? <Volume2 className="h-[clamp(11px,1vw,17px)] w-[clamp(11px,1vw,17px)]" />
                : <VolumeX className="h-[clamp(11px,1vw,17px)] w-[clamp(11px,1vw,17px)]" />}
            </button>
          </div>
        </header>

        {/* ── 상단 라이브 티커 ─────────────────────────────── */}
        <div className="po-gold-soft relative mx-[1.5%] mt-[0.7%] flex shrink-0 items-center gap-[0.8vw] overflow-hidden px-[0.9%] py-[0.42%]">
          <span className="inline-flex shrink-0 items-center gap-[0.3vw] rounded-full bg-gradient-to-r from-rose-600 to-rose-500 px-[0.7vw] py-[0.18vw] text-[clamp(8px,0.72vw,13px)] font-black tracking-[0.16em] text-white">
            <Radio className="h-[clamp(9px,0.8vw,14px)] w-[clamp(9px,0.8vw,14px)]" /> LIVE 중계
          </span>
          <div className="po-ticker-mask relative min-w-0 flex-1 overflow-hidden">
            <div className="po-ticker-track" style={{ animationDuration: `${tickerSeconds}s` }}>
              <span data-no-i18n className="whitespace-nowrap pr-[4vw] text-[clamp(9px,0.92vw,16px)] font-semibold leading-none text-amber-50/90">
                {tickerText}
              </span>
              <span aria-hidden="true" data-no-i18n className="whitespace-nowrap pr-[4vw] text-[clamp(9px,0.92vw,16px)] font-semibold leading-none text-amber-50/90">
                {tickerText}
              </span>
            </div>
          </div>
          <span className="hidden shrink-0 text-[clamp(8px,0.7vw,12px)] font-bold tracking-[0.24em] text-amber-200/50 sm:block">
            {room.status === 'playing' ? 'ON AIR' : isFinished ? 'FINAL' : 'STANDBY'}
          </span>
        </div>

        {/* ── 본문 — 좌: 문제·레이스 트랙 / 우: 실시간 리더보드 ── */}
        <main className="grid min-h-0 flex-1 grid-cols-[1.62fr_1fr] gap-[1.1%] px-[1.5%] py-[0.9%]">
          <div className="flex min-h-0 flex-col gap-[0.8%]">
            <section className="po-gold relative flex min-h-0 flex-1 flex-col overflow-hidden p-[1.1%]">
              <div className="pointer-events-none absolute inset-0 po-stage-glow" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] po-arena-floor opacity-40" />

              {/* 문제 카드 머리 */}
              <div className="relative flex shrink-0 items-center justify-between gap-[0.8vw]">
                <div className="flex min-w-0 items-center gap-[0.6vw]">
                  <span className="shrink-0 rounded-md border border-amber-200/45 bg-amber-200/10 px-[0.55vw] py-[0.2vw] text-[clamp(9px,0.82vw,15px)] font-black tracking-[0.04em] text-amber-100">
                    {isFinished ? 'FINAL' : playing ? `문제 ${Math.min(currentIndex + 1, total || 1)}` : 'STANDBY'}
                  </span>
                  <span className="min-w-0 truncate text-[clamp(9px,0.82vw,15px)] font-semibold tracking-[0.08em] text-slate-300/80" data-no-i18n>
                    {room.track === 'korean' ? '한국어 수업 대결' : '영어 수업 대결'} · {room.unit_title}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-[0.4vw]">
                  <span className="rounded-md border border-white/10 bg-black/40 px-[0.5vw] py-[0.2vw] text-[clamp(8.5px,0.76vw,13px)] font-semibold text-slate-300">
                    완주 <b className="text-white">{done}</b> / {ranked.length}
                  </span>
                  <span className="rounded-md border border-amber-200/30 bg-amber-200/10 px-[0.5vw] py-[0.2vw] text-[clamp(8.5px,0.76vw,13px)] font-black tracking-[0.08em] text-amber-100/90">
                    {room.score_per_answer || 100} P
                  </span>
                </div>
              </div>

              {/* 문제 번호 진행 바 */}
              <div className="relative mt-[0.6vw] h-[0.32vw] min-h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300/80 to-amber-500 transition-all duration-500"
                  style={{
                    width: `${total
                      ? Math.round(((isFinished ? total : playing ? Math.min(currentIndex + 1, total) : 0) / total) * 100)
                      : 0}%`,
                  }}
                />
              </div>

              {/* 무대 내용 */}
              <div className="relative flex min-h-0 flex-1 flex-col justify-center pt-[0.8vw]">
                {isFinished ? (
                  <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[0.6vw]" data-testid="battle-stage-winner">
                    <p className="inline-flex items-center gap-[0.4vw] rounded-full border border-amber-300/50 bg-amber-400/12 px-[1vw] py-[0.3vw] text-[clamp(10px,0.95vw,17px)] font-black tracking-[0.18em] text-amber-200">
                      <Crown className="h-[clamp(11px,1vw,17px)] w-[clamp(11px,1vw,17px)]" /> CHAMPION · 우승 발표
                    </p>
                    <p className="max-w-[92%] truncate text-center text-[clamp(18px,2.6vw,46px)] font-black leading-none po-gold-text">
                      {ranked[0]?.name || '우승자'}
                    </p>
                    <p className="text-[clamp(11px,1.05vw,19px)] font-bold text-slate-300">
                      {ranked[0] ? `${ranked[0].score}점 · 정답 ${ranked[0].correct || 0}개` : '참가자 없음'}
                    </p>

                    <div className="mt-[0.4vw] flex w-full items-end justify-center gap-[1.4vw] px-[4%]">
                      {[1, 0, 2].map((slot) => {
                        const p = ranked[slot];
                        const heights = slot === 0
                          ? 'h-[clamp(64px,9.2vw,160px)]'
                          : slot === 1
                            ? 'h-[clamp(44px,6.6vw,115px)]'
                            : 'h-[clamp(34px,5.2vw,90px)]';
                        const face = slot === 0 ? 'po-podium-gold' : slot === 1 ? 'po-podium-silver' : 'po-podium-bronze';
                        const label = slot === 0 ? '1위 · GOLD' : slot === 1 ? '2위 · SILVER' : '3위 · BRONZE';
                        return (
                          <div key={`podium-${slot}`} className="flex w-[24%] flex-col items-center">
                            <span className="text-[clamp(14px,1.6vw,28px)] leading-none">{MEDALS[slot]}</span>
                            <p className="mt-[0.2vw] w-full truncate text-center text-[clamp(10px,1.05vw,19px)] font-black text-white" data-no-i18n>
                              {p?.name || '—'}
                            </p>
                            <p className="text-[clamp(9px,0.82vw,15px)] font-bold text-amber-100/80">
                              {p ? `${p.score}점` : ''}
                            </p>
                            <div className={`mt-[0.3vw] flex w-full items-center justify-center rounded-t-lg ${heights} ${face}`}>
                              <span className="text-[clamp(9px,0.92vw,17px)] font-black tracking-[0.14em] text-[#231803]">
                                {label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[clamp(8.5px,0.78vw,14px)] text-slate-400">
                      참가 {ranked.length}명 · 문제 {total}개 · 소요 {formatClock(elapsed)}
                    </p>
                  </div>
                ) : ranked.length === 0 ? (
                  <div className="flex min-h-0 flex-1 items-center justify-center gap-[2vw]">
                    <div className="flex shrink-0 flex-col items-center gap-[0.5vw]">
                      <div
                        className="overflow-hidden rounded-xl bg-white p-[0.3vw] shadow-[0_20px_50px_-24px_rgba(246,222,148,0.7)] [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                        style={{ width: 'clamp(96px,12.5vw,210px)', height: 'clamp(96px,12.5vw,210px)' }}
                        dangerouslySetInnerHTML={{ __html: qrSvg(joinUrl) }}
                      />
                      <p className="inline-flex items-center gap-[0.3vw] text-[clamp(8px,0.76vw,13px)] text-slate-400">
                        <QrCode className="h-[clamp(9px,0.8vw,14px)] w-[clamp(9px,0.8vw,14px)]" /> 휴대폰으로 스캔하면 바로 입장
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[clamp(14px,2vw,36px)] font-black leading-tight text-white">학생을 기다리는 중…</p>
                      <p className="mt-[0.4vw] text-[clamp(9px,0.92vw,17px)] font-semibold text-amber-100/70">
                        학생이 들어오면 이 무대에 순위가 뜹니다.
                      </p>
                      <p className="mt-[0.6vw] max-w-[26vw] break-all text-[clamp(8px,0.72vw,13px)] leading-snug text-slate-500">
                        {joinUrl}
                      </p>
                      <p className="mt-[0.5vw] inline-flex items-center gap-[0.3vw] rounded-full border border-amber-200/25 bg-black/40 px-[0.6vw] py-[0.2vw] text-[clamp(8px,0.74vw,13px)] font-bold text-amber-200">
                        <MonitorPlay className="h-[clamp(9px,0.8vw,14px)] w-[clamp(9px,0.8vw,14px)]" /> 선생님이 [대결 시작]을 누르면 문제가 흐릅니다
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col justify-center">
                    <p className="text-[clamp(8.5px,0.76vw,14px)] font-bold uppercase tracking-[0.28em] text-amber-200/60">
                      지금 푸는 문제 {currentIndex + 1} / {total || 1}
                    </p>
                    <p
                      className="mt-[0.4vw] line-clamp-2 text-[clamp(15px,1.92vw,34px)] font-black leading-snug text-white [text-shadow:0_0_26px_rgba(246,222,148,0.25)]"
                      data-testid="battle-stage-question"
                      data-no-i18n
                    >
                      {question ? question.q : playing ? '준비 중…' : '곧 시작합니다'}
                    </p>

                    {question ? (
                      <div className="mt-[0.7vw] grid max-h-[clamp(150px,15vw,290px)] min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-[0.55vw]">
                        {(question.options || []).map((opt, i) => (
                          <div
                            key={`${question.id || 'q'}-${i}`}
                            className="flex h-full min-h-[clamp(34px,3.6vw,66px)] items-center gap-[0.6vw] rounded-lg border border-amber-200/20 bg-[linear-gradient(105deg,rgba(16,25,48,0.96),rgba(7,12,26,0.94))] px-[0.7vw] shadow-[inset_0_1px_0_rgba(255,241,196,0.07)]"
                          >
                            <span className="grid h-[clamp(18px,1.7vw,30px)] w-[clamp(18px,1.7vw,30px)] shrink-0 place-items-center rounded-md border border-amber-200/40 bg-amber-200/10 text-[clamp(10px,0.92vw,16px)] font-black text-amber-100">
                              {i + 1}
                            </span>
                            <span className="line-clamp-1 text-[clamp(12px,1.32vw,24px)] font-semibold text-slate-100" data-no-i18n>
                              {opt}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-[1vw] text-[clamp(10px,1vw,18px)] font-semibold text-slate-400">
                        {playing ? '문제를 준비하고 있습니다.' : '선생님이 [대결 시작]을 누르면 문제가 흐릅니다.'}
                      </p>
                    )}

                    <p className="mt-auto pt-[0.6vw] text-[clamp(8px,0.72vw,13px)] text-slate-500">
                      진행 바는 문제를 푼 비율입니다. 점수는 정답 1개당 {room.score_per_answer || 100}점.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* 실시간 참여자 레이스 트랙 */}
            <section className="po-gold-soft shrink-0 px-[0.9%] py-[0.6%]" data-testid="battle-stage-race">
              <div className="flex items-center justify-between">
                <p className="text-[clamp(8.5px,0.72vw,13px)] font-black uppercase tracking-[0.28em] text-amber-200/70">
                  RACE TRACK · 실시간 레이스
                </p>
                <p className="text-[clamp(8px,0.68vw,12px)] text-slate-500">동점이면 먼저 끝낸 학생이 위</p>
              </div>
              <div className="mt-[0.35vw] space-y-[0.25vw]">
                {ranked.length === 0 ? (
                  <p className="py-[0.5vw] text-center text-[clamp(8.5px,0.76vw,14px)] text-slate-500">
                    학생이 들어오면 이 트랙에서 아바타가 달립니다
                  </p>
                ) : ranked.slice(0, 4).map((p) => {
                  const pct = total ? Math.min(100, Math.round(((Number(p.index) || 0) / total) * 100)) : 0;
                  return (
                    <div key={`race-${p.pid}`} className="flex items-center gap-[0.6vw]">
                      <span className="w-[2.6vw] shrink-0 text-center text-[clamp(8.5px,0.76vw,14px)] font-black text-amber-200/80">
                        {MEDALS[p.rank - 1] || `${p.rank}`}
                      </span>
                      <span className="w-[13%] shrink-0 truncate text-[clamp(9px,0.82vw,15px)] font-bold text-white" data-no-i18n>
                        {p.name}
                      </span>
                      <div className="relative h-[clamp(8px,0.72vw,13px)] min-w-0 flex-1 overflow-hidden rounded-full border border-white/10 bg-black/45">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500/70 to-amber-200 transition-all duration-500"
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                        <span
                          className="absolute top-1/2 h-[clamp(7px,0.62vw,11px)] w-[clamp(7px,0.62vw,11px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0a0f1e] bg-amber-100 shadow-[0_0_10px_rgba(246,222,148,0.9)]"
                          style={{ left: `${Math.min(99, Math.max(pct, 2))}%` }}
                        />
                      </div>
                      <span className="w-[2.4vw] shrink-0 text-right text-[clamp(8px,0.72vw,13px)] font-bold tabular-nums text-amber-100/80">
                        {p.finished_ms ? '완주' : `${pct}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 우측 — 실시간 리더보드 */}
          <aside className="po-gold relative flex min-h-0 flex-col overflow-hidden p-[1%]">
            <span className="pointer-events-none absolute inset-x-[8%] top-0 h-px bg-gradient-to-r from-transparent via-amber-100/60 to-transparent" />
            <div className="flex shrink-0 items-center justify-between">
              <p className="inline-flex items-center gap-[0.35vw] text-[clamp(9px,0.9vw,16px)] font-black uppercase tracking-[0.24em] text-amber-100">
                <Trophy className="h-[clamp(10px,0.9vw,16px)] w-[clamp(10px,0.9vw,16px)] text-amber-300" /> 리더보드
              </p>
              <span className="inline-flex items-center gap-[0.25vw] rounded-full border border-amber-200/25 bg-black/40 px-[0.5vw] py-[0.12vw] text-[clamp(7.5px,0.66vw,12px)] font-black tracking-[0.14em] text-amber-100/80">
                <span className={`h-[0.32vw] w-[0.32vw] min-h-[3px] min-w-[3px] rounded-full ${playing ? 'animate-pulse bg-rose-400' : 'bg-amber-300'}`} />
                {isFinished ? 'FINAL' : playing ? 'LIVE' : '대기'}
              </span>
            </div>

            <ul className="mt-[0.5vw] flex min-h-0 flex-1 flex-col gap-[0.35vw] overflow-hidden">
              {ranked.length === 0 && (
                <li className="flex flex-1 flex-col items-center justify-center gap-[0.4vw] text-center">
                  <Users className="h-[1.6vw] w-[1.6vw] text-slate-600" />
                  <p className="text-[clamp(8.5px,0.8vw,15px)] text-slate-500">학생이 들어오면 여기에 순위가 뜹니다</p>
                </li>
              )}
              {ranked.slice(0, 8).map((p) => {
                const pct = total ? Math.min(100, Math.round(((Number(p.index) || 0) / total) * 100)) : 0;
                const top3 = p.rank <= 3;
                const rowTone = p.rank === 1
                  ? 'border-amber-300/55 bg-[linear-gradient(100deg,rgba(246,222,148,0.2),rgba(10,16,32,0.9))]'
                  : p.rank === 2
                    ? 'border-slate-300/30 bg-[linear-gradient(100deg,rgba(203,213,225,0.12),rgba(10,16,32,0.9))]'
                    : p.rank === 3
                      ? 'border-orange-400/30 bg-[linear-gradient(100deg,rgba(217,119,6,0.14),rgba(10,16,32,0.9))]'
                      : 'border-white/10 bg-black/35';
                return (
                  <li
                    key={p.pid}
                    className={`flex min-h-0 max-h-[clamp(56px,5.8vw,104px)] flex-1 flex-col justify-center rounded-lg border px-[0.55vw] py-[0.35vw] ${rowTone}`}
                    data-testid={`battle-stage-player-${p.rank}`}
                  >
                    <div className="flex items-center gap-[0.45vw]">
                      <span className="w-[1.5vw] shrink-0 text-center text-[clamp(9px,0.9vw,16px)] font-black text-amber-200/90">
                        {MEDALS[p.rank - 1] || p.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[clamp(10px,1vw,18px)] font-bold text-white" data-no-i18n>
                        {p.name}
                      </span>
                      <span className={`text-[clamp(11px,1.05vw,19px)] font-black tabular-nums ${top3 ? 'text-amber-200' : 'text-slate-200'}`}>
                        {p.score}
                      </span>
                    </div>
                    <div className="mt-[0.22vw] flex items-center gap-[0.4vw]">
                      <div className="h-[0.3vw] min-h-[3px] min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(pct, 2)}%`,
                            background: p.finished_ms ? 'linear-gradient(90deg,#34d399,#a7f3d0)' : 'linear-gradient(90deg,#b45309,#f6de94)',
                          }}
                        />
                      </div>
                      <span className="w-[2.2vw] shrink-0 text-right text-[clamp(7.5px,0.66vw,12px)] font-semibold tabular-nums text-slate-400">
                        {p.finished_ms ? '완주' : `${pct}%`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="mt-[0.4vw] shrink-0 border-t border-amber-200/15 pt-[0.35vw] text-[clamp(7.5px,0.66vw,12px)] leading-snug text-slate-500">
              문제를 푼 비율이 진행도입니다 · 참가 {ranked.length}명 / 최대 {CLASS_BATTLE_MAX_PLAYERS}명
            </p>
          </aside>
        </main>

        <footer className="flex shrink-0 items-center justify-between gap-[1vw] px-[1.5%] pb-[0.9%] text-[clamp(7.5px,0.68vw,12px)] text-slate-500">
          <span className="inline-flex items-center gap-[0.35vw]">
            <span className="font-black tracking-[0.24em] po-gold-text">PLAYON</span>
            <span className="text-slate-600">|</span>
            <span className="truncate">CHAMPIONSHIP 16:9 · {room.academy_name} 수업 중계</span>
          </span>
          <span className="min-w-0 truncate font-mono text-slate-500">학생 링크 {joinUrl}</span>
        </footer>
      </div>
    </div>
  );
}
