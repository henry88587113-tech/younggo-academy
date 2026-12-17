import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Swords, Volume2, VolumeX, QrCode } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  CLASS_BATTLE_POLL_MS, getClassBattleRoom, normalizeBattleCode, rankBattlePlayers, battleCurrentIndex,
} from '@/lib/classBattle.js';
import { qrSvg } from '@/lib/qrEncode.js';

/**
 * ClassBattleStage — Zoom 화면 공유용 16:9 실시간 중계화면 (#/battle/s/:code)
 *
 * · 방 문서 1건을 1.2초마다 읽어 순위표·학생별 진행도 바·지금 푸는 문제를 그린다(읽기 1건/1.2초).
 * · 학생이 문제를 풀면 그 자리에서 점수·순위가 움직인다.
 * · 방장이 [게임 끝내기]를 누르면(또는 전원 완주) 1~3등 우승 화면 + 팡파레 + 색종이가 뜬다.
 * · 학원 격리: 이 브라우저가 다른 학원 원장 화면을 쓰고 있으면 이 방을 열지 않는다.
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

function burstConfetti(accent) {
  try {
    const colors = [accent || '#4F46E5', '#F59E0B', '#10B981', '#EF4444', '#FFFFFF'];
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors });
    setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0 }, colors }), 250);
    setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1 }, colors }), 400);
  } catch (e) {
    /* 색종이 실패는 무시 */
  }
}

const MEDALS = ['🥇', '🥈', '🥉'];

