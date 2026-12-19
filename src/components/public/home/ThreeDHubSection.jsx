import React from "react";
import { Globe2 } from "lucide-react";

/**
 * ThreeDHubSection — 플레이온(본사) 메인의 'PLAY ON 3D 메타버스 허브' 배너.
 * 독도 글로벌 체험관 · 말문클릭 3D · 영고학원 3D · 한겨레중 반탈출을 한곳에서 여는 허브로 새 탭 이동.
 */
const HUB_URL = "https://henry88587113-tech.github.io/playon-3d/";

const VENUES = [
  "🇰🇷 독도 글로벌 체험관",
  "☕ 말문클릭 3D",
  "🏫 영고학원 3D",
  "🏫 한겨레중 반탈출",
];

export default function ThreeDHubSection() {
  return (
    <section
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      data-testid="home-3d-hub-section"
    >
      <div className="grid overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-sky-50 via-indigo-50/70 to-violet-50 shadow-lg shadow-indigo-500/10 lg:grid-cols-[1fr_1.05fr]">
        {/* 왼쪽: 카피 + 버튼 */}
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm">
            <Globe2 className="h-3.5 w-3.5" /> NEW · 3D METAVERSE
          </span>
          <h2 className="mt-3 break-keep text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            PLAY ON 3D 메타버스 허브
          </h2>
          <p className="mt-2 break-keep text-[13.5px] leading-relaxed text-slate-600 sm:text-[15px]">
            독도 글로벌 체험관 · 말문클릭 3D · 영고학원 3D · 한겨레중 반탈출까지 —
            설치 없이 웹에서 바로 즐기는 3D 체험관을 한곳에서 열어 보세요.
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {VENUES.map((v) => (
              <span
                key={v}
                className="inline-flex items-center rounded-full border border-indigo-100 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-indigo-700"
              >
                {v}
              </span>
            ))}
          </div>

          <div className="mt-6">
            <a
              href={HUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="home-3d-hub-cta"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-[13.5px] font-extrabold text-white shadow-md shadow-indigo-300 transition hover:-translate-y-0.5 hover:brightness-105"
            >
              🌍 PLAY ON 3D 열기 →
            </a>
          </div>
        </div>

        {/* 오른쪽: 실제 3D 체험관 캡처(독도·카페·영고학원) */}
        <div className="relative min-h-[220px] sm:min-h-[280px] lg:min-h-[340px]">
          <img
            src={`${import.meta.env.BASE_URL}3d/playon-3d-hub.jpg`}
            alt="PLAY ON 3D 메타버스 허브 — 독도 글로벌 체험관·말문클릭 3D·영고학원 3D 체험관 카드"
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            draggable="false"
          />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-[10.5px] font-black text-white shadow">
            <span className="h-1.5 w-1.5 rounded-full bg-white" /> LIVE
          </span>
        </div>
      </div>
    </section>
  );
}
