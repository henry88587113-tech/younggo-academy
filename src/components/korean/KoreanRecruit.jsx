import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, Gamepad2, IdCard, Languages,
  MonitorPlay, NotebookPen, Smartphone, Sparkles, Stamp, Timer, Users, Volume2, AlertTriangle, BadgeCheck,
} from 'lucide-react';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import KoreanLevelTest from './KoreanLevelTest.jsx';
import { KOREAN_LEVELS, koreanWebzineStats } from '@/data/koreanWebzine.js';
import { KOREAN_LEVEL_TEST } from '@/data/koreanLevelTest.js';
import { KOREAN_ISSUER } from '@/lib/koreanCredentials.js';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';

/**
 * KoreanRecruit — 코리언클릭 국제교육원 '새로운 수업 방식' 원페이지 모집공고
 *
 * 성헌님 확정(2026-12-17)
 *  · 참여자는 앱(PWA) 설치 의무
 *  · 주 1회 40분 Zoom 라이브 게임 수업 — 목요일 1교시 초급 / 2교시 중급
 *  · 주 3회 예습·복습(웹진 교재 + 게임 + 오답노트) 필수, 미완료는 이력에 남는다
 *  · [3분 레벨테스트 & 반 배정 시작하기]로 바로 이어진다 (원스톱)
 *
 * #/a/koreanclick/recruit 에서 단독 페이지로, #/a/koreanclick 홈에서는 같은 내용을 섹션으로 보여 준다.
 */
