import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Play,
  Quote,
  ShieldCheck,
  Star,
  Store,
  X,
} from 'lucide-react';
import { openFranchiseApply } from '@/lib/franchiseApply';

/**
 * StudentReviewsSection — 「실제 학생 후기 · 향상 증거」 (본사 홈 · 학원 관계자 소개서 공용)
 *
 *  · 모든 숫자는 2026-12-30 실증 증거 리포트 v1(EVIDENCE_REPORT_v1)에서 읽기 전용 조회로 확인한 값만 쓴다.
 *  · 유튜브 영상은 @KoreanClick 공개(Public) 쇼츠 3편만 — 썸네일(i.ytimg.com)만 두고, 누르면 그때 iframe 을 붙인다.
 *    (저장소 용량 증가 0MB · 초기 iframe 0개 · 비용 ₩0)
 *  · 댓글 후기는 Firestore 공개 컬렉션(readclick_reviews · kc2027_session_reviews)의 실제 문장을 그대로 쓴다.
 *    이메일·전화·주소·uid 등 개인정보는 넣지 않고, 공개 별칭만 최소 표기한다.
 */

const RESEARCH_URL = 'https://battlelingo.com/research/';
const ZENODO_URL = 'https://zenodo.org/records/25700588';

const STATS = [
  {
    big: '4,661',
    unit: '문항',
    title: '전 문항 자동 검수 · 오류 0건',
    sub: '4개 사이트 · 2026-12-30 검수',
    box: 'border-indigo-100 bg-indigo-50/60',
    num: 'text-indigo-700',
  },
  {
    big: '84.8',
    unit: '%',
    title: '누적 학습 정확도',
    sub: '497세션 · 2,114문항 · 575분',
    box: 'border-emerald-100 bg-emerald-50/60',
    num: 'text-emerald-700',
  },
  {
    big: '2,320',
    unit: '판',
    title: '두 학습자의 게임 반복',
    sub: '무미낫 1,147판 + 헤라 1,173판',
    box: 'border-violet-100 bg-violet-50/60',
    num: 'text-violet-700',
  },
  {
    big: 'Zenodo',
    unit: 'DOI',
    title: '익명 학습 데이터셋 국제 공개',
    sub: '10.5281/zenodo.25700588 · CC BY 4.0',
    box: 'border-sky-100 bg-sky-50/60',
    num: 'text-sky-700',
    href: ZENODO_URL,
  },
];

// @KoreanClick 공개 YouTube 쇼츠 — 2026-12-31 oEmbed·HTTP 200 재확인
const VIDEOS = [
  {
    id: 'M6-l_cOl3o8',
    name: '무미낫님 · 나이지리아',
    quote: '“사실 예전에는 한국어가 저에게 어려운 언어인 것 같았어요.” … “코리언클릭 덕분에 제 노력이 천천히 좋아졌어요.”',
    chips: ['게임 1,147회', '정확도 98.1%', '시험 8회 100%'],
    verify: '공개 · 2026-12-28',
  },
  {
    id: '5GazLfPxz-M',
    name: '헤라님 · 미얀마',
    quote: '“그런데 말문클릭에서 게임 하면서 한국어를 배우다가 보니, 한국어 실력이 점점 늘었어요.”',
    chips: ['게임 1,173회', '정확도 95.9%', '시험 90%'],
    verify: '공개 · 2026-12-29',
  },
  {
    id: 'nNcJaVxN1xg',
    name: 'Aye Aye Nyein님 · 미얀마 고급반',
    quote: '“처음부터 완벽하게 말하는 것은 필요 없습니다.” … “틀려도 직접 말해보고 반복해서 연습하는 것도 중요하다고 생각합니다.”',
    chips: ['게임 1,782회', '정확도 99.3%', '시험 95%'],
    verify: '공개 · 2026-12-30',
  },
];

