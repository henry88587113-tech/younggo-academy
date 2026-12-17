import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, DoorOpen, Footprints, Loader2, Radio, UserRound, Timer } from 'lucide-react';
import EscapeMazeCanvas from '@/components/escape/EscapeMazeCanvas';
import { formatEscapeClock, formatEscapeKorean, sortEscapePlayers } from '@/lib/escapeMaze';

function useSquareSize(max = 380, min = 200) {
  const ref = useRef(null);
  const [size, setSize] = useState(max);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || max;
      setSize(Math.max(min, Math.min(max, Math.floor(w))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [max, min]);
  return [ref, size];
}

/**
 * EscapeStatusBoard — 방 전체 현황판 + 관전(중계) 화면
 *
 * · 오른쪽: 참가한 모든 학생(최대 30명)의 실시간 현황(탈출 완료 / 탈출 중 · 통과 문 수 · 탈출 시간)
 * · 왼쪽: 현황판에서 학생을 클릭하면 그 학생의 미로 진행 상황(아바타 위치·열린 문)을 생중계
 * · 데이터는 방 문서 1건을 폴링해서 그린다. (위치 스냅샷은 문 통과 시 + 3초 간격, 관전 대상만 1초)
 */
export default function EscapeStatusBoard({
  room, level, selfPid, watchPid, onWatch, dense = false, hideTitle = false,
}) {
  const [wrapRef, canvasSize] = useSquareSize(dense ? 300 : 460, 190);
  const players = useMemo(
    () => sortEscapePlayers((room?.players || []).filter((p) => !p.left)),
    [room]
  );
  const escaped = players.filter((p) => Number.isFinite(p.escaped_ms) && p.escaped_ms > 0);
  const watched = players.find((p) => p.pid === watchPid) || escaped[0] || players[0] || null;
  const total = room?.total || level?.doorTotal || 0;
  const openIds = Array.isArray(watched?.open) ? watched.open : [];

  return (
    <div data-testid="escape-status-board" className="po-gold relative p-3 text-white sm:p-4">
      {!hideTitle && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12px] font-black tracking-[0.14em] text-amber-100">
            <Radio className="h-3.5 w-3.5 text-amber-300" /> LIVE 중계 · {room?.course || level?.course} 미로
          </p>
          <p className="flex items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">탈출 {escaped.length}명</span>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-300">탈출 중 {Math.max(0, players.length - escaped.length)}명</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/60">참가 {players.length}명</span>
          </p>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* 왼쪽: 생중계 미로 */}
        <div className="order-2 lg:order-1">
          <div ref={wrapRef} className="po-gold-soft flex flex-col items-center p-2">
            {level && watched ? (
              <EscapeMazeCanvas
                level={level}
                pos={{ x: Number(watched.px) || 0, y: Number(watched.py) || 0 }}
                openedDoors={openIds}
                size={canvasSize}
                noFog
                frozen={false}
              />
            ) : (
              <div className="flex h-[190px] items-center justify-center text-[12px] text-white/50">
                {level ? '아직 관전할 학생이 없어요' : '미로를 준비하는 중…'}
              </div>
            )}
            {watched && (
              <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-bold text-white/80">
                <UserRound className="h-3.5 w-3.5 text-amber-300" />
                {watched.name} {watched.pid === selfPid ? <span className="text-white/40">(나)</span> : null}
                <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70">
                  {Number.isFinite(watched.escaped_ms) && watched.escaped_ms > 0
                    ? `${formatEscapeKorean(watched.escaped_ms)} 탈출`
                    : `${watched.doors || 0}/${total}문 통과`}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* 오른쪽: 전체 현황판 */}
        <div className="order-1 lg:order-2">
          <div className="max-h-[340px] overflow-y-auto rounded-xl border border-amber-200/15 bg-black/35 p-1.5">
            {players.length === 0 ? (
              <p className="px-2 py-6 text-center text-[12px] text-white/45">아직 입장한 학생이 없어요</p>
            ) : (
              <ul className="space-y-1">
                {players.map((p, i) => {
                  const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0;
                  const active = watched && p.pid === watched.pid;
                  return (
                    <li key={p.pid}>
                      <button
                        type="button"
                        onClick={() => onWatch && onWatch(p.pid)}
                        data-testid={`escape-board-player-${p.name}`}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                          active ? 'bg-amber-400/15 ring-1 ring-inset ring-amber-300/60' : 'hover:bg-amber-200/5'
                        }`}
                      >
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                          i === 0 ? 'po-podium-gold text-[#231803]' : i === 1 ? 'po-podium-silver text-slate-900' : i === 2 ? 'po-podium-bronze text-[#2b1607]' : 'bg-white/10 text-white/70'
                        }`}>
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 truncate text-[12px] font-bold">
                            {p.name}
                            {p.pid === room?.host_pid ? <Crown className="h-3 w-3 text-amber-300" /> : null}
                            {p.pid === selfPid ? <span className="text-[10px] font-semibold text-white/40">나</span> : null}
                          </span>
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-white/45">
                            {done ? (
                              <span className="flex items-center gap-1 text-emerald-300">
                                <DoorOpen className="h-3 w-3" /> 탈출 완료 · {formatEscapeKorean(p.escaped_ms)}
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-amber-200/80">
                                <Footprints className="h-3 w-3" /> 탈출 중 · {p.doors || 0}/{total}문
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[11px] font-black tabular-nums text-white/80">{p.doors || 0}/{total}</span>
                          <span className="block text-[9.5px] font-semibold text-white/35">{p.correct || 0}정답 · {p.score || 0}점</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="mt-1.5 flex items-center justify-center gap-1 text-center text-[10px] leading-snug text-white/35">
            <Timer className="h-3 w-3" /> 학생을 누르면 그 학생의 미로가 왼쪽에 생중계됩니다
          </p>
        </div>
      </div>
    </div>
  );
}

export function StatusBoardLoading() {
  return (
    <div className="po-gold flex h-40 items-center justify-center text-white/60">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 현황판 불러오는 중…
    </div>
  );
}

export { formatEscapeClock };
