import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Hexagon, ArrowRight, Mic, Sparkles } from 'lucide-react';

/**
 * NewLearningSection — 새 학습 기능 2종 홍보 배너 (본사 홈·소개서 공용)
 *  · 읽기 쉐도잉(가사 싱크형 따라 읽기)
 *  · 벌집 알파벳 1:1 대결(유치원·초등)
 * 학원 원장님이 "이런 기능이 있다"고 바로 보여 줄 수 있게 체험 링크를 함께 둔다.
 */
export default function NewLearningSection({ compact = false }) {
  return (
    <section className={compact ? 'mx-auto max-w-5xl px-4 py-8 sm:px-6' : 'mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16'}>
      <div className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-500">NEW LEARNING</p>
        <h2 className="mt-2 text-[22px] font-extrabold leading-snug tracking-tight text-slate-900 sm:text-[28px]">
          읽기와 알파벳, 게임처럼
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
          로그인 없이 바로 체험해 볼 수 있는 새 학습 기능 두 가지입니다.
        </p>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        {/* 읽기 쉐도잉 */}
        <Link
          to="/reading"
          data-testid="home-new-reading"
          className="group overflow-hidden rounded-3xl bg-[#08080f] p-5 text-white ring-1 ring-white/10 transition hover:ring-indigo-400/40"
        >
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-indigo-300">
              <BookOpen className="h-3.5 w-3.5" /> READING SHADOWING
            </p>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold">NEW</span>
          </div>
          <p className="mt-2 text-lg font-extrabold">읽기 쉐도잉 — 가사 싱크처럼 따라 읽기</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">
            지금 줄만 크게 밝게, 지난 줄은 흐리게. 발음 힌트 ON/OFF · 0.75x·1.0x · 마이크 채점.
          </p>

          {/* 미니 목업 */}
          <div className="mt-4 space-y-1.5 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/5">
            <p className="text-[13px] font-bold text-white/25 blur-[1px]">just let me go</p>
            <p className="text-[17px] font-extrabold leading-tight text-white">
              I&apos;m on my knees
              <span className="mt-0.5 block text-[11px] font-semibold text-indigo-200/90">아임 온 마이 니즈</span>
            </p>
            <p className="text-[13px] font-bold text-white/25 blur-[1.4px]">when I&apos;m beggin&apos;</p>
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-300 group-hover:text-indigo-200">
            체험해 보기 <ArrowRight className="h-3.5 w-3.5" />
          </p>
        </Link>

        {/* 벌집 알파벳 */}
        <Link
          to="/honeycomb"
          data-testid="home-new-honeycomb"
          className="group overflow-hidden rounded-3xl bg-[#0b1020] p-5 text-white ring-1 ring-white/10 transition hover:ring-sky-400/40"
        >
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-sky-300">
              <Hexagon className="h-3.5 w-3.5" /> HONEYCOMB BATTLE
            </p>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold">NEW</span>
          </div>
          <p className="mt-2 text-lg font-extrabold">유치원·초등 벌집 알파벳 1:1</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">
            A→B→C … Z까지 26칸 순서 톡톡 + 그림 보고 스펠링 찾는 단어 맞추기. 원어민 발음 · 학원 친구와 대결.
          </p>

          <div className="relative mt-4 h-[104px] rounded-2xl bg-gradient-to-b from-sky-500/10 to-indigo-900/20 ring-1 ring-white/5">
            <div className="absolute left-1/2 top-1/2 h-[92px] w-[92px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10">
              {[
                ['A', '50%', '6%', true], ['B', '78%', '28%', false], ['C', '78%', '68%', false],
                ['D', '50%', '88%', false], ['E', '22%', '68%', false], ['F', '22%', '28%', false],
              ].map(([ch, left, top, done]) => (
                <span
                  key={ch}
                  className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[11px] font-black"
                  style={{
                    left, top,
                    clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                    background: done ? 'linear-gradient(160deg,#f472b6,#a855f7)' : 'rgba(255,255,255,0.9)',
                    color: done ? '#fff' : '#1e293b',
                  }}
                >
                  {ch}
                </span>
              ))}
            </div>
            <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/40 px-1.5 py-0.5 text-[9px] font-mono text-sky-200">
              00:07
            </div>
            <div className="absolute bottom-2 left-2 flex items-center gap-1 text-[9px] font-bold text-white/50">
              <Mic className="h-2.5 w-2.5" /> A! B! C!
            </div>
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sky-300 group-hover:text-sky-200">
            체험해 보기 <ArrowRight className="h-3.5 w-3.5" />
          </p>
        </Link>
      </div>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
        <Sparkles className="h-3.5 w-3.5" /> 두 기능 모두 브라우저 음성만 사용해 학원 추가 비용이 들지 않습니다.
      </p>
    </section>
  );
}
