import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, DoorOpen, KeyRound, Radio, Timer, Users, User } from 'lucide-react';

/** 미리보기용 미니 미로 (1=벽, 0=길) — 7x7 */
const MINI = [
  [1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 1, 1, 1, 1],
];
const PLAYER = { x: 1, y: 1 };
const DOORS = [{ x: 3, y: 1 }, { x: 3, y: 3 }];
const EXIT = { x: 5, y: 5 };

/**
 * EscapeSpotlightSection — 미로 방탈출 영어 퀴즈 배너 (본사 홈 · 소개서 공용)
 * 원장님이 학부모·학생에게 "이런 게임이 있다"고 바로 보여 줄 수 있게 체험 링크를 함께 둔다.
 */
export default function EscapeSpotlightSection({ compact = false }) {
  const pad = compact ? 'py-9 sm:py-10' : 'py-12 sm:py-16';
  return (
    <section className={`mx-auto max-w-5xl px-4 sm:px-6 ${pad}`} data-testid="escape-spotlight">
      <div className="overflow-hidden rounded-3xl bg-[#070b18] text-white ring-1 ring-white/10">
        <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
          {/* 왼쪽: 카피 */}
          <div className="p-5 sm:p-7">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
              <DoorOpen className="h-3.5 w-3.5" /> MAZE ESCAPE
              <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black normal-case tracking-normal text-white/70">NEW</span>
            </p>
            <h2 className="mt-2 text-[22px] font-extrabold leading-snug tracking-tight sm:text-[28px]">
              미로 방탈출 —
              <br className="sm:hidden" /> 잠긴 문을 영어 문제로 열어라
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-white/60 sm:text-[13.5px]">
              위에서 내려다보는 미로에서 내 아바타가 걸어 다닙니다. 잠긴 문에 닿으면 플레이온 <b className="text-white/85">방탈출용 328문항</b>에서
              영어 문제가 열리고, 맞히면 열쇠를 얻어 문이 열립니다. 틀리면 1.5초 잠금.
              초등은 밝은 미로, <b className="text-white/85">고등·수능은 손전등 시야</b>로 난이도가 올라갑니다.
            </p>

            <div className="mt-4 grid gap-1.5 sm:grid-cols-3">
              {[
                { icon: User, title: '혼자 연습', desc: '로그인 없이 바로' },
                { icon: Users, title: '1:1 · 30명', desc: '방 코드 동시 출발' },
                { icon: Radio, title: '중계 화면', desc: '선생님 2분할 현황판' },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl bg-white/[0.05] px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[11.5px] font-bold"><Icon className="h-3.5 w-3.5 text-indigo-300" /> {title}</p>
                  <p className="mt-0.5 text-[10px] text-white/40">{desc}</p>
                </div>
              ))}
            </div>

            <Link
              to="/escape"
              data-testid="home-escape-cta"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-[13px] font-black text-slate-900 transition hover:brightness-105"
            >
              <Play /> 지금 미로 탈출 체험 <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-2 text-[10.5px] text-white/35">추가 서버비 0원 · 문을 열 때만 저장 · 3초 폴링</p>
          </div>

          {/* 오른쪽: 미니 미로 목업 */}
          <div className="relative border-t border-white/10 bg-gradient-to-br from-indigo-900/40 to-slate-900/10 p-4 sm:border-l sm:border-t-0">
            <div className="mx-auto w-full max-w-[260px] rounded-2xl bg-black/40 p-3 ring-1 ring-white/10">
              <div className="mb-2 flex items-center justify-between text-[10px] font-bold">
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/70"><KeyRound className="mr-1 inline h-2.5 w-2.5" />2/5문</span>
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-mono text-amber-200"><Timer className="mr-1 inline h-2.5 w-2.5" />1:12</span>
              </div>
              <div className="grid grid-cols-7 gap-[2px]">
                {MINI.map((row, y) => row.map((wall, x) => {
                  const isPlayer = PLAYER.x === x && PLAYER.y === y;
                  const isDoor = DOORS.some((d) => d.x === x && d.y === y);
                  const isExit = EXIT.x === x && EXIT.y === y;
                  return (
                    <span
                      key={`${x}-${y}`}
                      className={`flex aspect-square items-center justify-center rounded-[4px] text-[11px] ${
                        wall ? 'bg-transparent' : 'bg-indigo-300/15 ring-1 ring-inset ring-indigo-200/20'
                      } ${isExit ? 'bg-emerald-400/40 ring-1 ring-emerald-300/70' : ''}`}
                    >
                      {isPlayer ? <span className="h-2 w-2 rounded-full bg-indigo-300 shadow-[0_0_8px_2px_rgba(129,140,248,0.8)]" /> : null}
                      {isDoor ? '🔒' : null}
                      {isExit ? '🚪' : null}
                    </span>
                  );
                }))}
              </div>
              <div className="mt-2 rounded-lg bg-white/[0.06] px-2 py-1.5">
                <p className="text-[9.5px] font-bold text-white/40">잠긴 문 · 어휘</p>
                <p className="text-[11px] font-black text-white/85">persistent의 뜻은?</p>
                <p className="mt-0.5 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[10px] leading-snug text-indigo-300">
                  <span>① 끈질긴</span><span>② 무관심한</span><span>③ 짧은</span><span>④ 드문</span>
                </p>
              </div>
            </div>
            <div className="mt-2 rounded-xl bg-white/[0.04] px-2.5 py-2 text-[10px] leading-relaxed text-white/45">
              <p className="font-bold text-white/70">🏆 탈출 순위</p>
              <p>1위 지민 · <span className="font-mono text-emerald-300">1분 24초</span> · 5/5문</p>
              <p>2위 민수 · 4/5문 탈출 중</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Play() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72L19 12 8 5.14z" />
    </svg>
  );
}