// Firestore 공개 후기 실문장 그대로 (2026-12-31 읽기 전용 조회)
//  · readclick_reviews 5건 + kc2027_session_reviews(공유 동의 share_consent=true) 3건
const COMMENTS = [
  {
    name: '승후니',
    date: '2026-12-28',
    tag: '읽기클릭 · 읽기 훈련',
    original: '읽기연습 끝판왕이네요',
    lang: 'ko',
  },
  {
    name: '익명 학습자',
    date: '2026-12-30',
    tag: '읽기클릭 · 읽기 훈련',
    original: '와! 이거 완전 도움이 많이 될 것 같습니다 ㅎㅎ',
    lang: 'ko',
  },
  {
    name: 'Faizah O.',
    date: '2026-12-30',
    tag: '읽기클릭 · 읽기 훈련',
    original: 'I love it already! The fact that I can listen first then read after, so beautiful, fun and helpful',
    lang: 'en',
    translated: '이미 너무 좋아요! 먼저 듣고 나서 읽을 수 있다는 점이 정말 아름답고, 재미있고, 도움이 돼요.',
  },
  {
    name: '무미낫',
    date: '2026-12-30',
    tag: '읽기클릭 · 읽기 훈련',
    original: '너무 재미있고 educating예요🤗 정말 이 학습 앱을 위해 아주 기뻐요...감사합니다 우리 선생님🙏🏻🙏🏻🙇',
    lang: 'ko',
    translated: 'So fun and educational! I am so happy about this learning app... Thank you, teacher!',
  },
  {
    name: 'George S.',
    date: '2026-12-30',
    tag: '읽기클릭 · 읽기 훈련',
    original: 'First time for everyth',
    lang: 'en',
    note: '작성자가 입력한 원문 그대로',
  },
  {
    name: 'Favour E. (에디)',
    date: '2026-12-30',
    tag: '60분 수업 · Lingo Match',
    original: 'I learnt new words today',
    lang: 'en',
    translated: '오늘 새로운 단어를 배웠어요.',
  },
  {
    name: '무미낫',
    date: '2026-12-30',
    tag: '60분 수업 · Word Rain',
    original: '배우면서 너무 긴장댔어요....특히 말하기 연습을 하지만 엄청 좋아요🤭',
    lang: 'ko',
    translated: 'I was so nervous while learning... I especially like the speaking practice!',
  },
  {
    name: 'Abigail N. (안애비)',
    date: '2026-12-31',
    tag: '60분 수업 · Lingo Match',
    original: 'I like the fact that I was introduced to new vocabulary today',
    lang: 'en',
    translated: '오늘 새로운 단어를 알게 된 점이 좋았어요.',
  },
];

function Stars() {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label="별점 5점 만점에 5점">
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      ))}
      <span className="ml-1 text-[11.5px] font-extrabold text-amber-600">5.0</span>
    </span>
  );
}

