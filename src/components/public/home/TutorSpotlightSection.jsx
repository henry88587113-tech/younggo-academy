import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mic, PenLine, Wallet, Timer, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * TutorSpotlightSection — 본사 공개 홈(/#/) 히어로 바로 아래에 붙는
 * '👩‍🏫 사람 선생님 AI 실시간 영어 대화' 전면 배너.
 *
 * 원장님·학부모가 사이트에 들어오자마자 핵심 기능을 한눈에 알아보고,
 * 버튼 한 번으로 #/intro/tutor 체험 화면까지 들어가게 한다.
 * 사진은 학생 화면과 같은 사람 선생님(public/tutor-ava-human.jpg)을 쓴다.
 */

const BULLETS = [
  { icon: Mic, title: '실시간 음성 대화', desc: '마이크로 말하면 바로 대답' },
  { icon: PenLine, title: '즉시 교정', desc: '틀린 문장은 한국어로 설명' },
  { icon: Wallet, title: '가맹 학원 전용 AI', desc: '체험 후 정식 도입' },
  { icon: Timer, title: '1분 체험', desc: '로그인 없이 바로' },
];

export default function TutorSpotlightSection() {
  const photo = `${import.meta.env.BASE_URL}tutor-ava-human.jpg`;

  return (
    <section
      id="ai-tutor"
      className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white"
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-6 py-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 lg:py-16">
        {/* ── 왼쪽: 카피 + CTA ── */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-wide text-violet-100 ring-1 ring-inset ring-white/20">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              LIVE · 사람 선생님 AI 튜터
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-300 ring-1 ring-inset ring-white/10">
              핵심 기능
            </span>
          </div>

          <h2 className="mt-4 text-[26px] font-extrabold leading-[1.22] tracking-tight sm:text-[34px] lg:text-[38px]">
            게임으로 외운 영어,
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-indigo-200 bg-clip-text text-transparent">
              사람 선생님 AI와 말로 씁니다
            </span>
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
            👩‍🏫 <b className="font-bold text-white">사람 선생님 AI 실시간 영어 대화</b> — 원어민 선생님 아바타와
            마이크로 말하면, 영어로 바로 대답하고 틀린 문장은 한국어로 짚어 줍니다.
            원장님도 학부모도 버튼 한 번이면 체험할 수 있습니다.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {BULLETS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-inset ring-white/10"
              >
                <Icon className="h-3.5 w-3.5 text-violet-300" />
                <p className="mt-1.5 text-[12px] font-bold leading-tight text-white">{title}</p>
                <p className="mt-0.5 text-[10.5px] leading-tight text-slate-400">{desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              asChild
              size="lg"
              className="bg-white text-indigo-700 shadow-lg shadow-indigo-950/40 hover:bg-indigo-50 hover:text-indigo-800"
            >
              <Link to="/intro/tutor" data-testid="home-tutor-cta">
                <span className="mr-1.5 text-base leading-none">📞</span>
                실시간 음성 대화 체험하기
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Link
              to="/intro"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-white/15"
            >
              📄 학원 관계자용 소개서
            </Link>
          </div>

          <p className="mt-3 text-[11px] text-slate-400">
            학생·학부모는 우리 학원 공개 홈페이지 메인에서도 같은 튜터를 만납니다.
          </p>
        </div>

        {/* ── 오른쪽: 사람 선생님 미리보기 카드 ── */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="absolute -inset-2 rounded-[28px] bg-gradient-to-br from-violet-500/30 via-indigo-500/20 to-transparent blur-xl" />
          <Link
            to="/intro/tutor"
            className="group relative block overflow-hidden rounded-[24px] border border-white/15 bg-slate-900/70 p-4 backdrop-blur transition hover:border-white/30"
            aria-label="사람 선생님 AI 실시간 영어 대화 체험하기"
          >
            <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white/90 backdrop-blur">
              🎙️ 실시간 음성
            </span>

            <div className="flex gap-3 sm:gap-4">
              {/* 사람 선생님 사진 — 세로 비율 그대로 살려 얼굴이 잘리지 않게 */}
              <div className="relative w-[124px] shrink-0 sm:w-[150px]">
                <img
                  src={photo}
                  alt="사람 선생님 AI 튜터 Ava"
                  className="h-[168px] w-full rounded-[16px] object-cover object-top sm:h-[196px]"
                  loading="lazy"
                />
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2 py-0.5 text-[9.5px] font-bold text-white shadow">
                  <Volume2 className="h-2.5 w-2.5" />
                  말하는 중
                </span>
              </div>

              {/* 대화 말풍선 미리보기 — 우하단 고정 AI 버튼이 말풍선을 가리지 않도록 오른쪽 여백 확보 */}
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 pr-3 lg:pr-12">
                <div className="max-w-full rounded-2xl rounded-bl-md bg-white px-2.5 py-1.5 text-[11px] font-medium leading-snug text-slate-800 shadow">
                  Hi! What did you do today? 😊
                </div>
                <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-md bg-indigo-500 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white shadow">
                  I go to academy today!
                </div>
                <div className="max-w-full rounded-2xl rounded-bl-md bg-white px-2.5 py-1.5 text-[11px] leading-snug text-slate-800 shadow">
                  <b className="font-bold text-emerald-600">I went</b> to academy today. 아주 좋아요!
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold text-white">Ava · 원어민 영어 선생님</p>
                <p className="truncate text-[10px] text-slate-300">영어로 말을 걸어 보세요</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[10.5px] font-bold text-indigo-700 transition group-hover:bg-indigo-50">
                체험 <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
