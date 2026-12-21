import React from 'react';
import { Gamepad2, CheckCircle2, Clock3, CalendarCheck, Heart, Sparkles } from 'lucide-react';

/**
 * ParentReportCard — 학부모 주간/월간 학습 리포트 카드 (원장 미리보기 · 학부모 공개 화면 공용)
 *
 * 초등학생도 한눈에 읽히는 큰 숫자 · 짧은 한국어 · 부드러운 색.
 * 개인정보(학부모 전화·이메일 등)는 절대 넣지 않는다.
 */
function clampPercent(v) {
  const n = Number(v) || 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function StatTile({ icon: Icon, label, value, tone }) {
  return (
    <div className={`rounded-2xl border px-3.5 py-3 ${tone}`}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold opacity-80">
        <Icon className="w-3.5 h-3.5" />
        {label}
      </div>
      <p className="mt-1 text-xl font-extrabold leading-tight">{value}</p>
    </div>
  );
}

export default function ParentReportCard({ report, testId = 'parent-report-card' }) {
  if (!report) return null;
  const s = report.stats || {};
  const color = /^#[0-9a-fA-F]{6}$/.test(String(report.academy_color || '')) ? report.academy_color : '#2563EB';
  const isMonthly = report.period_type === 'monthly';
  const accuracy = clampPercent(s.accuracy);
  const games = Array.isArray(s.games) ? s.games : [];
  const weak = Array.isArray(s.weak_areas) ? s.weak_areas : [];
  const hasStudy = (s.games_played || 0) > 0;

  return (
    <div
      data-testid={testId}
      className="rounded-3xl bg-white border border-slate-200 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] overflow-hidden"
    >
      {/* 머리 — 학원 이름 · 학생 이름 · 기간 */}
      <div
        className="px-5 py-5 text-white"
        style={{ background: `linear-gradient(135deg, ${color} 0%, ${color}cc 100%)` }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-semibold opacity-95 truncate">{report.academy_name || '학원'}</p>
          <span className="shrink-0 rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-bold">
            {isMonthly ? '월간 학습 리포트' : '주간 학습 리포트'}
          </span>
        </div>
        <p className="mt-2 text-2xl font-extrabold leading-tight break-keep">
          {report.student_name || '학생'} <span className="text-base font-bold opacity-90">학생</span>
        </p>
        <p className="mt-1 text-[13px] opacity-90 break-keep">
          {report.class_name ? `${report.class_name} · ` : ''}
          {report.period_label}
        </p>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* 정답률 — 가장 큰 숫자 */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold text-slate-500">이번 기간 정답률</p>
              <p className="text-4xl font-extrabold leading-none text-slate-900 mt-1" data-testid="report-accuracy">
                {hasStudy ? `${accuracy}%` : '—'}
              </p>
            </div>
            <p className="text-[12px] text-slate-500 text-right leading-snug">
              {hasStudy ? (
                <>
                  {s.total_questions || 0}문제 중<br />
                  <b className="text-slate-700">{s.correct_count || 0}문제</b> 정답
                </>
              ) : (
                <>아직 기록이<br />없어요</>
              )}
            </p>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${hasStudy ? accuracy : 0}%`, backgroundColor: color }}
            />
          </div>
        </div>

        {/* 숫자 4개 */}
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile
            icon={Gamepad2}
            label="게임 횟수"
            value={`${s.games_played || 0}회`}
            tone="border-blue-200 bg-blue-50 text-blue-900"
          />
          <StatTile
            icon={CheckCircle2}
            label="맞힌 단어·문제"
            value={`${s.correct_count || 0}개`}
            tone="border-emerald-200 bg-emerald-50 text-emerald-900"
          />
          <StatTile
            icon={Clock3}
            label="학습 시간"
            value={`${s.study_minutes || 0}분`}
            tone="border-violet-200 bg-violet-50 text-violet-900"
          />
          <StatTile
            icon={CalendarCheck}
            label="출석한 날"
            value={`${s.attendance_days || 0}일`}
            tone="border-amber-200 bg-amber-50 text-amber-900"
          />
        </div>

        {/* 게임별 기록 */}
        {games.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-slate-700">이번 기간에 이런 게임을 했어요</h3>
            <ul className="mt-2 space-y-1.5">
              {games.slice(0, 5).map((g) => (
                <li
                  key={g.game_code || g.game_name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[13px]"
                >
                  <span className="font-semibold text-slate-800 truncate">{g.game_name}</span>
                  <span className="shrink-0 text-[12px] text-slate-500">
                    {g.plays}회 ·{' '}
                    <b className={g.accuracy >= 80 ? 'text-emerald-600' : g.accuracy >= 60 ? 'text-amber-600' : 'text-rose-600'}>
                      {clampPercent(g.accuracy)}%
                    </b>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 약한 영역 / 칭찬 */}
        {weak.length > 0 ? (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-amber-900">
              <Sparkles className="w-4 h-4" />
              조금 더 연습하면 좋아요
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-amber-900/90 break-keep">
              {weak.map((w) => `${w.game_name} (정답률 ${clampPercent(w.accuracy)}%)`).join(', ')}
              {weak.length > 1 ? '을' : '을'} 집에서 10분만 다시 해 보면 금방 좋아져요.
            </p>
          </section>
        ) : hasStudy ? (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[13px] font-semibold text-emerald-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            모든 게임을 골고루 잘하고 있어요. 아주 훌륭해요!
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[13px] text-slate-600 break-keep">
            이번 기간에는 아직 게임 학습 기록이 없어요. 학원에서 함께 시작해 봐요!
          </section>
        )}

        {/* 선생님 한마디 */}
        {report.teacher_note && (
          <section className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3" data-testid="report-teacher-note">
            <p className="flex items-center gap-1.5 text-[12px] font-bold text-slate-500">
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              선생님 한마디
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-800 whitespace-pre-wrap break-keep">
              {report.teacher_note}
            </p>
          </section>
        )}
      </div>

      <div className="border-t border-slate-100 px-5 py-3 text-center text-[11px] text-slate-400">
        PLAYON · {report.academy_name || '학원'} 학습 안내
      </div>
    </div>
  );
}
