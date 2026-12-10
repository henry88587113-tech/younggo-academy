import React from 'react';
import { Loader2, Users } from 'lucide-react';
import { sourceLabel, formatUsedAt } from '@/lib/tutorUsageLog';

/**
 * TutorUsageTable — AI 튜터 이용 이력 표 (본사 · 원장님 화면 공용).
 * 모바일 390px 에서는 표만 가로 스크롤되고 페이지 자체는 넘치지 않는다.
 */
export default function TutorUsageTable({
  rows = [],
  loading = false,
  showAcademy = true,
  emptyText = '아직 AI 튜터를 사용한 기록이 없습니다.',
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14">
        <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center">
        <Users className="mx-auto h-8 w-8 text-slate-200" />
        <p className="mt-2 text-sm font-semibold text-slate-500">{emptyText}</p>
        <p className="mt-1 text-[11.5px] text-slate-400">
          공개 체험(#/intro/tutor)·가맹점 홈페이지·학생 화면에서 대화하면 여기에 바로 쌓입니다.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left" data-testid="tutor-usage-table">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2.5">이름</th>
              <th className="px-4 py-2.5">이메일</th>
              <th className="px-4 py-2.5">구분</th>
              {showAcademy ? <th className="px-4 py-2.5">학원 · 출처</th> : null}
              <th className="px-4 py-2.5 text-right">대화 횟수</th>
              <th className="px-4 py-2.5 text-right">오늘</th>
              <th className="px-4 py-2.5">마지막 이용</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id || `${r.user_email}-${r.academy_code}-${r.last_used_at}`}
                className="border-t border-slate-100 text-[12.5px] text-slate-700"
              >
                <td className="px-4 py-2.5 font-semibold text-slate-900">
                  {r.user_name || '체험 방문자'}
                  {r.__local ? (
                    <span className="ml-1.5 rounded bg-amber-50 px-1 py-0.5 text-[9.5px] font-semibold text-amber-700">
                      이 브라우저
                    </span>
                  ) : null}
                </td>
                <td className="max-w-[190px] truncate px-4 py-2.5 text-slate-500">{r.user_email || '-'}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={
                      r.source_type === 'student'
                        ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700'
                        : r.source_type === 'hq_guest'
                          ? 'rounded-full bg-violet-50 px-2 py-0.5 text-[10.5px] font-bold text-violet-700'
                          : 'rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700'
                    }
                  >
                    {sourceLabel(r.source_type)}
                  </span>
                </td>
                {showAcademy ? (
                  <td className="max-w-[190px] truncate px-4 py-2.5 text-slate-600">
                    {r.academy_name || '-'}
                    {r.academy_code ? <span className="ml-1 font-mono text-[10.5px] text-slate-400">{r.academy_code}</span> : null}
                  </td>
                ) : null}
                <td className="px-4 py-2.5 text-right font-bold text-slate-900">{Number(r.turns_count || 0)}회</td>
                <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.day_turns || 0)}회</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{formatUsedAt(r.last_used_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