export default function KoreanRecruit({
  academyCode = 'koreanclick',
  academyName = '코리언클릭 국제교육원',
  accent = '#B4232A',
  soft = '#FFF5F2',
  logoUrl = '',
  phone = '',
  embedded = false,
  startWithTest = false,
}) {
  const { t, lang } = useKLang();
  const [testing, setTesting] = useState(!!startWithTest);
  const stats = koreanWebzineStats();

  function startTest() {
    setTesting(true);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        document.getElementById('korean-level-test-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  if (testing) {
    return (
      <div id="korean-level-test-anchor" className={embedded ? '' : 'min-h-screen bg-slate-50 py-6'}>
        <div className="mx-auto mb-3 flex w-full max-w-3xl items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => setTesting(false)}
            className="text-xs font-semibold text-slate-500 underline-offset-2 hover:underline"
            data-testid="korean-lt-close"
          >
            {t('← 모집공고로 돌아가기')}
          </button>
          <span className="text-[11px] font-semibold text-slate-400">{academyName}</span>
        </div>
        <KoreanLevelTest
          academyCode={academyCode}
          academyName={academyName}
          accent={accent}
          embedded
          onDone={() => { if (typeof window !== 'undefined') window.location.hash = `#/a/${academyCode}/korean`; }}
        />
      </div>
    );
  }

  return (
    <div className={embedded ? '' : 'min-h-screen bg-white'} data-testid="korean-recruit">
      {/* ① 히어로 — 모집공고 */}
      <section id="recruit" className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #2A1215 58%, #111827 100%)` }}>
        <div className="pointer-events-none absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 18% 20%, #fff 0, transparent 42%), radial-gradient(circle at 82% 72%, #FFD7A8 0, transparent 46%)' }} aria-hidden />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.16em]">
                <Sparkles className="h-3.5 w-3.5" /> {t('2026 겨울학기 · 신규 모집')}
              </span>
              <h1 className="mt-4 text-[30px] font-bold leading-[1.18] sm:text-[44px]">
                코리언클릭 국제교육원<br />
                <span className="text-white/90">{t('새로운 수업 방식 안내')}</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                {t('읽고 → 게임하고 → 말합니다. 주 1회 40분 Zoom 라이브 게임 수업, 주 3회 예습·복습. 앱으로 예습하고 수업에서 게임으로 확인하면, 점수와 출석이 그대로 이력에 쌓입니다.')}
              </p>
              <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-white/55">
                {lang === 'en' ? '' : 'Read, play, speak. One 40-minute live Zoom game class a week + three prep sessions in the app.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={startTest}
                  data-testid="korean-recruit-cta"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold shadow-lg transition hover:-translate-y-0.5"
                  style={{ color: accent }}
                >
                  <Timer className="h-4 w-4" /> {t('3분 레벨테스트 & 반 배정 시작하기')} <ArrowRight className="h-4 w-4" />
                </button>
                <span data-testid="korean-recruit-install">
                  <AcademyAppInstall
                    academyName={academyName}
                    academyCode={academyCode}
                    logoUrl={logoUrl}
                    primaryColor={accent}
                    variant="ghost"
                    tone="onDark"
                  />
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-white/80">
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('📱 앱 설치 의무')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🕖 목요일 1교시 초급')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🕗 목요일 2교시 중급')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🔁 주 3회 예습·복습')}</span>
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
              <p className="text-[11px] font-bold tracking-[0.16em] text-white/70">ONE-STOP FLOW</p>
              <ol className="mt-3 space-y-3 text-sm text-white/85">
                {[
                  [t('앱 설치'), t('홈 화면에 추가하면 예습·알림이 폰으로 옵니다'), <Smartphone key="i1" className="h-4 w-4" />],
                  [t('3분 레벨테스트'), t('12문항으로 초급·중급을 자동 배정'), <Timer key="i2" className="h-4 w-4" />],
                  [t('웹진 예습 (주 3회)'), t('읽기 → 이해 확인 3문제 → ✅ 예습 완료'), <BookOpen key="i3" className="h-4 w-4" />],
                  [t('Zoom 게임 수업 (주 1회)'), t('40분 게임 점수가 이력·랭킹에 자동 합산'), <MonitorPlay key="i4" className="h-4 w-4" />],
                ].map(([title, desc, icon], i) => (
                  <li key={title} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold">{i + 1}</span>
                    <span className="min-w-0">
                      <b className="flex items-center gap-1.5">{icon}{title}</b>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-white/65">{desc}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-white/75">
                {t('레벨테스트는 3분이면 끝나고, 결과 화면에서 바로 배정된 반의 예습이 열립니다.')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ② 수업 안내 */}
      <section id="classes" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
              <CalendarDays className="h-3 w-3" /> {t('이번 학기 운영 반')}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('초급반 · 중급반 두 반만 운영합니다')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('레벨테스트 점수로 자동 배정 — 목요일 1교시(초급) / 2교시(중급), 40분 Zoom 라이브 게임 수업.')}</p>
          </div>
          <span className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-500">{t('웹진 교재 {n}단원 · 카드 {m}장', { n: stats.total, m: stats.perLevel.beginner.cards + stats.perLevel.intermediate.cards })}</span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {['beginner', 'intermediate'].map((key) => {
            const level = KOREAN_LEVELS[key];
            return (
              <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" data-testid={`korean-class-${key}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg" style={{ backgroundColor: level.soft, color: level.color }}>{level.emoji}</span>
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: level.soft, color: level.color }}>{t(level.slot)}</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{t(level.label)} <span className="text-xs font-semibold text-slate-400">{level.label_en}</span></h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t(level.desc)}</p>
                <ul className="mt-3 space-y-1.5 text-[13px] text-slate-600">
                  <li className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> {t('매주 {slot} · 40분', { slot: t(level.slot) })}</li>
                  <li className="flex items-center gap-1.5"><MonitorPlay className="h-3 w-3" /> {t('Zoom 라이브 · 게임 위주 수업')}</li>
                  <li className="flex items-center gap-1.5"><BookOpen className="h-3 w-3" /> {t('웹진 교재 {n}단원 예습', { n: stats.perLevel[key].units })}</li>
                  <li className="flex items-center gap-1.5"><Languages className="h-3 w-3" /> {t('정원 내 소수정예 · 한국어로 진행')}</li>
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* ③ 주 3회 루틴 */}
      <section id="routine" className="bg-slate-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <CheckCircle2 className="h-3 w-3" /> {t('주 3회 예습·복습 (필수)')}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('수업 전에 3번, 이렇게 준비합니다')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {t('스크롤만 내리고 넘기는 꼼수를 막기 위해, 단원 끝 이해 확인 3문제를 모두 맞혀야 ✅ 예습 완료가 찍힙니다. 하지 않은 학생은 원장·강사 화면에 ⚠️ 미완료 · 🔴 미달성으로 바로 나타납니다.')}
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [t('웹진 교재'), t('읽기 글 · 예문 · 발음 · 핵심 표현을 한 편의 기사처럼 읽습니다.'), <BookOpen key="r1" className="h-5 w-5" />],
              [t('게임'), t('배운 카드로 4지선다·듣기 게임. 점수는 이력과 학원 랭킹에 자동 합산.'), <Gamepad2 key="r2" className="h-5 w-5" />],
              [t('오답노트'), t('틀린 문제는 다시 모여 다음 예습과 수업에서 먼저 나옵니다.'), <NotebookPen key="r3" className="h-5 w-5" />],
            ].map(([title, desc, icon]) => (
              <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: soft, color: accent }}>{icon}</span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="text-xs leading-relaxed text-rose-700">
              {t('주 3회 · 주간 60분을 채우지 못하면 앱을 열 때 🔴 빨간불 경고가 뜨고, 원장 화면에서 미달성 학생만 모아 볼 수 있습니다. 원장은 미완료 학생 안내 문구를 한 번에 복사해 학부모·학생에게 보낼 수 있습니다.')}
            </p>
          </div>
        </div>
      </section>

      {/* ④ 앱 설치 의무 */}
      <section id="install" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
              <Smartphone className="h-3 w-3" /> {t('참여자 필수 · 앱(PWA) 설치')}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">{t('앱을 설치해야 수업에 참여할 수 있습니다')}</h2>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} /> {t('예습·복습 진도와 주간 달성(🔴 미달성)이 앱에서 바로 보입니다.')}</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} /> {t('수업 게임 점수가 이력·랭킹에 자동 합산됩니다.')}</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} /> {t('학생증·수료증 발급과 진위 확인(QR)도 앱 안에서 됩니다.')}</li>
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
              {t('아이폰은 Safari 공유 → ‘홈 화면에 추가’, 안드로이드는 Chrome 메뉴 → ‘앱 설치’. 설치 후 알림을 허용하면 수업 전 알림을 받습니다.')}
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <AcademyAppInstall
              academyName={academyName}
              academyCode={academyCode}
              logoUrl={logoUrl}
              primaryColor={accent}
              variant="button"
            />
            <Link to={`/a/${academyCode}/korean`} className="text-[11px] font-semibold text-slate-500 underline-offset-2 hover:underline">{t('이미 설치했다면 → 내 학습 화면')}</Link>
          </div>
        </div>
      </section>

      {/* ⑤ 학생증 · 수료증 */}
      <section id="credentials" className="bg-slate-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <BadgeCheck className="h-3 w-3" /> {t('수료 혜택')}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('예습을 채우면 공식 학생증이 발급됩니다')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {t('레벨테스트 · 예습 · 게임 점수가 기준을 넘으면 {issuer} 이름으로 직인·바코드·QR이 찍힌 디지털 학생증이 자동 발급됩니다. 1년 과정을 마치면 졸업식용 수료증도 자동 발급됩니다.', { issuer: KOREAN_ISSUER })}
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <IdCard className="h-6 w-6" style={{ color: accent }} />
              <h3 className="mt-2 text-base font-bold text-slate-900">{t('디지털 학생증')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{t('이름 · 국적 · 점수 · 발급번호 · 발급처 · 공식 직인 · 바코드 · QR 진위 확인. 인쇄·이미지 저장 가능.')}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <Stamp className="h-6 w-6" style={{ color: accent }} />
              <h3 className="mt-2 text-base font-bold text-slate-900">{t('1년 과정 수료증')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{t('수료일 · 발급번호 · 직인 포함. 졸업식에서 바로 인쇄해 수여할 수 있습니다.')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ⑥ FAQ + 상담 */}
      <section id="faq" className="mx-auto w-full max-w-4xl px-5 py-14 sm:px-8">
        <h2 className="text-2xl font-bold text-slate-900">{t('자주 묻는 질문')}</h2>
        <div className="mt-4 space-y-2">
          {[
            [t('정말 3분이면 끝나나요?'), t('네. {n}문항(읽기·어휘·문법·표현)을 3분 안에 풉니다. 시간이 끝나면 지금까지 고른 답으로 채점합니다.', { n: KOREAN_LEVEL_TEST.questions.length })],
            [t('한국어를 하나도 모르는데 초급반에서 따라갈 수 있나요?'), t('초급반은 한글 첫소리부터 시작합니다. 앱 웹진에서 소리를 듣고 예습하면 첫 수업에서 바로 이름을 읽습니다.')],
            [t('예습을 못 하면 어떻게 되나요?'), t('이력에 미완료로 남고, 주 3회·60분을 못 채우면 앱에 🔴 빨간불이 뜹니다. 원장·강사 화면에도 미달성으로 표시됩니다.')],
            [t('수업은 어디서 하나요?'), t('Zoom 라이브로 40분 진행합니다. 게임은 선생님이 Zoom에서 방을 열어 진행하고, 점수는 자동으로 이력에 합산됩니다.')],
            [t('학생증은 꼭 받아야 하나요?'), t('필수는 아니지만, 예습·게임 기준을 채우면 자동으로 발급됩니다. 기준 전이라도 미리보기로 확인할 수 있습니다.')],
          ].map(([q, a]) => (
            <details key={q} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <summary className="cursor-pointer text-sm font-bold text-slate-800">{q}</summary>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{a}</p>
            </details>
          ))}
        </div>

        <div className="mt-8 rounded-2xl p-5 text-center text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-white/70"><Users className="h-3.5 w-3.5" /> {t('상담 · 문의')}</p>
          <p className="mt-1 text-lg font-bold">{academyName}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={startTest} className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-bold" style={{ color: accent }} data-testid="korean-recruit-cta-bottom">
              <Timer className="h-4 w-4" /> {t('3분 레벨테스트 시작')}
            </button>
            {phone ? (
              <a href={`tel:${String(phone).replace(/[^0-9+]/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white">
                <Volume2 className="h-3.5 w-3.5" /> {t('전화 상담')}
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * KoreanRecruitBanner — 학원 홈(#/a/koreanclick) 히어로 바로 아래에 붙는 모집공고 요약 띠
 *
 * 원페이지 모집공고는 #/a/{code}/recruit 에 있고, 홈에서는 핵심 4가지만 보여 주고 링크한다.
 */
export function KoreanRecruitBanner({ academyCode = 'koreanclick', accent = '#B4232A' }) {
  const { t } = useKLang();
  return (
    <section id="recruit" className="border-b border-slate-200 bg-white" data-testid="korean-recruit-banner">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ backgroundColor: `${accent}14`, color: accent }}>
            <Sparkles className="h-3 w-3" /> {t('2026 겨울학기 신규 모집 · 새로운 수업 방식')}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-slate-700">
            <span>{t('📱 앱 설치 의무')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('🕖 목요일 1교시 초급')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('🕗 목요일 2교시 중급')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('🔁 주 3회 예습·복습 · 40분 Zoom 게임 수업')}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <KoreanLangPicker tone="light" compact />
          <Link
            to={`/a/${academyCode}/recruit`}
            data-testid="korean-recruit-banner-link"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            <Timer className="h-3.5 w-3.5" /> {t('모집공고 · 3분 레벨테스트')}
          </Link>
          <Link to={`/a/${academyCode}/korean`} className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-600">
            {t('내 학습 화면')}
          </Link>
        </div>
      </div>
    </section>
  );
}
