import React, { useMemo } from 'react';
import { Clock, Users, Settings2, Plus } from 'lucide-react';
import { DAY_KEYS, DAY_LABEL, classColor, normalizeDays, hasSchedule, timeToMinutes, scheduleLabel } from '@/lib/academyTimetable';

/**
 * ClassTimetableBoard — 주간 시간표 보드 (월~일)
 *
 * 초등학생도 한눈에 보이는 큰 칸 · 요일별 카드.
 * 모바일(390px)에서는 요일이 세로로 차곡차곡 쌓여 가로 스크롤이 없다.
 * 반 카드를 누르면 학생 배정·반 수정으로 이어진다.
 */
export default function ClassTimetableBoard({ classes, teachers, students, onEdit, onManage }) {
  const teacherMap = useMemo(() => {
    const map = {};
    for (const t of teachers || []) map[t.id] = t;
    return map;
  }, [teachers]);

  const studentCount = useMemo(() => {
    const map = {};
    for (const s of students || []) {
      if (s.status !== 'ACTIVE') continue;
      map[s.class_id] = (map[s.class_id] || 0) + 1;
    }
    return map;
  }, [students]);

  const active = useMemo(
    () => (classes || []).filter((c) => c.status === 'ACTIVE'),
    [classes]
  );

  const colorIndex = useMemo(() => {
    const map = {};
    (classes || []).forEach((c, i) => { map[c.id] = i; });
    return map;
  }, [classes]);

  const byDay = useMemo(() => {
    const map = {};
    for (const d of DAY_KEYS) map[d] = [];
    for (const c of active) {
      if (!hasSchedule(c)) continue;
      for (const d of normalizeDays(c.days)) {
        map[d].push(c);
      }
    }
    for (const d of DAY_KEYS) {
      map[d].sort((a, b) => (timeToMinutes(a.start_time) ?? 0) - (timeToMinutes(b.start_time) ?? 0));
    }
    return map;
  }, [active]);

  const unscheduled = active.filter((c) => !hasSchedule(c));
  const scheduledCount = active.length - unscheduled.length;

  return (
    <div className="space-y-3" data-testid="timetable-board">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-slate-500">
          이번 주 수업 <b className="text-slate-800">{scheduledCount}개 반</b>
          {unscheduled.length > 0 && (
            <span className="text-amber-700"> · 시간 미설정 {unscheduled.length}개</span>
          )}
        </p>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />요일·시간</span>
          <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" />학생 수</span>
        </div>
      </div>

      {active.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
          아직 반이 없어요. 오른쪽 위 <b>[반 생성]</b>을 눌러 <b>월수금 초등 기초</b>처럼 첫 반을 만들어 보세요.
        </div>
      )}

      {active.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {DAY_KEYS.map((d, di) => {
            const items = byDay[d];
            const isWeekend = d === 'SAT' || d === 'SUN';
            const isSun = d === 'SUN';
            return (
              <div
                key={d}
                className={`rounded-2xl border p-1.5 min-h-[96px] md:min-h-[210px] ${
                  isSun ? 'border-rose-100 bg-rose-50/40' : isWeekend ? 'border-blue-100 bg-blue-50/40' : 'border-slate-200 bg-slate-50/70'
                }`}
                data-testid={`timetable-col-${d}`}
              >
                <div
                  className={`rounded-xl px-2 py-1.5 text-center text-[13px] font-extrabold ${
                    isSun ? 'text-rose-500' : isWeekend ? 'text-blue-500' : 'text-slate-700'
                  }`}
                >
                  {DAY_LABEL[d]}요일
                </div>
                <div className="mt-1 space-y-1.5">
                  {items.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-slate-300">수업 없음</p>
                  ) : (
                    items.map((c) => {
                      const tone = classColor(colorIndex[c.id]);
                      const teacher = c.teacher_id ? teacherMap[c.teacher_id] : null;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onManage(c)}
                          data-testid={`timetable-block-${c.id}`}
                          className={`w-full text-left rounded-xl border border-l-4 ${tone.soft} px-2 py-1.5 shadow-sm hover:shadow transition-shadow`}
                          style={{ borderLeftColor: 'currentColor' }}
                        >
                          <span className="block text-[11px] font-bold opacity-80 tabular-nums">
                            {c.start_time}{c.end_time ? `~${c.end_time}` : ''}
                          </span>
                          <span className="block text-[13px] font-extrabold leading-snug break-keep">
                            {c.class_name}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] font-medium opacity-80 truncate">
                            {teacher?.teacher_name || '강사 미배정'}
                            {c.room ? ` · ${c.room}` : ''}
                            {' · '}
                            {studentCount[c.id] || 0}명
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
          <p className="text-[12.5px] font-bold text-amber-800 flex items-center gap-1.5">
            <Settings2 className="w-4 h-4" />
            시간표를 아직 안 넣은 반 — 요일·시간을 넣으면 위 시간표에 바로 나타나요
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unscheduled.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onEdit(c)}
                data-testid={`timetable-set-${c.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-[12.5px] font-bold text-amber-900 hover:bg-amber-100"
              >
                <Plus className="w-3.5 h-3.5" />
                {c.class_name}
                <span className="font-normal text-amber-700/70">({scheduleLabel(c) || '시간 설정'})</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
