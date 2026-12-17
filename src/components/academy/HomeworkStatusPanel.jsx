import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  CheckCircle2, Circle, ClipboardCopy, Mail, Filter, ChevronDown, ChevronRight, AlertTriangle, BookOpen, Gamepad2, Target,
} from 'lucide-react';

/**
 * HomeworkStatusPanel — 원장 화면 '숙제 완료 / 미완료 명단'
 *
 * 학생별로 세 가지만 딱 나눠 보여 준다.
 *   ① 웹진 예습(이해 확인 3문제)  ② 이번 주 맞춤 숙제(3개)  ③ 주 3회 / 60분 학습
 * → 미완료 학생만 추려 안내 문구를 복사하거나 메일로 보낼 수 있다.
 *
 * 데이터는 korean_listAcademyProgress 가 학생 줄마다 넣어 주는 `homework`·`week` 를 그대로 쓴다.
 * (서버가 학습 기록 KoreanStudyLog 를 세어 만든 값 — 화면에서 다시 계산하지 않는다.)
 */

function stateChip(done, doneLabel = '완료', todoLabel = '미완료') {
  return done
    ? { label: doneLabel, className: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 }
    : { label: todoLabel, className: 'bg-rose-50 text-rose-700 border-rose-200', icon: Circle };
}

function shortDate(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return '';
  }
}

