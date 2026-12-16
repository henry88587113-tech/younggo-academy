import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Loader2, Users, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import UsageGuideButton from '@/components/help/UsageGuide';
import WrongAnswerNotebook from '@/components/games/WrongAnswerNotebook';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { listAcademyWrongNotebook, removeRemoteWrongEntry, gameTypeLabel } from '@/lib/wrongAnswerNotebook';

/**
 * AcademyWrongNotebook — 원장·선생님 화면 [📝 학생 오답노트]
 * /academy/wrong-notebook
 *
 *  · 학생이 로그인해 게임에서 틀린 문제가 학생별로 모인다(게임을 끝내면 함께 저장).
 *  · 학생마다 몇 문제를 틀렸는지, 어떤 게임에서 틀렸는지 한눈에 보고 펼쳐서 확인한다.
 *  · 학생 기기에서만 저장되는 오답노트(#/wrong-notebook)와 달리, 이 화면은 학원 서버에 남은 기록이다.
 */
export default function AcademyWrongNotebook() {
  const { academy_id, academy_name } = useCurrentAcademy();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [students, setStudents] = useState([]);
  const [openId, setOpenId] = useState('');

  const load = useCallback(async () => {
    if (!academy_id) return;
    setLoading(true);
    setError('');
    const res = await listAcademyWrongNotebook(academy_id);
    if (!res.ok) {
      setError(
        res.error
          ? `오답노트를 불러오지 못했어요 (${res.error}). 잠시 뒤 [새로고침]을 눌러 주세요.`
          : '오답노트를 불러오지 못했어요. 네트워크를 확인해 주세요.',
      );
      setStudents([]);
    } else {
      setStudents(res.students || []);
    }
    setLoading(false);
  }, [academy_id]);

  useEffect(() => { load(); }, [load]);

  /** 선생님이 오답 한 건을 지운다 — 학생이 이미 맞혀서 더 볼 필요가 없을 때. */
  const removeEntry = useCallback(async (entry) => {
    const id = entry?.id || entry?.raw?.id;
    if (!id) return;
    const ok = await removeRemoteWrongEntry(id);
    if (ok) setStudents((prev) => prev.map((s) => {
      const items = s.items.filter((it) => it.id !== id);
      return { ...s, items, total: items.length };
    }).filter((s) => s.total > 0));
  }, []);

  const totals = useMemo(() => {
    const total = students.reduce((sum, s) => sum + s.total, 0);
    return { students: students.length, total };
  }, [students]);

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="academy-wrong-notebook-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/academy/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            📝 학생 오답노트
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">원장·선생님</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            학생이 게임에서 틀린 문제가 <b className="text-slate-700">게임을 끝낼 때</b> 학원 서버에 함께 저장됩니다.
            학생마다 무엇을 틀렸는지 보고, 수업·숙제에 바로 쓸 수 있어요.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="student-wrong-notebook" testId="wrong-usage-guide" />
          <Button variant="outline" size="sm" onClick={load} disabled={loading} data-testid="wrong-notebook-refresh">
            {loading ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
            새로고침
          </Button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            {academy_name || '우리 학원'}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold text-slate-400">오답이 있는 학생</p>
          <p className="mt-1 text-2xl font-black text-slate-900" data-testid="wrong-students-count">{totals.students}명</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold text-slate-400">모인 오답</p>
          <p className="mt-1 text-2xl font-black text-slate-900" data-testid="wrong-total-count">{totals.total}문제</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold text-slate-400">학생 화면 오답노트</p>
          <a href="#/wrong-notebook" target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-bold text-indigo-600 underline">
            #/wrong-notebook 열기
          </a>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mr-1 inline h-4 w-4" /> {error}
        </div>
      ) : students.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">아직 저장된 오답이 없어요</p>
          <p className="mt-1 text-xs text-slate-500">
            학생이 로그인해서 게임을 끝내면(틀린 문제가 있을 때) 이곳에 쌓입니다.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {students.map((s) => {
            const open = openId === s.student_id;
            const games = Object.entries(s.byGame || {}).sort((a, b) => b[1] - a[1]);
            return (
              <div key={s.student_id} className="rounded-2xl border border-slate-200 bg-white" data-testid={`wrong-student-${s.student_id}`}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : s.student_id)}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      {s.student_name}
                      {s.class_name ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{s.class_name}</span> : null}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                      {games.slice(0, 5).map(([g, n]) => (
                        <span key={g} className="rounded-full bg-slate-50 px-2 py-0.5 ring-1 ring-inset ring-slate-200">
                          {gameTypeLabel(g)} {n}
                        </span>
                      ))}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">{s.total}문제</span>
                    {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                  </div>
                </button>
                {open && (
                  <div className="border-t border-slate-100 p-4">
                    <WrongAnswerNotebook
                      onRemove={removeEntry}
                      items={s.items.map((it) => ({
                        id: it.id,
                        gameType: it.game_type || it.game_code,
                        prompt: it.prompt,
                        userAnswer: it.user_answer,
                        correct: it.correct_answer,
                        explanation: it.explanation,
                      }))}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">
        · 저장 시점: 학생이 게임을 끝냈을 때(틀린 문제가 있을 때) 한 번.
        · 같은 문제를 또 틀리면 한 칸으로 합쳐지고, 학생이 오답노트에서 맞히면 학생 화면에서 졸업합니다.
      </p>
    </div>
  );
}
