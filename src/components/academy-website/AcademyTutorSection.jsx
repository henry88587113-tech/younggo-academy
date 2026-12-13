import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mic, Sparkles, Volume2 } from 'lucide-react';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';

/** accent 색 위에 올릴 글자색 (테마 파일과 같은 규칙, 순환 import 를 피하려고 이 파일에 둠) */
function inkOn(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return '#FFFFFF';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.66 ? '#0B0F14' : '#FFFFFF';
}

/**
 * AcademyTutorSection — 가맹점 공개 홈페이지(/#/a/:slug) 메인 상단,
 * 히어로 바로 아래에 붙는 '👩‍🏫 원어민 AI 선생님과 실시간 영어 프리토킹' 핵심 배너.
 *
 *  · 사진은 학생 화면과 같은 사람 선생님(public/tutor-ava-human.jpg — 155KB로 가볍게).
 *  · 버튼 한 번으로 #/intro/tutor 체험 화면(학원 이름 그대로)으로 이동한다.
 *  · 원장님이 #/academy/games 에서 AI 튜터를 끄면 이 배너는 통째로 숨는다(기본 ON).
 *    → useAiTutorSetting 이 학생 메뉴·공개 사이트와 같은 값을 공유한다.
 */
export default function AcademyTutorSection({ th, academy, config }) {
  const { t, accent, accentSoft, accentBorder, accentText, cardStyle, headingFont } = th;
  const aiTutorEnabled = useAiTutorSetting(academy?.id);
  if (!aiTutorEnabled) return null;

  const photo = `${import.meta.env.BASE_URL}tutor-ava-human.jpg`;
  const academyName = config?.site_title || academy?.academy_name || '우리 학원';
  const tutorUrl = `/intro/tutor?academy=${encodeURIComponent(academyName)}&code=${encodeURIComponent(academy?.academy_code || '')}`;
  const btnInk = inkOn(accent);

  const chips = [
    { icon: Mic, text: '마이크로 말하면 바로 대답' },
    { icon: Sparkles, text: '틀린 문장은 한국어로 교정' },
    { icon: Volume2, text: '로그인 없이 1분 체험' },
  ];

  return (
    <section
      id="ai-tutor"
      style={{
        backgroundColor: t.panel,
        borderTop: `1px solid ${t.border}`,
        borderBottom: `1px solid ${t.border}`,
      }}
    >
      <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
        <div
          className="relative overflow-hidden p-5 sm:p-7"
          style={{
            ...cardStyle,
            borderRadius: Math.max(t.radius + 8, 18),
            background: `linear-gradient(120deg, ${accentSoft} 0%, ${t.card} 58%, ${t.card} 100%)`,
          }}
        >
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl"
            style={{ background: accent, opacity: 0.16 }}
          />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
            {/* 사람 선생님 사진 */}
            <div className="relative shrink-0">
              <img
                src={photo}
                alt={`${academyName} 원어민 AI 선생님 Ava`}
                className="h-[92px] w-[92px] object-cover object-top sm:h-[112px] sm:w-[112px]"
                style={{
                  borderRadius: Math.max(t.radius, 14),
                  border: `1px solid ${accentBorder}`,
                  backgroundColor: t.card,
                }}
                loading="lazy"
              />
              <span
                className="absolute -bottom-1.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[9.5px] font-bold"
                style={{ backgroundColor: accent, color: btnInk, borderRadius: 999 }}
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                LIVE
              </span>
            </div>

            {/* 카피 */}
            <div className="min-w-0 flex-1">
              <p
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10.5px] font-bold tracking-[0.14em]"
                style={{
                  color: accentText.color,
                  backgroundColor: accentSoft,
                  border: `1px solid ${accentBorder}`,
                  borderRadius: 999,
                }}
              >
                <Sparkles className="h-3 w-3" />
                PLAYON AI TUTOR
              </p>
              <h2
                className="mt-2.5 text-[19px] font-extrabold leading-snug sm:text-[26px]"
                style={{ ...headingFont, color: t.ink }}
              >
                👩‍🏫 우리 학원 원어민 AI 선생님과
                <br className="hidden sm:block" /> 실시간 영어 프리토킹
              </h2>
              <p className="mt-2 text-[12.5px] leading-relaxed sm:text-sm" style={{ color: t.muted }}>
                {academyName} 학생들은 사람 선생님 아바타 <b style={{ color: t.ink }}>Ava</b>와 영어로 말하며
                문법·표현을 그 자리에서 교정받습니다. 학부모님도 버튼 한 번으로 먼저 체험해 보세요.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {chips.map(({ icon: Icon, text }) => (
                  <span
                    key={text}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold"
                    style={{
                      color: t.muted,
                      border: `1px solid ${t.border}`,
                      borderRadius: 999,
                      backgroundColor: t.card,
                    }}
                  >
                    <Icon className="h-3 w-3" style={{ color: accent }} />
                    {text}
                  </span>
                ))}
              </div>
            </div>

            {/* CTA */}
            <div className="shrink-0 sm:self-center">
              <Link
                to={tutorUrl}
                data-testid="academy-tutor-cta"
                className="inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold shadow-lg transition-transform hover:-translate-y-0.5 sm:w-auto"
                style={{
                  backgroundColor: accent,
                  color: btnInk,
                  borderRadius: Math.min(t.radius + 6, 999),
                  boxShadow: `0 18px 40px -26px ${accent}`,
                }}
              >
                <span className="text-base leading-none">📞</span>
                지금 말로 대화해 보기
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-2 text-center text-[10.5px]" style={{ color: t.muted }}>
                가입 없이 · 마이크만 있으면 바로
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