export default function HomeworkStatusPanel({ students = [], accent = '#B4232A', academyName = '학원' }) {
  const { toast } = useToast();
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const [openId, setOpenId] = useState(null);

  const rows = useMemo(() => students.map((s) => {
    const hw = s.homework || {};
    const prepDone = !!hw.prep?.done;
    const tasksDone = Number(hw.tasks?.done) || 0;
    const tasksTotal = Number(hw.tasks?.total) || 3;
    const tasksAll = tasksDone >= tasksTotal;
    const weekOk = !s.week?.red && (Number(s.week?.achievedDays) || 0) >= 3 && (Number(s.week?.totalMinutes) || 0) >= 60;
    const complete = prepDone && tasksAll && weekOk;
    return { ...s, prepDone, tasksDone, tasksTotal, tasksAll, weekOk, complete };
  }), [students]);

  const incomplete = rows.filter((r) => !r.complete);
  const shown = incompleteOnly ? incomplete : rows;

  function buildMessage(list) {
    if (!list.length) return '';
    const lines = list.map((r) => {
      const miss = [];
      if (!r.prepDone) miss.push('웹진 예습(3문제)');
      if (!r.tasksAll) miss.push(`맞춤 숙제 ${r.tasksTotal - r.tasksDone}개`);
      if (!r.weekOk) miss.push(`주 3회/60분(현재 ${r.week?.achievedDays || 0}회/${r.week?.totalMinutes || 0}분)`);
      return `· ${r.student_name}${r.class_name ? ` (${r.class_name})` : ''} — ${miss.join(', ')}`;
    });
    return [
      `[${academyName}] 이번 주 숙제 안내`,
      `아직 끝나지 않은 학생은 ${list.length}명입니다.`,
      '',
      ...lines,
      '',
      '학생 화면의 [한국어 6단계]에서 웹진 예습 → 맞춤 숙제 순서로 하면 됩니다.',
      '궁금한 점은 학원으로 연락 주세요.',
    ].join('\n');
  }

  async function copyMessage() {
    const text = buildMessage(incompleteOnly ? incomplete : incomplete);
    if (!text) {
      toast({ title: '미완료 학생이 없습니다.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `미완료 ${incomplete.length}명 안내 문구를 복사했습니다.`, description: '카톡·문자에 그대로 붙여 넣으세요.' });
    } catch (e) {
      toast({ variant: 'destructive', title: '복사하지 못했습니다.', description: '미완료만 보기로 추린 뒤 직접 선택해 주세요.' });
    }
  }

  function mailMessage() {
    const text = buildMessage(incomplete);
    if (!text) {
      toast({ title: '미완료 학생이 없습니다.' });
      return;
    }
    const subject = encodeURIComponent(`[${academyName}] 이번 주 숙제 미완료 ${incomplete.length}명`);
    const body = encodeURIComponent(text);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  if (!rows.length) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-slate-400">
          아직 학습 기록이 있는 학생이 없습니다. 학생이 [한국어 6단계]에서 웹진을 읽으면 여기에 표시됩니다.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="homework-status-panel">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Target className="h-4 w-4" style={{ color: accent }} /> 숙제 완료 / 미완료 명단
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              전체 {rows.length}명 · 완료 <b className="text-emerald-600">{rows.length - incomplete.length}명</b> · 미완료{' '}
              <b className="text-rose-600" data-testid="homework-incomplete-count">{incomplete.length}명</b>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant={incompleteOnly ? 'default' : 'outline'} onClick={() => setIncompleteOnly((v) => !v)} data-testid="homework-filter-incomplete">
              <Filter className="mr-1 h-3.5 w-3.5" /> 미완료만 보기
            </Button>
            <Button size="sm" variant="outline" onClick={copyMessage} data-testid="homework-copy">
              <ClipboardCopy className="mr-1 h-3.5 w-3.5" /> 안내 문구 복사
            </Button>
            <Button size="sm" variant="outline" onClick={mailMessage} data-testid="homework-mail">
              <Mail className="mr-1 h-3.5 w-3.5" /> 메일로 보내기
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-[11px] font-semibold text-slate-500">
                <th className="px-4 py-2.5">학생</th>
                <th className="px-2 py-2.5 text-center">웹진 예습 (3문제)</th>
                <th className="px-2 py-2.5 text-center">맞춤 숙제</th>
                <th className="px-2 py-2.5 text-center">주 3회 / 60분</th>
                <th className="px-2 py-2.5 text-center">전체</th>
                <th className="px-4 py-2.5 text-center">이력</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const prep = stateChip(r.prepDone, '완료', '미완료');
                const tasks = stateChip(r.tasksAll, `${r.tasksDone}/${r.tasksTotal}`, `${r.tasksDone}/${r.tasksTotal}`);
                const week = stateChip(r.weekOk, '달성', '미달성');
                const open = openId === r.student_id;
                return (
                  <React.Fragment key={r.student_id}>
                    <tr className="border-b border-slate-50 last:border-0" data-testid={`homework-row-${r.student_id}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-900">{r.student_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {[r.level_label, r.class_name].filter(Boolean).join(' · ') || '반 미배정'}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold ${prep.className}`}>
                          <prep.icon className="h-3 w-3" /> {prep.label}
                        </span>
                        {r.homework?.prep?.unit_title ? (
                          <p className="mt-1 max-w-[150px] truncate text-[10px] text-slate-400" title={r.homework.prep.unit_title}>
                            {r.homework.prep.unit_title}
                          </p>
                        ) : r.homework?.prep?.any ? <p className="mt-1 text-[10px] text-amber-600">점수 낮음</p> : null}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold ${tasks.className}`}>
                          <tasks.icon className="h-3 w-3" /> {tasks.label}
                        </span>
                        <div className="mx-auto mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full" style={{ width: `${Math.round((r.tasksDone / Math.max(1, r.tasksTotal)) * 100)}%`, backgroundColor: accent }} />
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold ${week.className}`}>
                          <week.icon className="h-3 w-3" /> {week.label}
                        </span>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {r.week?.achievedDays || 0}/3회 · {r.week?.totalMinutes || 0}/60분
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {r.complete ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white">
                            <CheckCircle2 className="h-3 w-3" /> 모두 완료
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> 남음
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : r.student_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                          data-testid={`homework-history-${r.student_id}`}
                        >
                          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />} 보기
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-b border-slate-50 bg-slate-50/60">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <p className="text-[11px] font-bold text-slate-600">이번 주 남은 숙제</p>
                              <ul className="mt-1 space-y-1">
                                {(r.homework?.tasks?.items || []).map((t) => (
                                  <li key={t.id} className="flex items-center gap-1.5 text-[11px]">
                                    {t.done ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <Circle className="h-3 w-3 text-slate-300" />}
                                    <span className={t.done ? 'text-slate-400 line-through' : 'text-slate-700'}>{t.title}</span>
                                    {t.score ? <span className="text-slate-400">· {t.score}점</span> : null}
                                  </li>
                                ))}
                                {(r.homework?.tasks?.items || []).length === 0 && (
                                  <li className="text-[11px] text-slate-400">맞춤 숙제는 학생이 레벨 테스트를 마치면 자동으로 정해집니다.</li>
                                )}
                              </ul>
                              <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-400">
                                <BookOpen className="h-3 w-3" /> 웹진 예습은 이해 확인 3문제 중 2문제 이상이면 완료로 봅니다.
                                <Gamepad2 className="ml-1 h-3 w-3" /> 게임·수업 대결 점수도 이력에 함께 쌓입니다.
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] font-bold text-slate-600">최근 학습 이력</p>
                              <ul className="mt-1 space-y-1">
                                {(r.homework?.recent || []).map((l, i) => (
                                  <li key={`${l.date}-${l.kind}-${i}`} className="flex items-center gap-1.5 text-[11px] text-slate-600">
                                    <span className="w-10 shrink-0 text-slate-400">{String(l.date).slice(5)}</span>
                                    <span className="font-semibold">{l.label}</span>
                                    <span className="min-w-0 flex-1 truncate text-slate-500">{l.title}</span>
                                    <span className="text-slate-400">{l.minutes}분</span>
                                    {l.score ? <span className="text-slate-400">{l.score}점</span> : null}
                                  </li>
                                ))}
                                {(r.homework?.recent || []).length === 0 && (
                                  <li className="text-[11px] text-slate-400">이번 주 기록이 아직 없습니다.</li>
                                )}
                              </ul>
                              {r.last_at && (
                                <p className="mt-2 text-[10px] text-slate-400">마지막 학습 {shortDate(r.last_at)}</p>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-emerald-600">
                    이번 주 숙제를 모두 마친 학생만 있습니다. 🎉
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-4 pb-3 pt-1 text-[11px] text-slate-400">
          서버에 쌓인 학습 기록(KoreanStudyLog)으로 계산합니다. 학생이 웹진·게임·약점 연습을 하면 바로 반영됩니다.
        </p>
      </CardContent>
    </Card>
  );
}
