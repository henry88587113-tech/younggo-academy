import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Volume2, Check, Repeat, Gamepad2, Sparkles } from 'lucide-react';
import { KOREAN_STAGES, koreanCourseStats } from '@/data/koreanCourse.js';

/**
 * KoreanCourseSection — 학원 공개 홈페이지의 '왕초보 한국어 6단계' 안내
 *
 * AcademySiteConfig.korean_course === true 인 학원(코리언클릭 국제교육원)에서만 보인다.
 * 기존 영어 학원 홈페이지에는 이 섹션이 그려지지 않는다.
 */
export default function KoreanCourseSection({ th, academy, config }) {
  if (!config?.korean_course) return null;
  const t = th.t;
  const stats = koreanCourseStats();
  const accent = th.accentText.color;

  return (
    <section id="korean" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: th.accentSoft, color: accent }}>
            <Sparkles className="h-3 w-3" /> KOREAN STARTER · 전자동 수업
          </span>
          <h2 className="mt-3 text-2xl font-bold leading-tight sm:text-[34px]" style={{ ...th.headingFont, color: t.ink }}>
            왕초보 한국어 6단계
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-[15px]" style={{ color: t.muted }}>
            한글 자음·모음부터 숫자, 요일·시간, 색상, 기초 단어, 동사 시제까지 {stats.total}장의 교재 카드로 먼저 외우고
            — 이미 아는 카드는 <b style={{ color: t.ink }}>알아요(통과)</b>로 넘겨 모르는 것만 집중합니다.
            외운 단원은 바로 게임으로 확인하고, 통과한 카드·게임 점수는 학생 이력에 자동으로 남습니다.
          </p>
        </div>
        <Link
          to={`/a/${academy.academy_code}/korean`}
          data-testid="korean-section-start"
          className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-bold shadow-sm"
          style={{ ...th.accentBg, borderRadius: Math.min(t.radius + 6, 999) }}
        >
          지금 바로 시작하기 <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {KOREAN_STAGES.map((stage) => (
          <Link
            key={stage.id}
            to={`/a/${academy.academy_code}/korean`}
            className="group flex flex-col p-5 transition hover:-translate-y-0.5"
            style={{ ...th.cardStyle, borderRadius: Math.max(t.radius, 10) }}
          >            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center text-sm font-bold" style={{ backgroundColor: th.accentSoft, color: accent, borderRadius: 10 }}>
                {stage.emoji}
              </span>
              <span className="text-[10px] font-bold tracking-[0.16em]" style={{ color: t.muted }}>STEP {stage.no}</span>
            </div>
            <h3 className="mt-3 text-sm font-bold" style={{ color: t.ink }}>{stage.title}</h3>
            <p className="mt-1 text-xs" style={{ color: t.muted }}>{stage.subtitle} · 카드 {stage.items.length}장</p>
            <p className="mt-2 flex-1 text-[11px] leading-relaxed" style={{ color: t.muted }}>{stage.desc}</p>
            <div className="mt-3 flex flex-wrap gap-1 text-[10px] font-semibold" style={{ color: accent }}>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Volume2 className="h-3 w-3" /> 소리</span>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Check className="h-3 w-3" /> 알아요(통과)</span>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Repeat className="h-3 w-3" /> 더 외우기</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5" style={{ backgroundColor: t.panel, border: `1px solid ${t.border}` }}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center" style={{ backgroundColor: th.accentSoft, color: accent, borderRadius: 12 }}>
            <Gamepad2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold" style={{ color: t.ink }}>외운 카드로 바로 게임 · 이력 자동 저장</p>
            <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: t.muted }}>
              단계를 마치면 10문항 게임이 열리고, 점수·도전 횟수·통과한 카드가 학생 이력과 원장 통합관리 화면에 남습니다.
            </p>
          </div>
        </div>
        <Link to={`/a/${academy.academy_code}/korean`} className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold" style={{ ...th.accentBg, borderRadius: 999 }}>
          카드부터 시작 <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
