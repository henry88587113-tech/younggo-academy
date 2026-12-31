import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarX2,
  Check,
  Gamepad2,
  Globe2,
  GraduationCap,
  MessageSquareText,
  MonitorSmartphone,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  UserRoundCheck,
  Wallet,
} from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import NewLearningSection from '@/components/public/home/NewLearningSection';
import EscapeSpotlightSection from '@/components/public/home/EscapeSpotlightSection';
import StudentReviewsSection from '@/components/public/home/StudentReviewsSection';
import WorldModelsSection from '@/components/public/home/WorldModelsSection';
import FranchiseApplyDialog from '@/components/public/FranchiseApplyDialog';
import { openFranchiseApply } from '@/lib/franchiseApply';
import ShareButton from '@/components/ShareButton';

/** 카톡·메일로 돌리는 공식 주소 (해시 라우트라 새로고침에도 그대로 열린다) */
const INTRO_URL = 'https://henry88587113-tech.github.io/younggo-academy/#/intro';

const STATS = [
  { value: '18종', label: '게임', sub: '초·중·고·수능' },
  { value: '900', label: '문항', sub: '레벨·교재별 문제 은행' },
  { value: '10종', label: '홈페이지 테마', sub: '로고만 넣으면 완성' },
  { value: '0원', label: '알림 비용', sub: '학부모 알림 건당' },
  { value: 'AI', label: '사람 선생님 튜터', sub: '영어 말하기 교정' },
];

const PAINS = [
  {
    no: '①',
    key: 'absence',
    icon: CalendarX2,
    title: '결석·보강 지옥 해결',
    lead: '결석 체크 한 번이면, 그날 보강까지 자동으로 끝납니다.',
    points: [
      '출석 화면에서 결석을 누르면 그날 수업 진도 그대로 [보강] 게임 미션이 자동 발급됩니다.',
      '학부모에게는 1초 결석 사유 응답 링크를 보냅니다. 버튼 한 번이면 회신이 끝납니다.',
    ],
    tags: ['보강 자동 발급', '학부모 1초 응답'],
    iconClass: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    noClass: 'bg-indigo-600',
    bulletClass: 'text-indigo-500',
    tagClass: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  },
  {
    no: '②',
    key: 'parent',
    icon: BellRing,
    title: '학부모 소통 · 이탈 방어',
    lead: '학부모가 궁금해하기 전에, 출결과 학습을 먼저 보여 줍니다.',
    points: [
      '학원 전용 앱으로 출결·학습 결과를 바로 알립니다. 알림 비용은 건당 0원입니다.',
      '학습이 뜸해진 학생은 AI 이탈 위험 경보로 원장님 화면에 먼저 올라옵니다.',
    ],
    tags: ['건당 0원 알림', 'AI 이탈 위험 경보'],
    iconClass: 'bg-sky-50 text-sky-600 ring-sky-100',
    noClass: 'bg-sky-600',
    bulletClass: 'text-sky-500',
    tagClass: 'bg-sky-50 text-sky-700 ring-sky-100',
  },
  {
    no: '③',
    key: 'game',
    icon: Gamepad2,
    title: '18종 게임 1,652문항 & 사람 선생님 AI 튜터',
    lead: '숙제로는 안 하던 학생이, 게임으로는 스스로 합니다.',
    points: [
      '초·중·고·수능 + 초등 교재용·수능시험 교재용 6개 코스 × 18종 게임, 실제 문제 1,652문항을 그대로 씁니다.',
      '집에서도 사람 선생님 아바타와 영어로 실시간 대화하고 문법을 한국어로 바로 교정받습니다.',
    ],
    tags: ['6개 코스 · 1,652문항', '사람 아바타 · 실시간 대화'],
    iconClass: 'bg-violet-50 text-violet-600 ring-violet-100',
    noClass: 'bg-violet-600',
    bulletClass: 'text-violet-500',
    tagClass: 'bg-violet-50 text-violet-700 ring-violet-100',
  },
  {
    no: '④',
    key: 'brand',
    icon: Globe2,
    title: '우리 학원만의 홈페이지 · 전용 앱',
    lead: '로고만 넣으면 오늘 안에 우리 학원 사이트가 열립니다.',
    points: [
      '10종 고급 테마 중 하나를 고르면 학원 코드 주소로 바로 공개됩니다.',
      '학생·학부모 폰 홈 화면에 학원 이름과 로고 그대로 앱처럼 설치됩니다.',
    ],
    tags: ['10종 테마 즉시 적용', '폰 홈 화면 설치'],
    iconClass: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    noClass: 'bg-emerald-600',
    bulletClass: 'text-emerald-500',
    tagClass: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  },
  {
    no: '⑤',
    key: 'billing',
    icon: Wallet,
    title: '원장님 AI 비서 & 수강료 정산',
    lead: '물어보면 바로 답하고, 계산은 실수 없이 끝냅니다.',
    points: [
      '“미납 학생”, “보강 현황”을 대화로 물으면 바로 조회해 줍니다.',
      '형제·장기·중도 일할·보강 차감 수강료를 자동 계산합니다.',
      '배틀링고 전국 대회와 연동해 학원 대항전까지 열 수 있습니다.',
    ],
    tags: ['AI 비서', '자동 정산', '전국 대회 연동'],
    iconClass: 'bg-amber-50 text-amber-600 ring-amber-100',
    noClass: 'bg-amber-500',
    bulletClass: 'text-amber-500',
    tagClass: 'bg-amber-50 text-amber-700 ring-amber-100',
  },
];