export default function ClassBattleStage() {
  const { code: rawCode } = useParams();
  const code = normalizeBattleCode(rawCode);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [blocked, setBlocked] = useState(false);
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

  useEffect(() => {
    if (!isFinished || celebratedRef.current) return;
    celebratedRef.current = true;
    burstConfetti(accent);
    if (soundOn) playFanfare();
  }, [isFinished, accent, soundOn]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 p-8 text-center text-white">
        <Swords className="h-9 w-9 text-slate-500" />
        <h1 className="text-2xl font-bold">다른 학원의 대결방입니다</h1>
        <p className="max-w-md text-sm text-slate-400">
          이 중계화면은 <b className="text-slate-200">{room?.academy_name || '다른 학원'}</b>의 방({code})입니다.
          우리 학원 방은 원장 화면의 [수업 대결방]에서 열어 주세요.
        </p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 p-8 text-center text-white">
        <Swords className="h-9 w-9 text-slate-500" />
        <h1 className="text-2xl font-bold">방을 찾을 수 없습니다</h1>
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-0 sm:p-4">
      <div
        className="relative flex aspect-video w-full max-w-[1600px] flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white"
        style={{ boxShadow: '0 0 0 1px rgba(148,163,184,.16), 0 30px 80px rgba(0,0,0,.6)' }}
        data-testid="battle-stage"
      >
        {/* 위쪽 띠 */}
        <header className="flex items-center justify-between gap-3 px-[2.2%] pt-[1.6%]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-[2.6vw] max-h-11 min-h-7 w-[2.6vw] max-w-11 min-w-7 items-center justify-center rounded-xl text-[1.2vw] font-black text-white" style={{ backgroundColor: accent }}>
              {(room.academy_name || 'P').slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[1.35vw] font-black leading-tight" style={{ color: accent }}>{room.academy_name}</p>
              <p className="truncate text-[0.95vw] font-semibold text-slate-400">{room.track === 'korean' ? '한국어 수업 대결' : '영어 수업 대결'} · 방 {room.code}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[0.95vw] font-bold">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${playing ? 'bg-rose-500/20 text-rose-300' : isFinished ? 'bg-slate-700/50 text-slate-300' : 'bg-amber-500/20 text-amber-300'}`}>
              <span className={`h-2 w-2 rounded-full ${playing ? 'animate-pulse bg-rose-400' : isFinished ? 'bg-slate-400' : 'bg-amber-400'}`} />
              {playing ? 'LIVE' : isFinished ? '종료' : '대기'}
            </span>
            <span className="text-slate-300">👥 {ranked.length}명</span>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="rounded-full bg-white/10 p-1.5 hover:bg-white/20"
              aria-label={soundOn ? '소리 끄기' : '소리 켜기'}
              title={soundOn ? '소리 끄기' : '소리 켜기'}
            >
              {soundOn ? <Volume2 className="h-[1.2vw] w-[1.2vw]" /> : <VolumeX className="h-[1.2vw] w-[1.2vw]" />}
            </button>
          </div>
        </header>

        <div className="flex items-baseline justify-between px-[2.2%] pt-[0.8%]">
          <h1 className="truncate text-[1.7vw] font-black text-white">{room.unit_title}</h1>
          <p className="text-[0.95vw] font-bold text-slate-400">
            {isFinished ? '전원 완주' : `문제 ${Math.min(currentIndex + 1, total)} / ${total}`}
          </p>
        </div>

        {/* 본문 — 왼쪽: 지금 문제 / 오른쪽: 실시간 순위 */}
        <main className="grid flex-1 grid-cols-[1.45fr_1fr] gap-[1.6%] overflow-hidden px-[2.2%] py-[1.2%]">
          <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-[1.6%]">
            {ranked.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-[0.8vw] text-center">
                <p className="text-[1.5vw] font-black text-slate-200">학생을 기다리는 중…</p>
                <div className="h-[15vh] w-[15vh] rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: qrSvg(joinUrl, { size: 220 }) }} />
                <p className="max-w-[90%] break-all text-[0.9vw] text-slate-400">{joinUrl}</p>
                <p className="inline-flex items-center gap-1 text-[0.85vw] text-slate-500"><QrCode className="h-[1vw] w-[1vw]" /> 휴대폰으로 스캔하면 바로 입장</p>
              </div>
            ) : isFinished ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-[0.7vw]" data-testid="battle-stage-winner">
                <p className="text-[1.6vw] font-black" style={{ color: accent }}>🏆 우승 발표</p>
                <div className="flex w-full items-end justify-center gap-[1.4vw] px-[3%]">
                  {[1, 0, 2].map((slot) => {
                    const p = ranked[slot];
                    if (!p) return <div key={`empty-${slot}`} className="w-[22%]" />;
                    const heights = slot === 0 ? 'h-[9vw]' : slot === 1 ? 'h-[6.5vw]' : 'h-[5vw]';
                    const bg = slot === 0 ? accent : slot === 1 ? '#94A3B8' : '#B45309';
                    return (
                      <div key={p.pid} className="flex w-[22%] flex-col items-center">
                        <span className="text-[2.2vw]">{MEDALS[slot]}</span>
                        <p className="mt-0.5 w-full truncate text-center text-[1.15vw] font-black">{p.name}</p>
                        <p className="text-[0.95vw] font-bold text-slate-300">{p.score}점</p>
                        <div className={`mt-[0.4vw] w-full rounded-t-lg ${heights}`} style={{ backgroundColor: bg, opacity: 0.85 }} />
                      </div>
                    );
                  })}
                </div>
                <p className="text-[0.95vw] text-slate-400">참가 {ranked.length}명 · 문제 {total}개</p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <p className="text-[0.9vw] font-bold uppercase tracking-widest text-slate-400">지금 푸는 문제 {currentIndex + 1}</p>
                <p className="mt-[0.6vw] text-[2.1vw] font-black leading-snug text-white" data-testid="battle-stage-question">
                  {question ? question.q : playing ? '준비 중…' : '곧 시작합니다'}
                </p>
                {question && (
                  <div className="mt-[0.9vw] grid grid-cols-2 content-start gap-[0.7vw]">
                    {question.options.map((opt, i) => (
                      <div key={`${question.id}-${i}`} className="flex items-center gap-[0.6vw] rounded-xl border border-white/10 bg-slate-950/50 px-[0.9vw] py-[1.1vw]">
                        <span className="flex h-[1.7vw] w-[1.7vw] items-center justify-center rounded-full text-[0.9vw] font-black" style={{ backgroundColor: `${accent}33`, color: accent }}>
                          {i + 1}
                        </span>
                        <span className="truncate text-[1.15vw] font-bold text-slate-100">{opt}</span>
                      </div>
                    ))}
                  </div>
                )}
                {!playing && !isFinished && (
                  <p className="mt-auto text-[1vw] font-bold text-amber-300">선생님이 [대결 시작]을 누르면 문제가 흐릅니다.</p>
                )}
              </div>
            )}
          </section>

          <aside className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-[1.4%]">
            <div className="flex items-center justify-between">
              <p className="text-[0.95vw] font-black uppercase tracking-widest text-slate-300">실시간 순위</p>
              <p className="text-[0.8vw] text-slate-500">동점이면 먼저 끝낸 학생이 위</p>
            </div>
            <ul className="mt-1 flex-1 space-y-[0.35vw] overflow-hidden">
              {ranked.length === 0 && <li className="pt-[1vw] text-center text-[0.9vw] text-slate-500">학생이 들어오면 여기에 순위가 뜹니다</li>}
              {ranked.slice(0, 8).map((p) => {
                const pct = total ? Math.round((Math.min(Number(p.index) || 0, total) / total) * 100) : 0;
                return (
                  <li key={p.pid} className="rounded-lg bg-slate-950/40 px-[0.7vw] py-[0.45vw]" data-testid={`battle-stage-player-${p.rank}`}>
                    <div className="flex items-center gap-2">
                      <span className="w-[1.6vw] text-center text-[1vw] font-black" style={{ color: p.rank <= 3 ? accent : '#94A3B8' }}>
                        {MEDALS[p.rank - 1] || p.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[1vw] font-bold text-white">{p.name}</span>
                      <span className="text-[1vw] font-black" style={{ color: accent }}>{p.score}</span>
                      <span className="w-[3.2vw] text-right text-[0.75vw] text-slate-500">{p.finished_ms ? '완주' : `${pct}%`}</span>
                    </div>
                    <div className="mt-[0.3vw] h-[0.35vw] w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: p.finished_ms ? '#10B981' : accent }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-[0.4vw] text-[0.75vw] text-slate-500">진행도는 문제를 푼 비율입니다. 점수는 정답 1개당 {room.score_per_answer || 100}점.</p>
          </aside>
        </main>

        <footer className="flex items-center justify-between px-[2.2%] pb-[1.2%] text-[0.8vw] text-slate-500">
          <span>PLAYON · {room.academy_name} 수업 중계</span>
          <span>학생 링크 {joinUrl}</span>
        </footer>
      </div>
    </div>
  );
}
