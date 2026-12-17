import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Mail, Send, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * KoreanRedAlertPanel — 🔴 미달성(주 3회·60분) 학생 안내 패널 (원장·강사용)
 *
 * 성헌님 지시(2026-12-17): "미달성 학생은 빨간불 경고로 필터링·표시 + 안내 문구 원클릭 복사/메일".
 *  · 학생별 이번 주 3회·60분 달성을 한 줄로 보여 주고
 *  · 안내 문구를 그대로 복사하거나 메일 쓰기(받는 사람은 원장이 고름)로 넘긴다.
 */
export function buildRedAlertText(students, academyName = '코리언클릭 국제교육원') {
  const red = (students || []).filter((s) => s.status === 'red');
  if (!red.length) return `${academyName} — 이번 주 미달성 학생이 없습니다. 모두 주 3회·60분을 채웠습니다.`;
  const lines = red.map((s, i) => `${i + 1}. ${s.student_name}${s.level_label ? ` (${s.level_label})` : ''} — 주 ${s.week?.achievedDays || 0}/3회 · ${s.week?.totalMinutes || 0}/60분`);
  return [
    `[${academyName}] 이번 주 예습·복습 미달성 안내`,
    '',
    '아래 학생은 이번 주 예습·복습(주 3회·60분) 기준에 아직 도달하지 않았습니다.',
    '앱 웹진 교재에서 단원 하나를 읽고 이해 확인 3문제를 통과하면 그날 달성으로 바뀝니다.',
    '',
    ...lines,
    '',
    '수업 전까지 웹진 단원 하나씩만 마칠 수 있게 안내해 주세요.',
  ].join('\n');
}

export default function KoreanRedAlertPanel({ students, academyName = '코리언클릭 국제교육원', accent = '#B4232A', onFilterRed }) {
  const [copied, setCopied] = useState(false);
  const tracked = useMemo(() => (students || []).filter((s) => s.tracked !== false), [students]);
  const red = useMemo(() => tracked.filter((s) => s.status === 'red'), [tracked]);
  const message = useMemo(() => buildRedAlertText(students, academyName), [students, academyName]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const mailto = `mailto:?subject=${encodeURIComponent(`[${academyName}] 이번 주 예습·복습 미달성 안내`)}&body=${encodeURIComponent(message)}`;

  return (
    <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm" data-testid="korean-red-alert">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-700">
            <AlertTriangle className="h-4 w-4" /> 🔴 이번 주 미달성 {red.length}명
            <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500">추적 {tracked.length}명</span>
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-rose-700/80">
            기준: 주 3회(하루 10분 이상) + 주 60분. 미완료는 원장·강사 화면에 계속 남습니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={copy}
            data-testid="korean-red-copy"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-[11px] font-bold text-slate-700 shadow-sm"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {copied ? '복사됨' : '안내 문구 복사'}
          </button>
          <a
            href={mailto}
            data-testid="korean-red-mail"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold text-white shadow-sm"
            style={{ backgroundColor: accent }}
          >
            <Mail className="h-3.5 w-3.5" /> 메일로 보내기
          </a>
          {onFilterRed ? (
            <button type="button" onClick={onFilterRed} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-[11px] font-bold text-rose-700">
              <Send className="h-3.5 w-3.5" /> 미달성만 보기
            </button>
          ) : null}
        </div>
      </div>

      {red.length ? (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2" data-testid="korean-red-list">
          {red.slice(0, 12).map((s) => (
            <li key={s.student_id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5">
              <span className="min-w-0 truncate text-[11px] font-bold text-slate-800">
                {s.student_name}
                {s.level_label ? <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-500">{s.level_label}</span> : null}
              </span>
              <span className={cn('shrink-0 text-[10px] font-bold', 'text-rose-600')}>
                주 {s.week?.achievedDays || 0}/3 · {s.week?.totalMinutes || 0}분
              </span>
            </li>
          ))}
          {red.length > 12 ? <li className="px-2.5 py-1.5 text-[10px] text-slate-500"><Users className="mr-1 inline h-3 w-3" />외 {red.length - 12}명</li> : null}
        </ul>
      ) : (
        <p className="mt-2 rounded-lg bg-white px-3 py-2 text-[11px] font-semibold text-emerald-700">🟢 지금은 미달성 학생이 없습니다.</p>
      )}
    </section>
  );
}
