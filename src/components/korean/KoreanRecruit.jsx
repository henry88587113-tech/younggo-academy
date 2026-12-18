import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, Gamepad2, IdCard,
  MonitorPlay, NotebookPen, Smartphone, Sparkles, Stamp, Timer, Users, Volume2, AlertTriangle, BadgeCheck,
  Bot, BrainCircuit, ClipboardList, CalendarCheck2,
} from 'lucide-react';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import KoreanLevelTest from './KoreanLevelTest.jsx';
import KoreanApplicationForm from './KoreanApplicationForm.jsx';
import { KOREAN_LEVELS, koreanWebzineStats } from '@/data/koreanWebzine.js';
import { KOREAN_LEVEL_TEST } from '@/data/koreanLevelTest.js';
import { KOREAN_ISSUER } from '@/lib/koreanCredentials.js';
import {
  KOREAN_RECRUIT, KOREAN_RECRUIT_CLASS_IDS, recruitCountdown, recruitStatus,
} from '@/data/koreanRecruit2027.js';
import { korean_recruitCounts } from '@/lib/koreanRecruit.js';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';

/**
 * KoreanRecruit — 코리언클릭 국제교육원 '2027년 1년 과정' 모집공고
 *
 * 성헌님 확정(2026-12-17)
 *  · 모집 기간 2026. 12. 17. ~ 2027. 1. 2. (마감 카운트다운 표시)
 *  · 매주 목요일 주 1회 1시간 — 1타임 초급반 20:00~21:00 · 2타임 중급반 21:00~22:00 (KST), 반별 정원 20명
 *  · 수업 방식이 어떻게 바뀌었는지(참여형 AI+게임 · 주 3회 웹진 예습 · AI 아바타 회화 · 목요일 게임 수업 · 학생증·수료증)를 자세히 설명
 *  · [3분 레벨테스트 & 2027 수강 신청하기] → 입학진단 → 배정 반이 선택된 수강 신청서 → 제출
 *    (이미 진단을 본 학생·바로 신청하는 학생은 '레벨테스트 없이 바로 신청')
 *
 * #/a/koreanclick/recruit 에서 단독 페이지로, #/a/koreanclick 홈에서는 같은 내용을 요약 배너로 보여 준다.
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
  startWithApply = false,
}) {
  const { t, lang } = useKLang();
  /** 기관명 — 사전에 있으면 학습자 언어로 (예: KoreanClick International Education Center) */
  const issuerLabel = t(academyName);
  const [mode, setMode] = useState(startWithApply ? 'apply' : startWithTest ? 'test' : 'notice'); // notice | test | apply
  const [testResult, setTestResult] = useState(null);
  const [seats, setSeats] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const stats = koreanWebzineStats();

  const countdown = recruitCountdown(now);
  const status = recruitStatus(now);

  /* 반별 신청 인원 — 모집공고에 "현재 X / 20명" (공개 카운트) */
  useEffect(() => {
    let active = true;
    korean_recruitCounts(academyCode).then((res) => {
      if (active && res?.success) setSeats(res.data);
    });
    return () => { active = false; };
  }, [academyCode]);

  /* 마감 카운트다운 — 30초마다 다시 계산 */
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  function go(next) {
    setMode(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** 레벨테스트 없이 바로 신청 — 이전 진단 결과(있었다면)를 지우고 빈 신청서로 연다 */
  function startApplyDirect() {
    setTestResult(null);
    go('apply');
  }

  function startTest() {
    setTestResult(null);
    go('test');
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        document.getElementById('korean-level-test-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  /* ───────── 3분 입학진단 ───────── */
  if (mode === 'test') {
    return (
      <div id="korean-level-test-anchor" className={embedded ? 'break-keep' : 'min-h-screen break-keep bg-slate-50 py-6'}>
        <div className="mx-auto mb-3 flex w-full max-w-3xl items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => go('notice')}
            className="text-xs font-semibold text-slate-500 underline-offset-2 hover:underline"
            data-testid="korean-lt-close"
          >
            {t('← 모집공고로 돌아가기')}
          </button>
          <span className="text-[11px] font-semibold text-slate-400">{issuerLabel}</span>
        </div>
        <KoreanLevelTest
          academyCode={academyCode}
          academyName={academyName}
          accent={accent}
          embedded
          nextLabel={t('2027 수강 신청서 작성하기')}
          nextHint={t('다음: 수강 신청서 작성 → 원장 확인 → 개강')}
          onDone={(level, result) => { setTestResult(result || null); go('apply'); }}
        />
      </div>
    );
  }

  /* ───────── 수강 신청서 ───────── */
  if (mode === 'apply') {
    return (
      <div className={embedded ? 'break-keep' : 'min-h-screen break-keep bg-slate-50 py-4'}>
        <div className="mx-auto w-full max-w-3xl px-4">
          <div className="flex items-center justify-between gap-2 pt-2">
            <span className="text-[11px] font-semibold text-slate-400">{issuerLabel} · {t('2027년 1년 과정')}</span>
            <span className="text-[11px] font-semibold text-slate-400">{t('신청서')}</span>
          </div>
        </div>
        <KoreanApplicationForm
          academyCode={academyCode}
          academyName={academyName}
          accent={accent}
          soft={soft}
          logoUrl={logoUrl}
          initialLevel={testResult?.level || 'beginner'}
          testResult={testResult}
          onBack={() => go('notice')}
        />
      </div>
    );
  }

  /* ───────── 모집공고 ───────── */
  return (
    <div className={embedded ? 'break-keep' : 'min-h-screen break-keep bg-white'} data-testid="korean-recruit">
      {/* ① 히어로 — 2027년 모집공고 */}
      <section id="recruit" className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #2A1215 58%, #111827 100%)` }}>
        <div className="pointer-events-none absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 18% 20%, #fff 0, transparent 42%), radial-gradient(circle at 82% 72%, #FFD7A8 0, transparent 46%)' }} aria-hidden />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.16em]">
                <Sparkles className="h-3.5 w-3.5" /> {t('2027년 1년 과정 · 신규 모집')}
              </span>
              <h1 className="mt-4 text-[30px] font-bold leading-[1.18] sm:text-[44px]">
                {issuerLabel}<br />
                <span className="text-white/90">{t('2027년 1년 과정 모집')}</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                {t('1년 동안 매주 목요일 1시간, AI 자동 수업과 게임으로 한국어를 끝까지 갑니다. 읽고 → 게임하고 → 말하기. 초급반 20명 · 중급반 20명만 받습니다.')}
              </p>

              {/* 모집 기간 · 마감 카운트다운 */}
              <div className="mt-5 flex flex-wrap items-center gap-2 text-[12px] font-semibold" data-testid="korean-recruit-period">
                <span className="rounded-full bg-white/15 px-3 py-1.5">
                  📅 {t('모집 기간 {start} ~ {end}', { start: KOREAN_RECRUIT.starts_label, end: KOREAN_RECRUIT.ends_label })}
                </span>
                <span
                  data-testid="korean-recruit-countdown"
                  className={`rounded-full px-3 py-1.5 ${countdown.urgent ? 'bg-rose-500 text-white' : 'bg-white text-slate-900'}`}
                >
                  {status === 'open'
                    ? (countdown.days > 0 ? t('마감까지 {d}일 {h}시간', { d: countdown.days, h: countdown.hours }) : t('마감까지 {h}시간 {m}분', { h: countdown.hours, m: countdown.minutes }))
                    : status === 'closed' ? t('모집이 마감되었습니다') : t('모집 시작 전입니다')}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={startTest}
                  data-testid="korean-recruit-cta"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold shadow-lg transition hover:-translate-y-0.5"
                  style={{ color: accent }}
                >
                  <Timer className="h-4 w-4" /> {t('3분 레벨테스트 & 2027 수강 신청하기')} <ArrowRight className="h-4 w-4" />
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
              <button
                type="button"
                onClick={startApplyDirect}
                data-testid="korean-recruit-direct"
                className="mt-2 text-[12px] font-semibold text-white/70 underline underline-offset-2 hover:text-white"
              >
                {t('레벨테스트 없이 바로 신청하기')}
              </button>

              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-white/80">
                <span className="rounded-full bg-rose-600 px-2.5 py-1 text-white">{t('📱 참여자 전원 앱 설치 필수')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🗓️ 매주 목요일 · 주 1회 1시간')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🕗 초급반 20:00~21:00')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('🕘 중급반 21:00~22:00')}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-1">{t('👥 반별 정원 20명')}</span>
              </div>
            </div>

            {/* 모집 현황 — 반별 신청 인원 */}
            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm" data-testid="korean-recruit-seats">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold tracking-[0.16em] text-white/70">{t('2027 모집 현황')}</p>
                <span className="text-[11px] font-semibold text-white/60">{t('목요일 1시간 · KST')}</span>
              </div>
              <div className="mt-3 space-y-3">
                {KOREAN_RECRUIT_CLASS_IDS.map((id) => {
                  const info = KOREAN_RECRUIT.classes[id];
                  const row = seats?.classes?.[id];
                  const applied = row?.applied || 0;
                  const capacity = row?.capacity || KOREAN_RECRUIT.capacity_per_class;
                  const percent = Math.min(100, Math.round((applied / capacity) * 100));
                  return (
                    <div key={id} className="rounded-2xl bg-white/10 p-3" data-testid={`korean-class-count-${id}`} data-applied={applied}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{info.emoji} {t(info.period_label)} · {t(info.label)}</span>
                        <span className="text-[11px] font-semibold text-white/75">{info.time_label}</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/20">
                        <div className="h-full rounded-full bg-white" style={{ width: `${percent}%` }} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-white/85">
                        <span>{t('현재 {n} / {c}명 신청', { n: applied, c: capacity })}</span>
                        <span>{row?.full ? t('정원 마감') : t('잔여 {n}석', { n: Math.max(0, capacity - applied) })}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-[11px] leading-relaxed text-white/75">
                {t('레벨테스트 결과로 반이 정해지고, 신청서에서 한 번 더 확인합니다. 정원이 차면 조기 마감됩니다.')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ①-2 앱 설치 필수 — 참여자 전원 (신청 전에 미리 알린다) */}
      <section className="border-b border-rose-100 bg-rose-50" data-testid="korean-install-required">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
              <AlertTriangle className="h-3.5 w-3.5" /> {t('참여자 전원 앱 설치 필수')}
            </p>
            <p className="mt-1.5 text-sm font-bold text-slate-900">{t('앱을 설치해야 수업에 참여할 수 있습니다')}</p>
            <p className="text-[12px] leading-relaxed text-slate-600">
              {t('예습·게임 수업·학생증이 모두 앱에서 열립니다. 아이폰은 홈 화면에 추가, 안드로이드는 앱 설치 — 한 번만 누르면 됩니다.')}
            </p>
          </div>
          <div className="shrink-0" data-testid="korean-install-required-btn">
            <AcademyAppInstall academyName={academyName} academyCode={academyCode} logoUrl={logoUrl} primaryColor={accent} variant="button" />
          </div>
        </div>
      </section>

      {/* ② 수업 시간 · 정원 */}
      <section id="classes" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
              <CalendarDays className="h-3 w-3" /> {t('2027년 수업 시간')}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('초급반 · 중급반 두 반만 운영합니다')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('매주 목요일 주 1회 1시간 — 레벨테스트 점수로 자동 배정합니다.')}</p>
          </div>
          <span className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-500">{t('웹진 교재 {n}단원 · 카드 {m}장', { n: stats.total, m: stats.perLevel.beginner.cards + stats.perLevel.intermediate.cards })}</span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {KOREAN_RECRUIT_CLASS_IDS.map((key) => {
            const level = KOREAN_LEVELS[key];
            const info = KOREAN_RECRUIT.classes[key];
            const row = seats?.classes?.[key];
            const applied = row?.applied || 0;
            return (
              <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" data-testid={`korean-class-${key}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg" style={{ backgroundColor: level.soft, color: level.color }}>{level.emoji}</span>
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: level.soft, color: level.color }}>{t(info.period_label)} · {t(info.label)}</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {t(level.label)}
                  {lang === 'ko' ? <span className="ml-1 text-xs font-semibold text-slate-400">{level.label_en}</span> : null}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t(level.desc)}</p>
                <ul className="mt-3 space-y-1.5 text-[13px] text-slate-600">
                  <li className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> {t('매주 목요일 {time} (KST) · {n}분', { time: info.time_label, n: KOREAN_RECRUIT.minutes })}</li>
                  <li className="flex items-center gap-1.5"><Users className="h-3 w-3" /> {t('정원 {n}명 · 소수정예', { n: info.capacity || KOREAN_RECRUIT.capacity_per_class })}</li>
                  <li className="flex items-center gap-1.5"><MonitorPlay className="h-3 w-3" /> {t('Zoom 라이브 · AI 자동 수업 + 게임')}</li>
                  <li className="flex items-center gap-1.5"><BookOpen className="h-3 w-3" /> {t('웹진 교재 {n}단원 예습', { n: stats.perLevel[key].units })}</li>
                </ul>
                <div className="mt-3 rounded-xl px-3 py-2 text-[12px] font-bold" style={{ backgroundColor: soft, color: accent }}>
                  {t('현재 {n} / {c}명 신청', { n: applied, c: KOREAN_RECRUIT.capacity_per_class })}
                  <span className="ml-2 font-semibold text-slate-500">{row?.full ? t('정원 마감') : t('잔여 {n}석', { n: Math.max(0, KOREAN_RECRUIT.capacity_per_class - applied) })}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ③ 수업 방식이 어떻게 바뀌었나 — 5가지 */}
      <section id="change" className="bg-slate-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <Sparkles className="h-3 w-3" /> {t('수업 방식이 이렇게 바뀌었습니다')}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('듣기만 하던 강의에서, 읽고 말하고 겨루는 수업으로')}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">
            {t('예전에는 선생님 설명을 듣고 따라 읽는 일방적 강의였습니다. 2027년 1년 과정은 AI가 수업을 자동으로 진행하고, 학생은 앱에서 예습하고 수업에서 게임으로 확인합니다. 배운 것은 점수와 이력으로 남습니다.')}
          </p>

          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {[
              {
                no: 1, icon: <Users key="c1" className="h-5 w-5" />,
                title: t('① 일방적 강의 → 참여형 AI+게임 수업'),
                desc: t('선생님 설명을 듣기만 하지 않습니다. 학생이 직접 읽고, 소리 내어 말하고, 게임으로 겨룹니다. 1시간은 설명 10분 · 말하기 20분 · 게임 30분으로 진행합니다.'),
              },
              {
                no: 2, icon: <BookOpen key="c2" className="h-5 w-5" />,
                title: t('② 주 3회 예습·복습 — 코리언클릭 웹진 교재'),
                desc: t('매주 웹진 교재 한 단원을 읽고 [이해 확인 3문제]를 통과해야 예습 완료가 됩니다. 주간 60분 학습 그래프로 확인하고, 채우지 못하면 앱에 🔴 빨간불이 켜집니다.'),
              },
              {
                no: 3, icon: <Bot key="c3" className="h-5 w-5" />,
                title: t('③ AI 자동 수업 · AI 아바타 회화'),
                desc: t('수업 전·후에 AI 아바타와 1:1 티키타카 말하기를 합니다. 발음과 문장을 바로 잡아 주고, 5영역(시제·의문문·어순·핵심 표현·즉문즉답) 점수에서 약한 영역은 맞춤 숙제로 자동 배정됩니다.'),
              },
              {
                no: 4, icon: <Gamepad2 key="c4" className="h-5 w-5" />,
                title: t('④ 목요일 1시간 실시간 게임 수업'),
                desc: t('그 주에 배운 내용을 실시간 게임으로 확인합니다. 점수는 학습 이력과 학원 랭킹에 자동으로 합산되고, 원장님은 많이 틀린 부분만 다음 수업에 짚어 줍니다.'),
              },
              {
                no: 5, icon: <BadgeCheck key="c5" className="h-5 w-5" />,
                title: t('⑤ 바코드·QR 학생증 & 1년 과정 수료증'),
                desc: t('출석과 과제를 채우면 직인·바코드·QR이 찍힌 디지털 학생증이, 1년 과정을 마치면 졸업식용 수료증이 자동 발급됩니다.'),
              },
            ].map((item) => (
              <div key={item.no} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" data-testid={`korean-change-${item.no}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: soft, color: accent }}>{item.icon}</span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </div>
            ))}
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="flex items-center gap-1.5 text-sm font-bold text-amber-900"><BrainCircuit className="h-4 w-4" /> {t('왜 바꿨나요?')}</p>
              <p className="mt-1 text-sm leading-relaxed text-amber-800">
                {t('외국인 학습자는 설명을 한 번 듣고 외우기보다, 직접 말해 보고 틀린 것을 바로 고칠 때 훨씬 빨리 늡니다. 그래서 예습(읽기) → 말하기(AI 아바타) → 확인(게임) 순서로 1주일을 설계했습니다.')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ④ 교재 활용법 — 한 주 흐름 */}
      <section id="routine" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: soft, color: accent }}>
          <CalendarCheck2 className="h-3 w-3" /> {t('코리언클릭 교재 활용법')}
        </span>
        <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('한 주는 이렇게 흘러갑니다')}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">
          {t('웹진 교재는 읽기 글 · 예문 · 발음 · 핵심 표현을 한 편의 기사처럼 묶은 단원입니다. 단원을 읽고 이해 확인 3문제를 통과해야 예습이 인정됩니다. (스크롤만 내리고 넘기는 꼼수를 막습니다)')}
        </p>

        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          {[
            [t('월~수요일 · 3번 (각 20분)'), t('웹진 단원 읽기 → 이해 확인 3문제 → 오답노트 확인'), <BookOpen key="w1" className="h-5 w-5" />],
            [t('목요일 20:00 또는 21:00'), t('Zoom 1시간 — 말하기 연습 → 실시간 게임 → 점수 자동 합산'), <MonitorPlay key="w2" className="h-5 w-5" />],
            [t('금~일요일 · 자유'), t('오답노트 복습 + AI 아바타 회화 + 30초 말하기 영상(선택)'), <NotebookPen key="w3" className="h-5 w-5" />],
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
      </section>

      {/* ⑤ 신청 방법 — 3단계 */}
      <section id="how" className="bg-slate-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <ClipboardList className="h-3 w-3" /> {t('신청 방법')}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('3분 진단 → 신청서 → 원장 확인, 3단계')}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [t('① 3분 레벨테스트'), t('12문항으로 초급·중급을 정하고 5영역 점수를 냅니다.'), <Timer key="s1" className="h-5 w-5" />],
              [t('② 수강 신청서'), t('이름·국적·전화·왓츠앱·이메일·성별을 적으면 배정 반과 점수가 함께 저장됩니다.'), <ClipboardList key="s2" className="h-5 w-5" />],
              [t('③ 원장 확인 · 반 확정'), t('원장님이 접수·승인하면 왓츠앱으로 수업 안내를 보내 드립니다.'), <CheckCircle2 key="s3" className="h-5 w-5" />],
            ].map(([title, desc, icon], i) => (
              <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ backgroundColor: accent }}>{i + 1}</span>
                  <span style={{ color: accent }}>{icon}</span>
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={startTest} className="inline-flex items-center gap-1.5 rounded-full px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: accent }} data-testid="korean-recruit-cta-mid">
              <Timer className="h-4 w-4" /> {t('3분 레벨테스트 & 2027 수강 신청하기')}
            </button>
            <button type="button" onClick={startApplyDirect} className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700" data-testid="korean-recruit-direct-mid">
              {t('레벨테스트 없이 바로 신청하기')}
            </button>
          </div>
        </div>
      </section>

      {/* ⑥ 앱 설치 */}
      <section id="install" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
              <Smartphone className="h-3 w-3" /> {t('참여자 전원 앱 설치 필수')}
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

      {/* ⑦ 학생증 · 수료증 */}
      <section id="credentials" className="bg-slate-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <BadgeCheck className="h-3 w-3" /> {t('수료 혜택')}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{t('예습을 채우면 공식 학생증이 발급됩니다')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {t('레벨테스트 · 예습 · 게임 점수가 기준을 넘으면 {issuer} 이름으로 직인·바코드·QR이 찍힌 디지털 학생증이 자동 발급됩니다. 1년 과정을 마치면 졸업식용 수료증도 자동 발급됩니다.', { issuer: t(KOREAN_ISSUER) })}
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

      {/* ⑧ FAQ + 신청 */}
      <section id="faq" className="mx-auto w-full max-w-4xl px-5 py-14 sm:px-8">
        <h2 className="text-2xl font-bold text-slate-900">{t('자주 묻는 질문')}</h2>
        <div className="mt-4 space-y-2">
          {[
            [t('정말 3분이면 끝나나요?'), t('네. {n}문항(읽기·어휘·문법·표현)을 3분 안에 풉니다. 시간이 끝나면 지금까지 고른 답으로 채점합니다.', { n: KOREAN_LEVEL_TEST.questions.length })],
            [t('수업은 언제 하나요?'), t('매주 목요일 1시간입니다. 1타임 초급반 20:00~21:00, 2타임 중급반 21:00~22:00 (한국 시간).')],
            [t('정원은 몇 명인가요?'), t('반별 20명입니다. 초급반 20명, 중급반 20명을 넘으면 조기 마감합니다.')],
            [t('한국어를 하나도 모르는데 초급반에서 따라갈 수 있나요?'), t('초급반은 한글 첫소리부터 시작합니다. 앱 웹진에서 소리를 듣고 예습하면 첫 수업에서 바로 이름을 읽습니다.')],
            [t('AI가 수업을 한다는데 선생님은 없나요?'), t('선생님은 Zoom에서 1시간 수업을 진행합니다. AI는 예습·말하기 연습·약점 숙제를 자동으로 맡아 선생님이 설명에 집중할 수 있게 합니다.')],
            [t('예습을 못 하면 어떻게 되나요?'), t('이력에 미완료로 남고, 주 3회·60분을 못 채우면 앱에 🔴 빨간불이 뜹니다. 원장·강사 화면에도 미달성으로 표시됩니다.')],
            [t('레벨테스트를 이미 봤는데 다시 해야 하나요?'), t('아니요. 결과가 이 브라우저에 남아 있으면 신청서에 반과 점수가 자동으로 들어갑니다. [레벨테스트 없이 바로 신청하기]로 바로 쓰세요.')],
            [t('신청하면 언제 확정되나요?'), t('원장님이 신청서를 확인하고 승인하면 왓츠앱·이메일로 수업 안내를 보내 드립니다. 신청번호로 문의할 수 있습니다.')],
          ].map(([q, a]) => (
            <details key={q} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <summary className="cursor-pointer text-sm font-bold text-slate-800">{q}</summary>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{a}</p>
            </details>
          ))}
        </div>

        <div className="mt-8 rounded-2xl p-5 text-center text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-white/70"><Users className="h-3.5 w-3.5" /> {t('2027년 1년 과정 · 정원 20명씩')}</p>
          <p className="mt-1 text-lg font-bold">{issuerLabel}</p>
          <p className="mt-1 text-xs text-white/75">{t('모집 기간 {start} ~ {end}', { start: KOREAN_RECRUIT.starts_label, end: KOREAN_RECRUIT.ends_label })}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={startTest} className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-bold" style={{ color: accent }} data-testid="korean-recruit-cta-bottom">
              <Timer className="h-4 w-4" /> {t('3분 레벨테스트 & 2027 수강 신청하기')}
            </button>
            <button type="button" onClick={startApplyDirect} className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white" data-testid="korean-recruit-direct-bottom">
              {t('바로 수강 신청')}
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
 * KoreanRecruitBanner — 학원 홈(#/a/koreanclick) 히어로 바로 아래에 붙는 2027 모집 요약 띠
 *
 * 원페이지 모집공고는 #/a/{code}/recruit 에 있고, 홈에서는 핵심만 보여 주고 링크한다.
 */
export function KoreanRecruitBanner({ academyCode = 'koreanclick', accent = '#B4232A' }) {
  const { t } = useKLang();
  const [seats, setSeats] = useState(null);
  const countdown = recruitCountdown(new Date());

  useEffect(() => {
    let active = true;
    korean_recruitCounts(academyCode).then((res) => {
      if (active && res?.success) setSeats(res.data);
    });
    return () => { active = false; };
  }, [academyCode]);

  return (
    <section id="recruit" className="border-b border-slate-200 bg-white" data-testid="korean-recruit-banner">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ backgroundColor: `${accent}14`, color: accent }}>
            <Sparkles className="h-3 w-3" /> {t('2027년 1년 과정 · 신규 모집')}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-slate-700">
            <span>{t('🗓️ 매주 목요일 · 주 1회 1시간')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('🕗 초급반 20:00~21:00')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('🕘 중급반 21:00~22:00')}</span>
            <span className="text-slate-300">·</span>
            <span>{t('👥 반별 정원 20명')}</span>
            <span className="text-slate-300">·</span>
            <span className="font-bold text-rose-600">{t('📱 참여자 전원 앱 설치 필수')}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500">
            <span>{t('모집 기간 {start} ~ {end}', { start: KOREAN_RECRUIT.starts_label, end: KOREAN_RECRUIT.ends_label })}</span>
            <span className="text-slate-300">·</span>
            <span data-testid="korean-banner-countdown">
              {countdown.open
                ? (countdown.days > 0 ? t('마감까지 {d}일 {h}시간', { d: countdown.days, h: countdown.hours }) : t('마감까지 {h}시간 {m}분', { h: countdown.hours, m: countdown.minutes }))
                : t('모집이 마감되었습니다')}
            </span>
            {seats ? (
              <>
                <span className="text-slate-300">·</span>
                <span data-testid="korean-banner-seats">
                  {t('초급 {a}/{c} · 중급 {b}/{c}명 신청', {
                    a: seats.classes?.beginner?.applied || 0,
                    b: seats.classes?.intermediate?.applied || 0,
                    c: seats.capacity || 20,
                  })}
                </span>
              </>
            ) : null}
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
