import React from 'react';
import { CheckCircle2, Globe2, PlusCircle, Sparkles, Trophy } from 'lucide-react';

/**
 * WorldModelsSection — 「왜 지금 '게임 학습'일까요? 세계가 이미 검증한 4가지 모델」
 *
 *  · 타사 로고·이미지·화면 캡처는 하나도 쓰지 않는다(상표권 문제 0건) — 글자 비교 카드만.
 *  · 검증 문구는 공개된 서비스 소개와 GeoGuessr 월드 챔피언십 공식 기록(2023~2027)만 사용.
 *  · 표기는 에듀스포츠(EduSports)로 통일.
 */

const MODELS = [
  {
    no: '01',
    name: '듀오링고',
    en: 'Duolingo',
    verified: '하루 5분, 게임처럼 반복하는 학습',
    added: '혼자만이 아닌 우리 학원 반 · 선생님 관리와 연동',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    bar: 'bg-emerald-500',
  },
  {
    no: '02',
    name: '카훗',
    en: 'Kahoot',
    verified: '링크 · 코드로 바로 들어와 퀴즈 대결',
    added: '단순 퀴즈를 넘어 3:3 에듀스포츠 팀전 + 자동 중계',
    tone: 'bg-violet-50 text-violet-700 ring-violet-100',
    bar: 'bg-violet-500',
  },
  {
    no: '03',
    name: '스크립스 스펠링 비',
    en: 'Spelling Bee',
    verified: '듣고 철자 맞추는 전통 학습 대회',
    added: '영어 + 한국어 자모 스펠링 비 + 24시간 AI 훈련',
    tone: 'bg-amber-50 text-amber-700 ring-amber-100',
    bar: 'bg-amber-500',
  },
  {
    no: '04',
    name: '지오게서',
    en: 'GeoGuessr',
    verified: '단순 웹 게임이 세계 챔피언십으로 성장',
    facts: [
      '2023~2024 스톡홀름 월드컵 (2024 결승 · 노벨상 연회장 블루홀)',
      '2025 코펜하겐 · 상금 $109,433',
      '2026 베를린 · 상금 $105,427',
      '2027 암스테르담 개최 예정',
    ],
    added: '지리 대신 영어 · 한국어 실력으로 겨루는 글로벌 리그',
    tone: 'bg-sky-50 text-sky-700 ring-sky-100',
    bar: 'bg-sky-500',
  },
];

export default function WorldModelsSection({ compact = false }) {
  const pad = compact ? 'py-10 sm:py-12' : 'py-12 sm:py-16';
  return (
    <section
      id="world-models"
      data-testid="world-models"
      className="scroll-mt-16 border-b border-slate-100 bg-slate-50/70"
    >
      <div className={`mx-auto max-w-5xl px-4 sm:px-6 ${pad}`}>
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-500">WHY GAME LEARNING</p>
          <h2 className="mt-2 text-[23px] font-extrabold leading-snug tracking-tight text-slate-900 sm:text-[30px]">
            왜 지금 &lsquo;게임 학습&rsquo;일까요?
            <br />
            <span className="text-indigo-600">세계가 이미 검증한 4가지 모델</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[13.5px] leading-relaxed text-slate-600 sm:text-[15px]">
            이미 세계가 아는 4가지를 한 표로 정리했습니다.
            <br className="hidden sm:block" /> 플레이온 · 배틀링고는 여기에 <b className="text-slate-900">우리 학원 · 한국어</b>를 더했습니다.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4">
          {MODELS.map((m) => (
            <article
              key={m.en}
              data-testid={`world-model-${m.en.toLowerCase()}`}
              className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <span className={`absolute inset-x-0 top-0 h-1 ${m.bar}`} />
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[12px] font-black ring-1 ring-inset ${m.tone}`}
                >
                  {m.no}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[19px]">
                    {m.name}
                  </h3>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{m.en}</p>
                </div>
              </div>

              <div className="mt-3.5 rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-inset ring-slate-100">
                <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  이미 검증된 방식
                </p>
                <p className="mt-1 text-[13.5px] font-bold leading-relaxed text-slate-700 sm:text-[14px]">{m.verified}</p>
                {m.facts ? (
                  <ul className="mt-2 space-y-1 border-t border-dashed border-slate-200 pt-2">
                    {m.facts.map((f) => (
                      <li key={f} className="flex gap-1.5 text-[11.5px] font-medium leading-snug text-slate-500">
                        <Trophy className="mt-0.5 h-3 w-3 shrink-0 text-sky-500" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div className="mt-2 flex-1 rounded-xl bg-indigo-50/80 px-3.5 py-3 ring-1 ring-inset ring-indigo-100">
                <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-500">
                  <PlusCircle className="h-3.5 w-3.5" />
                  플레이온 · 배틀링고가 더한 것
                </p>
                <p className="mt-1 text-[14px] font-extrabold leading-relaxed text-indigo-900 sm:text-[14.5px]">{m.added}</p>
              </div>
            </article>
          ))}
        </div>

        {/* 한 줄 핵심 메시지 */}
        <div className="mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-violet-900 px-5 py-5 text-center text-white shadow-lg sm:px-8 sm:py-6">
          <p className="mx-auto flex max-w-2xl flex-col items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10.5px] font-bold text-indigo-100">
              <Globe2 className="h-3.5 w-3.5" /> 에듀스포츠 · EduSports
            </span>
            <span className="text-[15px] font-extrabold leading-relaxed sm:text-[18px]">
              지도 맞추는 웹 게임도 세계 챔피언십이 됩니다.
              <br />
              전 세계인이 매일 쓰는 영어 · 한국어 실력이면
              <br className="sm:hidden" /> 더 큰 에듀스포츠 무대가 열립니다.
            </span>
          </p>
        </div>

        <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[11px] leading-relaxed text-slate-400">
          <Sparkles className="h-3.5 w-3.5" />
          타사 로고 · 이미지 · 화면 캡처는 사용하지 않았습니다. 공개된 서비스 소개와 공식 대회 기록만 비교한 표입니다.
        </p>
      </div>
    </section>
  );
}
