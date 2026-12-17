import React from 'react';
import { BookOpen } from 'lucide-react';
import { KOREAN_LEVELS, koreanCurriculum } from '@/data/koreanWebzine.js';
import { cn } from '@/lib/utils';

/**
 * KoreanWebzineSteps — 원장·본사 화면의 "카드형 웹진 10단계 진도" 표
 *
 * 성헌님 지시(2026-12-18): 초보 1~5 · 중급 1~5 열 단계를 학생별로 한눈에.
 *  · 값은 서버 집계(buildAcademyProgress → student.webzine)에서 온다.
 *  · 웹진 이해 확인 3문제를 통과한 단계가 ✓ 로 칠해지고, 지금 단계가 강조된다.
 */
export default function KoreanWebzineSteps({ students = [], accent = '#B4232A', title = '카드형 웹진 10단계 진도', testId = 'korean-webzine-steps' }) {
  const curriculum = koreanCurriculum();
  const levels = [
    { id: 'beginner', label: '초급반', steps: curriculum.filter((s) => s.level === 'beginner') },
    { id: 'intermediate', label: '중급반', steps: curriculum.filter((s) => s.level === 'intermediate') },
  ];
  const rows = students.filter((s) => (s.webzine?.total || 0) > 0);
  const avg = rows.length ? Math.round((rows.reduce((sum, s) => sum + (s.webzine?.done_count || 0), 0) / rows.length) * 10) / 10 : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <BookOpen className="h-4 w-4" style={{ color: accent }} /> {title}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            초보 1~5 · 중급 1~5 — 웹진 이해 확인 3문제를 통과하면 ✓ 로 칠해집니다. (주 1회 수업 대결방도 이 단계로 열립니다)
          </p>
        </div>
        <p className="text-[11px] font-bold text-slate-400">평균 {avg} / 10단계 · {rows.length}명</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm" data-testid={`${testId}-table`}>
          <thead>
            <tr className="border-b border-slate-100 text-[10.5px] font-semibold text-slate-500">
              <th className="px-4 py-2 text-left">학생</th>
              <th className="px-2 py-2 text-center">반</th>
              {levels.map((lv) => (
                <th key={lv.id} className="px-2 py-2 text-center">
                  <span className={lv.id === 'beginner' ? 'text-cyan-700' : 'text-rose-700'}>{lv.label}</span>
                  <span className="ml-1 font-normal text-slate-400">{lv.steps.length}단계</span>
                </th>
              ))}
              <th className="px-2 py-2 text-center">지금 단계</th>
              <th className="px-2 py-2 text-center">이번 주</th>
              <th className="px-2 py-2 text-center">아바타 5분</th>
              <th className="px-2 py-2 text-center">상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-400">
                  아직 웹진을 시작한 학생이 없습니다. 학생 화면 <b>#/a/koreanclick/korean</b> 의 [오늘의 학습]에서 단원 하나를 읽으면 여기에 바로 표시됩니다.
                </td>
              </tr>
            ) : rows.map((s) => {
              const web = s.webzine || {};
              const currentId = web.current_id || '';
              return (
                <tr key={s.student_id} className="border-b border-slate-50 last:border-0" data-testid={`${testId}-row-${s.student_id}`}>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-slate-900">{s.student_name}</p>
                    <p className="text-[10.5px] text-slate-400">{[s.level_label, s.student_number, s.class_name].filter(Boolean).join(' · ')}</p>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    {s.level_label
                      ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{s.level_label}</span>
                      : <span className="text-[10px] text-slate-300">-</span>}
                  </td>
                  {levels.map((lv) => (
                    <td key={lv.id} className="px-2 py-2.5">
                      <div className="flex items-center justify-center gap-1">
                        {lv.steps.map((step) => {
                          const done = web.steps?.find((x) => x.id === step.id)?.done;
                          const current = currentId === step.id;
                          return (
                            <span
                              key={step.id}
                              title={`${step.step} · ${step.title}${done ? ' (완료)' : ''}`}
                              data-testid={`${testId}-chip-${s.student_id}-${step.id}`}
                              data-done={done ? 'true' : 'false'}
                              className={cn(
                                'inline-flex h-6 min-w-[34px] items-center justify-center rounded-md px-1 text-[9.5px] font-black',
                                done ? 'bg-emerald-50 text-emerald-700' : current ? 'text-white' : 'bg-slate-100 text-slate-400',
                              )}
                              style={current && !done ? { backgroundColor: accent } : undefined}
                            >
                              {done ? '✓' : ''}{step.no}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                  ))}
                  <td className="px-2 py-2.5 text-center">
                    {currentId ? (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: `${accent}14`, color: accent }}>
                        {web.current_step}
                      </span>
                    ) : <span className="text-[10px] font-bold text-emerald-600">10단계 완료</span>}
                    <p className="mt-0.5 text-[9.5px] text-slate-400">{web.done_count || 0}/10단계</p>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <p className="text-[11px] font-bold text-slate-700">주 {s.week?.achievedDays || 0}/3</p>
                    <p className="text-[10px] text-slate-400">{s.week?.totalMinutes || 0}/60분</p>
                  </td>
                  <td className="px-2 py-2.5 text-center" data-testid={`${testId}-avatar-${s.student_id}`}>
                    {s.avatar?.done
                      ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700" data-done="true">🎙️ 🟢 {s.avatar.minutes}분</span>
                      : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-400" data-done="false">🎙️ ⚪ 미완료</span>}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    {s.status === 'red'
                      ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">🔴 미달성</span>
                      : s.status === 'ok'
                        ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">🟢 달성</span>
                        : <span className="text-[10px] text-slate-300">-</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="border-t border-slate-100 px-4 py-2 text-[10.5px] leading-relaxed text-slate-400">
        {KOREAN_LEVELS.beginner.label} {KOREAN_LEVELS.beginner.slot} · {KOREAN_LEVELS.intermediate.label} {KOREAN_LEVELS.intermediate.slot}
        {' '}— 수업 전에 학생들이 멈춘 단계(강조된 칸)만 3분 짚어 주세요.
        {' '}🎙️ 아바타 5분 = 하나 쌤과 주 1회 말하기(초급 5문장 자기소개 · 중급 5분 대화).
      </p>
    </div>
  );
}