const STEPS = [
  {
    icon: Store,
    title: '가맹 도입 신청',
    desc: '학원 이름·연락처만 남기면 1분이면 끝납니다.',
  },
  {
    icon: Sparkles,
    title: '학원 코드·로고 설정',
    desc: '로고와 테마만 고르면 학원 전용 사이트와 앱이 만들어집니다.',
  },
  {
    icon: GraduationCap,
    title: '학생 초대 · 바로 수업',
    desc: '명단을 올리고, 학원 문제를 게임으로 바꿔 첫 수업에 씁니다.',
  },
];

function PrimaryCta({ onClick, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-[15px] font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/30 active:translate-y-0 ${className}`}
    >
      {children}
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </button>
  );
}

function SecondaryCta({ to, emoji, children }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left text-[14px] font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/40 hover:shadow-md"
    >
      <span className="text-lg leading-none">{emoji}</span>
      <span className="flex-1 leading-snug">{children}</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-indigo-500" />
    </Link>
  );
}

export default function IntroPage() {
  useEffect(() => {
    document.title = 'PLAYON 학원 관계자용 소개서 | 게임으로 바꾸는 우리 학원';
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased break-keep">
      {/* ── 상단 바 ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="PLAYON 본사 홈" className="flex items-center gap-2.5">
            <PlayonLogo size={26} compact />
          </Link>
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline">
            학원 관계자용 소개서
          </span>
          <div className="flex items-center gap-1.5">
            <BgmToggle />
            <button
              type="button"
              data-testid="intro-jump-reviews"
              onClick={() => document.getElementById('student-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="hidden rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              후기·근거
            </button>
            <Link
              to="/"
              className="hidden rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              본사 홈
            </Link>
            <button
              type="button"
              onClick={() => openFranchiseApply('intro-header')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-[13px] font-bold text-white transition hover:bg-slate-800"
            >
              <Store className="h-3.5 w-3.5" />
              가맹 신청
            </button>
          </div>
        </div>
      </header>

      {/* ── 히어로 ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-violet-100/60 blur-3xl" />

        <div className="relative mx-auto max-w-5xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-10">
          <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-100">
              <Sparkles className="h-3.5 w-3.5" />
              학원 전용 올인원 플랫폼
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              실서버 가동 중
            </span>
          </div>

          <h1 className="mt-5 text-[28px] font-extrabold leading-[1.28] tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.22] lg:text-[42px]">
            외우기 싫어하는 학생도,
            <br />
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent">
              게임으로 바꾸면 스스로 합니다
            </span>
          </h1>

          <p className="mt-5 text-[15px] leading-relaxed text-slate-600 sm:text-base">
            우리 학원 전용 <strong className="font-bold text-slate-900">영어 학습 · 출결 · 수납 올인원 플랫폼, PLAYON</strong>.
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 sm:text-base">
            쓰던 문제 그대로 학생은 게임으로 배우고,
            <br className="hidden sm:block" /> 원장님은 화면 하나로 학원을 운영합니다.
          </p>

          {/* CTA */}
          <div className="mt-7 space-y-2.5">
            <PrimaryCta onClick={() => openFranchiseApply('intro-hero')}>
              📝 가맹점 도입 신청하기
            </PrimaryCta>

            {/* 👩‍🏫 사람 선생님 AI 실시간 영어 대화 — 히어로에서 가장 먼저 눈에 띄는 핵심 기능 */}
            <Link
              to="/intro/tutor"
              data-testid="intro-tutor-cta"
              className="group flex items-center gap-3 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-indigo-50 px-3.5 py-3 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"
            >
              <span className="relative shrink-0">
                <img
                  src={`${import.meta.env.BASE_URL}tutor-ava-human.jpg`}
                  alt="사람 선생님 AI 튜터 Ava"
                  className="h-12 w-12 rounded-xl object-cover object-[50%_22%] ring-2 ring-white"
                  loading="lazy"
                />
                <span className="absolute -bottom-1 left-1/2 inline-flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full bg-rose-500 px-1.5 py-0.5 text-[8.5px] font-bold text-white">
                  <span className="relative flex h-1 w-1">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-1 w-1 rounded-full bg-white" />
                  </span>
                  LIVE
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[14px] font-extrabold leading-tight text-slate-900">
                    👩‍🏫 사람 선생님 AI 실시간 영어 대화
                  </span>
                  <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                    핵심 기능
                  </span>
                </span>
                <span className="mt-1 block text-[11.5px] leading-snug text-slate-500">
                  지금 말로 1분 체험 · 로그인 없이 바로 시작
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-2.5 py-3 text-[12px] font-bold text-white transition group-hover:bg-violet-700">
                📞 체험
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <SecondaryCta to="/" emoji="🏢">
                본사 공식 홈페이지 들어가기
              </SecondaryCta>
              <SecondaryCta to="/a/ACE-ENG" emoji="🏫">
                모범 가맹점(에이스 영어학원) 직접 체험
              </SecondaryCta>
              <SecondaryCta to="/demo" emoji="🎮">
                게임 2분 체험하기 (로그인 없이)
              </SecondaryCta>
              <SecondaryCta to="/features" emoji="🎯">
                플레이온 기능 한눈에 보기
              </SecondaryCta>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Cloud Firestore 실서버 가동 중 · 별도 설치 없이 웹에서 바로 시작
            </span>
            {/* 공유하기 — 이 소개서를 원장님·동료에게 카톡·문자로 바로 보냄 (모바일 공유 시트 · PC 링크 복사) */}
            <ShareButton
              url={INTRO_URL}
              title="PLAYON 학원 관계자용 소개서 | 게임으로 바꾸는 우리 학원"
              text="학원 전용 영어 학습·출결·수납 올인원 플랫폼 플레이온 소개서입니다. 한 번 보세요 🙂"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600"
            />
          </div>
          </div>

          {/* 실제 서버·모범 가맹점 증빙 카드 */}
          <aside className="order-last rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_24px_60px_-42px_rgba(49,46,129,0.7)] sm:p-5 lg:order-none">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                지금 실제로 돌아가는 화면
              </span>
              <Link to="/a/ACE-ENG" className="text-[11px] font-bold text-indigo-600 hover:underline">
                열어 보기 →
              </Link>
            </div>

            <dl className="mt-3 divide-y divide-slate-100">
              {[
                ['데이터', 'Cloud Firestore 실서버 · 서울 리전'],
                ['모범 가맹점', '에이스 영어학원 · ACE-ENG'],
                ['콘텐츠', '18종 게임 · 1,652문항 · 10종 테마'],
                ['전용 앱', '학생·학부모 폰 홈 화면에 설치'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start gap-3 py-2.5">
                  <dt className="w-[58px] shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
                  <dd className="text-[12.5px] font-semibold leading-snug text-slate-700">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-3 rounded-xl bg-indigo-50/80 px-3 py-2.5 text-[11.5px] font-medium leading-relaxed text-indigo-700">
              시범용 화면이 아니라 실제 서버에 저장되는 플랫폼입니다. 학원 코드만 정하면 오늘 안에 학원 전용 주소가 열립니다.
            </p>
          </aside>
          </div>
        </div>
      </section>

      {/* ── 숫자 요약 ──────────────────────────────────────── */}
      {/* 🗝️ 미로 방탈출 — 원장님이 반 전체로 돌릴 수 있는 대표 게임 */}
      <EscapeSpotlightSection compact />
      {/* 📖 새 학습 기능 2종 — 원장님이 학부모·학생에게 바로 보여 주는 기능 */}
      <NewLearningSection compact />

      <section className="border-y border-slate-100 bg-slate-50/70">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-px overflow-hidden bg-slate-200/60 px-0 sm:grid-cols-3 lg:grid-cols-5">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`bg-slate-50/70 px-4 py-4 text-center ${i === STATS.length - 1 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <p className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">{s.value}</p>
              <p className="mt-0.5 text-[12px] font-bold text-slate-700">{s.label}</p>
              <p className="text-[11px] text-slate-400">{s.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 5대 고충 ──────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-500">Why PLAYON</p>
          <h2 className="mt-2 text-[22px] font-extrabold leading-snug tracking-tight text-slate-900 sm:text-[28px]">
            원장님의 5가지 고충,
            <br className="sm:hidden" /> PLAYON이 이렇게 해결합니다
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
            학원 운영에서 실제로 발목 잡히는 다섯 가지를, 오늘 바로 쓰는 기능으로 바꿨습니다.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3.5 sm:mt-10 sm:grid-cols-2 sm:gap-4">
          {PAINS.map((p) => {
            const Icon = p.icon;
            return (
              <article
                key={p.key}
                className="relative flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${p.iconClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${p.noClass}`}
                      >
                        {p.no}
                      </span>
                      <h3 className="text-[15px] font-bold leading-snug text-slate-900">{p.title}</h3>
                    </div>
                    <p className="mt-1 text-[12.5px] font-semibold leading-relaxed text-slate-500">{p.lead}</p>
                  </div>
                </div>

                <ul className="mt-3.5 space-y-2">
                  {p.points.map((point) => (
                    <li key={point} className="flex gap-2 text-[12.5px] leading-relaxed text-slate-600">
                      <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${p.bulletClass}`} strokeWidth={3} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex flex-wrap gap-1.5 pt-3.5">
                  {p.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`rounded-md px-2 py-1 text-[10.5px] font-bold ring-1 ring-inset ${p.tagClass}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}

          {/* 마지막 칸: 바로 체험 안내 */}
          <div className="flex h-full flex-col justify-between rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-900 p-5 text-white shadow-lg">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-indigo-100">
                <Rocket className="h-3 w-3" /> 지금 바로 확인
              </p>
              <h3 className="mt-3 text-[16px] font-extrabold leading-snug">
                말로 설명하는 것보다
                <br />
                한 번 눌러 보는 게 빠릅니다
              </h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-indigo-100/80">
                모범 가맹점에 실제로 쌓인 학생·수업·게임 화면을 그대로 보실 수 있습니다.
              </p>
            </div>
            <div className="mt-4 space-y-2">
              <Link
                to="/a/ACE-ENG"
                className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-3 text-[13px] font-bold text-indigo-700 transition hover:bg-indigo-50"
              >
                🏫 에이스 영어학원 체험
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/intro/tutor"
                className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3.5 py-3 text-[13px] font-bold text-white transition hover:bg-white/20"
              >
                👩‍🏫 사람 선생님 AI 튜터
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 🎬 실제 학생 후기 · 향상 증거 (영상 3편 + 실제 별점 후기 8건 + 실측 숫자 4개) ── */}
      <StudentReviewsSection compact />
      {/* ── 🌍 세계가 이미 검증한 4가지 모델 (듀오링고 · 카훗 · 스펠링 비 · 지오게서) ── */}
      <WorldModelsSection compact />

      {/* ── 도입 3단계 ────────────────────────────────────── */}
      <section className="border-t border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-500">How to start</p>
              <h2 className="mt-2 text-[21px] font-extrabold tracking-tight text-slate-900 sm:text-[25px]">
                도입까지 딱 3단계
              </h2>
            </div>
            <p className="text-[12.5px] text-slate-500">설치할 것도, 서버를 살 것도 없습니다.</p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-extrabold text-indigo-500">STEP {i + 1}</span>
                  </div>
                  <h3 className="mt-2.5 text-[14px] font-bold text-slate-900">{s.title}</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{s.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-[11.5px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <MonitorSmartphone className="h-3.5 w-3.5 text-slate-400" /> PC·모바일 동시 사용
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" /> 학원별 데이터 분리
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserRoundCheck className="h-3.5 w-3.5 text-slate-400" /> 원장·강사·학생 권한 구분
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5 text-slate-400" /> 학부모 알림은 앱으로
            </span>
          </div>
        </div>
      </section>

      {/* ── 마지막 CTA ────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-800 to-violet-900">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-indigo-100">
            <Trophy className="h-3.5 w-3.5" />
            배틀링고 전국 대회 · 학원 대항전 연동
          </p>
          <h2 className="mt-4 text-[23px] font-extrabold leading-snug tracking-tight text-white sm:text-[30px]">
            학원 이름으로
            <br className="sm:hidden" /> 오늘 바로 시작해 보세요
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[13px] leading-relaxed text-indigo-100/85 sm:text-sm">
            학원 이름과 연락처만 남겨 주시면 담당이 도입 절차와 요금제를 바로 안내해 드립니다.
          </p>

          <div className="mx-auto mt-7 max-w-md space-y-2.5">
            <button
              type="button"
              onClick={() => openFranchiseApply('intro-final')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 text-[15px] font-extrabold text-indigo-700 shadow-xl shadow-indigo-950/30 transition hover:-translate-y-0.5 hover:bg-indigo-50"
            >
              📝 가맹점 도입 신청하기
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                to="/a/ACE-ENG"
                className="flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-white/15"
              >
                🏫 모범 가맹점 체험
              </Link>
              <Link
                to="/"
                className="flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-white/15"
              >
                🏢 본사 홈페이지
              </Link>
            </div>
          </div>

          <p className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-200/80">
            <Bot className="h-3.5 w-3.5" />
            도입 상담에서 원장님 학원 상황에 맞춰 하나씩 같이 세팅해 드립니다.
          </p>
        </div>
      </section>

      {/* ── 푸터 ─────────────────────────────────────────── */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <PlayonLogo size={24} compact />
            <span className="text-[11.5px] text-slate-400">게임으로 배우고, 학원을 연결하다</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-semibold text-slate-500">
            <Link to="/" className="hover:text-indigo-600">본사 홈</Link>
            <Link to="/features" className="hover:text-indigo-600">기능소개</Link>
            <Link to="/demo" className="hover:text-indigo-600">게임체험</Link>
            <Link to="/contact" className="hover:text-indigo-600">도입문의</Link>
            <button type="button" onClick={() => openFranchiseApply('intro-footer')} className="hover:text-indigo-600">
              가맹 신청
            </button>
          </div>
        </div>
        {/* 📞 문의 전화·메일 + 배움누리 · 코리언클릭 국제교육원 */}
        <div className="mx-auto w-full max-w-5xl border-t border-slate-100 px-4 pb-8 pt-4 text-[12px] sm:px-6">
          <p className="font-semibold text-slate-600">배움누리 · 코리언클릭 국제교육원</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
            <span>
              문의 전화{" "}
              <a href="tel:+821033378858" className="font-semibold hover:text-indigo-600">010-3337-8858</a>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>
              문의 메일{" "}
              <a href="mailto:henry88587113@gmail.com" className="break-all font-semibold hover:text-indigo-600">henry88587113@gmail.com</a>
            </span>
          </p>
        </div>
      </footer>

      {/* 가맹 신청 창 — 이 페이지 안에서 바로 열린다 */}
      <FranchiseApplyDialog />
    </div>
  );
}