export default function StudentReviewsSection({ compact = false }) {
  const [playing, setPlaying] = useState(null);
  const pad = compact ? 'py-10 sm:py-12' : 'py-12 sm:py-16';

  useEffect(() => {
    if (!playing) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setPlaying(null);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [playing]);

  const openVideo = playing ? VIDEOS.find((v) => v.id === playing) : null;

  return (
    <section
      id="student-reviews"
      data-testid="student-reviews"
      className="scroll-mt-16 border-y border-slate-100 bg-gradient-to-b from-indigo-50/40 via-white to-white"
    >
      <div className={`mx-auto max-w-5xl px-4 sm:px-6 ${pad}`}>
        {/* 제목 */}
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-500">PROOF · 실제 학생 후기</p>
          <h2 className="mt-2 text-[23px] font-extrabold leading-snug tracking-tight text-slate-900 sm:text-[30px]">
            실제 학생이 이렇게 달라졌어요
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[13.5px] leading-relaxed text-slate-600 sm:text-[15px]">
            말이 아니라 <b className="text-slate-900">영상</b>과 <b className="text-slate-900">진짜 숫자</b>,{' '}
            <b className="text-slate-900">실제 별점 후기</b>로 보여 드립니다.
          </p>
        </div>

        {/* 상단 큰 숫자 4개 */}
        <div className="mt-7 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-3 lg:grid-cols-4">
          {STATS.map((s) => {
            const Inner = (
              <>
                <p className={`flex flex-wrap items-baseline gap-1 font-black leading-none tracking-tight ${s.num}`}>
                  <span className="text-[25px] sm:text-[31px]">{s.big}</span>
                  <span className="text-[12px] sm:text-[14px]">{s.unit}</span>
                </p>
                <p className="mt-2 text-[12.5px] font-extrabold leading-snug text-slate-900 sm:text-[13.5px]">{s.title}</p>
                <p className="mt-1 break-keep text-[11px] leading-snug text-slate-500 sm:text-[11.5px]">{s.sub}</p>
              </>
            );
            return s.href ? (
              <a
                key={s.title}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="review-stat-doi"
                className={`block rounded-2xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${s.box}`}
              >
                {Inner}
                <span className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-700">
                  Zenodo에서 보기 <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            ) : (
              <div key={s.title} className={`rounded-2xl border p-3.5 sm:p-4 ${s.box}`}>
                {Inner}
              </div>
            );
          })}
        </div>

        {/* 정직한 연구 표기 */}
        <div className="mt-3 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-[12px] leading-relaxed text-amber-900 sm:text-[13px]">
          <p className="font-bold">정직하게 말씀드립니다</p>
          <p className="mt-0.5">
            위 숫자는 <b>수업 · 꾸준함 · 게임 반복</b>이 함께 만든 결과입니다. “게임만으로 향상됐다”는 뜻이 아니며,
            <b> 2027 1기 사전→사후 공식 향상폭은 아직 측정 예정</b>입니다. (사전 13건 실측 · 사후 기록 0건 → 측정 예정)
          </p>
        </div>

        {/* 1. 실제 학생 후기 영상 (YouTube facade) */}
        <div className="mt-9 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-500">REAL STUDENT VIDEOS</p>
            <h3 className="mt-1 text-[19px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
              학생이 직접 말합니다 <span className="text-[13px] font-bold text-slate-400">(YouTube 공개 쇼츠)</span>
            </h3>
          </div>
          <p className="hidden shrink-0 items-center gap-1 text-[11.5px] font-semibold text-slate-400 sm:inline-flex">
            <Play className="h-3.5 w-3.5" /> 누르면 바로 재생
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {VIDEOS.map((v) => (
            <article
              key={v.id}
              data-testid={`review-video-card-${v.id}`}
              className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-rose-200 hover:shadow-md sm:flex-col sm:p-4"
            >
              <button
                type="button"
                onClick={() => setPlaying(v.id)}
                data-testid={`review-video-play-${v.id}`}
                aria-label={`${v.name} 후기 영상 재생`}
                className="group relative w-[108px] shrink-0 overflow-hidden rounded-xl bg-slate-900 text-white ring-1 ring-black/5 sm:w-full"
                style={{ aspectRatio: '9 / 16' }}
              >
                <img
                  src={`https://i.ytimg.com/vi/${v.id}/oardefault.jpg`}
                  alt={`${v.name} 실제 후기 영상 썸네일`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0" />
                <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 shadow-lg shadow-black/30 ring-4 ring-white/30 transition group-hover:scale-110">
                  <Play className="h-5 w-5 translate-x-[1px] fill-white text-white" />
                </span>
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-white">
                  YouTube · 재생
                </span>
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-extrabold leading-tight text-slate-900 sm:text-[14.5px]">{v.name}</p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600 sm:text-[12.5px]">{v.quote}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {v.chips.map((c) => (
                    <span
                      key={c}
                      className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-bold text-rose-700 ring-1 ring-inset ring-rose-100"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
          ※ 실제 수강생이 직접 남긴 후기 영상이며, 학습 수치는 2026-12-19 기준입니다. 개별 사례이고, 게임만으로 효과가 보장되는 것은 아닙니다.
        </p>

        {/* 2. 실제 학생 댓글 리뷰 */}
        <div className="mt-10 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-600">REAL REVIEWS</p>
            <h3 className="mt-1 text-[19px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
              학생이 직접 남긴 별점 후기
            </h3>
          </div>
          <p className="hidden shrink-0 text-[11.5px] font-semibold text-slate-400 sm:block">실제 공개 후기 8건 · 원문 그대로</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COMMENTS.map((c, i) => (
            <article
              key={`${c.name}-${i}`}
              data-testid={`review-comment-${i}`}
              className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-extrabold text-slate-900">{c.name}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-400">{c.date}</p>
                </div>
                <Stars />
              </div>

              <span className="mt-2.5 inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
                {c.tag}
              </span>

              <div className="mt-3 flex-1">
                <Quote className="h-4 w-4 text-slate-300" />
                <p className="mt-1 break-words text-[13.5px] font-semibold leading-relaxed text-slate-800">{c.original}</p>
                {c.translated ? (
                  <p className="mt-2 break-words border-t border-dashed border-slate-100 pt-2 text-[12px] leading-relaxed text-slate-500">
                    {c.translated}
                  </p>
                ) : null}
                {c.note ? <p className="mt-2 text-[11px] font-medium text-slate-400">({c.note})</p> : null}
              </div>
            </article>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
          ※ 읽기클릭 공개 후기와 2027 1기 60분 수업 후기(공유 동의) 중 긍정 후기를 그대로 옮겼습니다. 이메일·전화번호·주소 등 개인정보는 표시하지 않습니다.
        </p>

        {/* 하단 버튼 2개 */}
        <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <a
            href={RESEARCH_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="reviews-cta-research"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-indigo-200 bg-white px-5 py-4 text-[14.5px] font-extrabold text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50"
          >
            <FileText className="h-4 w-4" />
            연구·데이터 근거 보기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => openFranchiseApply('reviews-cta')}
            data-testid="reviews-cta-apply"
            className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-[14.5px] font-extrabold text-white shadow-lg shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            <Store className="h-4 w-4" />
            우리 학원 도입 문의
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>
        </div>
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] font-medium text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> 개인정보 표시 0건
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400" /> 외부 YouTube 영상은 누를 때만 불러옵니다
          </span>
        </p>
      </div>

      {/* 클릭 시 YouTube iframe 재생 (facade) */}
      {playing && openVideo ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${openVideo.name} 후기 영상`}
          data-testid="review-player-modal"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setPlaying(null)}
        >
          <div className="relative w-full max-w-[380px]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPlaying(null)}
              aria-label="영상 닫기"
              data-testid="review-player-close"
              className="absolute -top-11 right-0 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-slate-800 shadow-lg"
            >
              닫기 <X className="h-4 w-4" />
            </button>
            <div
              className="overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/15"
              style={{ aspectRatio: '9 / 16', maxHeight: '78vh', margin: '0 auto', width: 'min(100%, 44vh)' }}
            >
              <iframe
                data-testid="review-video-iframe"
                src={`https://www.youtube-nocookie.com/embed/${openVideo.id}?autoplay=1&rel=0&playsinline=1`}
                title={`${openVideo.name} 실제 후기 영상`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <p className="mt-2 text-center text-[12px] font-semibold text-white/80">{openVideo.name}</p>
            <a
              href={`https://www.youtube.com/shorts/${openVideo.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 block text-center text-[11.5px] font-bold text-indigo-200 underline underline-offset-2"
            >
              YouTube에서 보기
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}
