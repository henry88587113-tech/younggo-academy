import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Copy,
  CheckCircle2,
  XCircle,
  LogIn,
  LogOut,
  AlertCircle,
  Clock,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import * as people from '@/lib/academyPeople';
import { copyText } from '@/lib/parentReport';
import { useLiveRefresh } from '@/lib/useLiveRefresh';
import {
  ATTENDANCE_LOGS_COLLECTION,
  MAKEUP_COLLECTION,
  kstToday,
  kstTimeLabel,
  summarizeDayLogs,
  isLateByClass,
  koreanDateWithWeekday,
  shiftDateStr,
  monthBounds,
  buildCheckinParentMessage,
  buildMakeupParentMessage,
  pad2,
} from '@/lib/checkinKiosk';

/**
 * AcademyMakeup — 등·하원 현황 & 결석 보강 캘린더 (원장·강사 화면 · 0원)
 *
 * · 키패드(attendance_logs)로 찍힌 오늘의 등원·지각·하원·미등원·결석을 한눈에 본다.
 * · 1클릭 [결석·보강] → 보강 날짜·시간을 골라 MakeupClass 에 저장 → 아래 보강 캘린더에 바로 표시.
 * · [학부모 알림 문구 복사] 로 카톡·문자에 그대로 붙여넣는다. (₩0)
 */
const STATUS_TONE = {
  PRESENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LATE: 'bg-amber-50 text-amber-700 border-amber-200',
  ABSENT: 'bg-rose-50 text-rose-700 border-rose-200',
  NOT_YET: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AcademyMakeup() {
  const { academy_id, academy_code, academy_name, academy_role } = useCurrentAcademy();
  const { toast } = useToast();

  const [date, setDate] = useState(() => kstToday());
  const [classId, setClassId] = useState('ALL');
  const [quickFilter, setQuickFilter] = useState('ALL'); // ALL | PRESENT | NOT_YET | ABSENT
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [logs, setLogs] = useState([]);
  const [makeups, setMakeups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // 보강 잡기 다이얼로그
  const [makeupTarget, setMakeupTarget] = useState(null);
  const [mkDate, setMkDate] = useState('');
  const [mkTime, setMkTime] = useState('16:00');
  const [mkNote, setMkNote] = useState('');
  const [saving, setSaving] = useState(false);

  // 캘린더가 보여 주는 달
  const [calYear, setCalYear] = useState(() => Number(kstToday().slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(kstToday().slice(5, 7)));

  const loadBase = useCallback(async () => {
    const [sRes, cRes] = await Promise.all([people.student_list(), people.class_list()]);
    if (sRes.success) setStudents((sRes.data.students || []).filter((s) => s.status === 'ACTIVE'));
    if (cRes.success) setClasses(cRes.data.classes || []);
  }, []);

  const loadLogs = useCallback(async () => {
    if (!academy_id) return;
    try {
      // 다른 기기(키오스크)에서 방금 찍은 기록이 바로 보이게 최신으로 당겨온다
      if (isFirestore()) await refreshCollections([ATTENDANCE_LOGS_COLLECTION]);
      const rows = await base44.entities[ATTENDANCE_LOGS_COLLECTION].filter({ academy_id, date });
      setLogs(rows || []);
    } catch (e) {
      setLogs([]);
    }
    setLoading(false);
  }, [academy_id, date]);

  const loadMakeups = useCallback(async () => {
    if (!academy_id) return;
    try {
      if (isFirestore()) await refreshCollections([MAKEUP_COLLECTION]);
      const rows = await base44.entities[MAKEUP_COLLECTION].filter({ academy_id });
      setMakeups(rows || []);
    } catch (e) {
      setMakeups([]);
    }
  }, [academy_id]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    setLoading(true);
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    loadMakeups();
  }, [loadMakeups]);

  useLiveRefresh(
    async () => {
      await loadLogs();
      await loadMakeups();
    },
    { collections: [ATTENDANCE_LOGS_COLLECTION, MAKEUP_COLLECTION], intervalMs: 15000, enabled: !!academy_id }
  );

  const classMap = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const daySummary = useMemo(() => summarizeDayLogs(logs, date), [logs, date]);

  const rows = useMemo(() => {
    const list = [];
    for (const s of students) {
      if (classId !== 'ALL' && s.class_id !== classId) continue;
      const cls = s.class_id ? classMap[s.class_id] : null;
      const day = daySummary.get(String(s.id)) || {};
      const mk = makeups
        .filter((m) => String(m.student_id) === String(s.id) && m.absent_date === date && m.status !== 'CANCELLED')
        .sort((a, b) => String(a.makeup_date).localeCompare(String(b.makeup_date)))[0] || null;
      const absent = !!day.absent || (!!mk && !day.in);
      let status = 'NOT_YET';
      if (absent) status = 'ABSENT';
      else if (day.in) status = isLateByClass(day.in, cls) ? 'LATE' : 'PRESENT';
      list.push({
        student: s,
        cls,
        inAt: day.in || null,
        outAt: day.out || null,
        absent,
        status,
        makeup: mk,
      });
    }
    // 미등원·결석을 위로, 그다음 이름순
    const order = { ABSENT: 0, NOT_YET: 1, LATE: 2, PRESENT: 3 };
    list.sort((a, b) => {
      const d = order[a.status] - order[b.status];
      if (d !== 0) return d;
      return String(a.student.student_name || '').localeCompare(String(b.student.student_name || ''), 'ko');
    });
    return list;
  }, [students, classes, classId, classMap, daySummary, makeups, date]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (quickFilter === 'ALL') return true;
      if (quickFilter === 'PRESENT') return r.status === 'PRESENT' || r.status === 'LATE';
      if (quickFilter === 'NOT_YET') return r.status === 'NOT_YET';
      if (quickFilter === 'ABSENT') return r.status === 'ABSENT';
      return true;
    });
  }, [rows, quickFilter]);

  const summary = useMemo(() => {
    const present = rows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
    const late = rows.filter((r) => r.status === 'LATE').length;
    const outCount = rows.filter((r) => r.outAt).length;
    const absent = rows.filter((r) => r.status === 'ABSENT').length;
    const notYet = rows.filter((r) => r.status === 'NOT_YET').length;
    return { present, late, outCount, absent, notYet };
  }, [rows]);

  /* ---------- 보강 잡기 ---------- */
  const openMakeupDialog = (row) => {
    const student = row.student;
    const cls = row.cls;
    setMakeupTarget({ student, cls, row });
    setMkDate(shiftDateStr(date, 1));
    setMkTime(cls?.start_time || '16:00');
    setMkNote('');
  };

  const saveMakeup = async () => {
    if (!makeupTarget || saving) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mkDate)) {
      toast({ variant: 'destructive', title: '보강 날짜를 골라 주세요.' });
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(mkTime)) {
      toast({ variant: 'destructive', title: '보강 시간을 골라 주세요.' });
      return;
    }
    setSaving(true);
    const { student, cls } = makeupTarget;
    try {
      await base44.entities[MAKEUP_COLLECTION].create({
        academy_id,
        academy_code: academy_code || '',
        student_id: student.id,
        student_name: student.student_name || '학생',
        class_id: student.class_id || null,
        class_name: cls?.class_name || '',
        absent_date: date,
        makeup_date: mkDate,
        makeup_time: mkTime,
        note: mkNote.trim().slice(0, 120),
        status: 'SCHEDULED',
      });
      // 그날 결석 표시도 남긴다 (아직 없을 때만)
      if (!makeupTarget.row.absent) {
        await base44.entities[ATTENDANCE_LOGS_COLLECTION].create({
          academy_id,
          academy_code: academy_code || '',
          student_id: student.id,
          student_name: student.student_name || '학생',
          class_id: student.class_id || null,
          class_name: cls?.class_name || '',
          type: 'ABSENT',
          date,
          checked_at: new Date().toISOString(),
          via: 'OWNER',
        });
      }
      setSaving(false);
      setMakeupTarget(null);
      toast({
        title: `${student.student_name} 학생 결석·보강을 잡았습니다.`,
        description: `${koreanDateWithWeekday(mkDate)} ${mkTime} · 아래 보강 캘린더에 표시됩니다.`,
      });
      await Promise.all([loadLogs(), loadMakeups()]);
      setCalYear(Number(mkDate.slice(0, 4)));
      setCalMonth(Number(mkDate.slice(5, 7)));
    } catch (e) {
      setSaving(false);
      toast({ variant: 'destructive', title: e?.message || '보강을 저장하지 못했습니다.' });
    }
  };

  const setMakeupStatus = async (mk, status) => {
    if (busyId) return;
    setBusyId(mk.id);
    try {
      await base44.entities[MAKEUP_COLLECTION].update(mk.id, { status });
      toast({ title: status === 'DONE' ? '보강 완료로 표시했습니다.' : '보강을 취소했습니다.' });
      await loadMakeups();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '변경하지 못했습니다.' });
    }
    setBusyId(null);
  };

  /* ---------- 학부모 알림 문구 복사 ---------- */
  const copyRowMessage = async (row) => {
    const s = row.student;
    let text = '';
    if (row.status === 'ABSENT' && row.makeup) {
      text = buildMakeupParentMessage({
        academyName: academy_name,
        studentName: s.student_name,
        className: row.cls?.class_name,
        absentDate: row.makeup.absent_date || date,
        makeupDate: row.makeup.makeup_date,
        makeupTime: row.makeup.makeup_time,
        note: row.makeup.note,
      });
    } else if (row.outAt) {
      text = buildCheckinParentMessage({
        academyName: academy_name,
        studentName: s.student_name,
        type: 'OUT',
        timeLabel: kstTimeLabel(row.outAt),
        dateLabel: koreanDateWithWeekday(date),
      });
    } else if (row.inAt) {
      text = buildCheckinParentMessage({
        academyName: academy_name,
        studentName: s.student_name,
        type: 'IN',
        timeLabel: kstTimeLabel(row.inAt),
        dateLabel: koreanDateWithWeekday(date),
      });
    } else if (row.status === 'ABSENT') {
      text = `[${academy_name || '학원'}] ${s.student_name} 학생 ${koreanDateWithWeekday(date)} 수업에 결석했어요. 보강 일정을 잡아 안내드릴게요.`;
    } else {
      text = `[${academy_name || '학원'}] ${s.student_name} 학생 ${koreanDateWithWeekday(date)} 등원 기록이 아직 없어요. 확인 부탁드려요.`;
    }
    const ok = await copyText(text);
    toast({
      title: ok ? '학부모 알림 문구를 복사했습니다.' : '복사하지 못했습니다.',
      description: ok ? '카톡·문자에 그대로 붙여넣으세요.' : undefined,
      variant: ok ? undefined : 'destructive',
    });
  };

  const copyMakeupMessage = async (mk) => {
    const text = buildMakeupParentMessage({
      academyName: academy_name,
      studentName: mk.student_name,
      className: mk.class_name,
      absentDate: mk.absent_date,
      makeupDate: mk.makeup_date,
      makeupTime: mk.makeup_time,
      note: mk.note,
    });
    const ok = await copyText(text);
    toast({ title: ok ? '보강 안내 문구를 복사했습니다.' : '복사하지 못했습니다.', variant: ok ? undefined : 'destructive' });
  };

  /* ---------- 캘린더 ---------- */
  const calendar = useMemo(() => {
    const { first, lastDay } = monthBounds(calYear, calMonth);
    const firstDow = new Date(Date.UTC(calYear, calMonth - 1, 1)).getUTCDay(); // 0=일
    const byDate = new Map();
    for (const m of makeups) {
      if (m.status === 'CANCELLED') continue;
      if (!byDate.has(m.makeup_date)) byDate.set(m.makeup_date, []);
      byDate.get(m.makeup_date).push(m);
    }
    for (const list of byDate.values()) {
      list.sort((a, b) => String(a.makeup_time || '').localeCompare(String(b.makeup_time || '')));
    }
    const cells = [];
    for (let i = 0; i < firstDow; i += 1) cells.push(null);
    for (let d = 1; d <= lastDay; d += 1) {
      const dayStr = `${calYear}-${pad2(calMonth)}-${pad2(d)}`;
      cells.push({ day: d, date: dayStr, items: byDate.get(dayStr) || [] });
    }
    const monthCount = cells.reduce((n, c) => n + (c ? c.items.length : 0), 0);
    return { cells, monthCount, today: kstToday() };
  }, [calYear, calMonth, makeups]);

  const moveMonth = (delta) => {
    let y = calYear;
    let m = calMonth + delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setCalYear(y);
    setCalMonth(m);
  };

  const upcoming = useMemo(() => {
    return makeups
      .filter((m) => m.status === 'SCHEDULED')
      .slice()
      .sort((a, b) => `${a.makeup_date} ${a.makeup_time || ''}`.localeCompare(`${b.makeup_date} ${b.makeup_time || ''}`));
  }, [makeups]);

  const finished = useMemo(() => {
    return makeups
      .filter((m) => m.status !== 'SCHEDULED')
      .slice()
      .sort((a, b) => `${b.makeup_date} ${b.makeup_time || ''}`.localeCompare(`${a.makeup_date} ${a.makeup_time || ''}`))
      .slice(0, 8);
  }, [makeups]);

  const tiles = [
    { label: '등원', value: summary.present, tone: 'bg-emerald-50 text-emerald-700', key: 'PRESENT' },
    { label: '지각', value: summary.late, tone: 'bg-amber-50 text-amber-700' },
    { label: '하원', value: summary.outCount, tone: 'bg-sky-50 text-sky-700' },
    { label: '미등원', value: summary.notYet, tone: 'bg-slate-100 text-slate-600', key: 'NOT_YET' },
    { label: '결석', value: summary.absent, tone: 'bg-rose-50 text-rose-700', key: 'ABSENT' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-slate-700" />
            등하원 현황 · 보강 캘린더
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            키패드로 찍힌 오늘의 등원·하원을 보고, 결석 학생의 보강을 1클릭으로 잡습니다.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {academy_role !== 'TEACHER' && (
            <Button asChild variant="outline" size="sm">
              <Link to="/academy/checkin">
                <QrCode className="w-4 h-4" />
                키패드 설정
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => { loadLogs(); loadMakeups(); }}>
            <RefreshCw className="w-3.5 h-3.5" />
            새로고침
          </Button>
        </div>
      </div>

      {/* 필터 · 요약 */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">날짜</label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || kstToday())}
                className="w-[165px]"
                data-testid="makeup-date"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">반</label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger className="w-[180px]" data-testid="makeup-class">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{academy_role === 'TEACHER' ? '내 담당 반 전체' : '전체 반'}</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.class_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {tiles.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setQuickFilter((prev) => (t.key ? (prev === t.key ? 'ALL' : t.key) : prev))}
                className={`rounded-lg px-2 py-2 text-left ${t.tone} ${t.key && quickFilter === t.key ? 'ring-2 ring-slate-900/70' : ''}`}
              >
                <p className="text-lg font-bold leading-tight">{t.value}</p>
                <p className="text-[11px] mt-0.5">{t.label}</p>
              </button>
            ))}
          </div>
          {quickFilter !== 'ALL' && (
            <button type="button" onClick={() => setQuickFilter('ALL')} className="text-xs font-semibold text-slate-500 hover:underline">
              필터 해제 (전체 {rows.length}명 보기)
            </button>
          )}

          {/* 학생 목록 */}
          <div>
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-400">불러오는 중…</p>
            ) : filteredRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">표시할 학생이 없습니다.</p>
            ) : (
              <ul className="divide-y divide-slate-100" data-testid="makeup-student-list">
                {filteredRows.map((r) => {
                  const s = r.student;
                  const badge = r.status === 'ABSENT'
                    ? { text: '결석', cls: STATUS_TONE.ABSENT }
                    : r.status === 'LATE'
                      ? { text: '지각', cls: STATUS_TONE.LATE }
                      : r.status === 'PRESENT'
                        ? { text: '등원', cls: STATUS_TONE.PRESENT }
                        : { text: '미등원', cls: STATUS_TONE.NOT_YET };
                  return (
                    <li key={s.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">{s.student_name}</span>
                          <span className="text-[11.5px] text-slate-400">{r.cls?.class_name || '반 미배정'}</span>
                          {r.cls?.start_time ? (
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />{(r.cls.days || []).length ? '' : ''}{r.cls.start_time} 수업
                            </span>
                          ) : null}
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                            {badge.text}
                          </span>
                          {r.inAt && (
                            <span className="text-[12px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                              <LogIn className="w-3.5 h-3.5" />
                              등원 {kstTimeLabel(r.inAt)}
                            </span>
                          )}
                          {r.outAt && (
                            <span className="text-[12px] font-semibold text-amber-700 inline-flex items-center gap-1">
                              <LogOut className="w-3.5 h-3.5" />
                              하원 {kstTimeLabel(r.outAt)}
                            </span>
                          )}
                        </div>
                        {r.makeup && (
                          <p className="mt-1 text-[12px] text-violet-700 font-medium">
                            보강 예정 · {koreanDateWithWeekday(r.makeup.makeup_date)} {r.makeup.makeup_time}
                            {r.makeup.note ? ` · ${r.makeup.note}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button size="sm" variant="outline" onClick={() => copyRowMessage(r)} data-testid={`copy-msg-${s.id}`}>
                          <Copy className="w-3.5 h-3.5" />
                          문구 복사
                        </Button>
                        <Button
                          size="sm"
                          variant={r.status === 'ABSENT' ? 'secondary' : 'outline'}
                          className={r.status === 'ABSENT' ? 'bg-rose-600 text-white hover:bg-rose-700' : 'border-rose-200 text-rose-700 hover:bg-rose-50'}
                          onClick={() => openMakeupDialog(r)}
                          data-testid={`makeup-open-${s.id}`}
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          {r.makeup ? '보강 변경' : '결석·보강'}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 보강 캘린더 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="border-slate-200 shadow-sm lg:col-span-3">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-slate-900">
                보강 캘린더 <span className="text-slate-400 font-medium">· {calYear}년 {calMonth}월</span>
              </h2>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => moveMonth(-1)} aria-label="이전 달" data-testid="cal-prev">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => moveMonth(1)} aria-label="다음 달" data-testid="cal-next">
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <p className="text-[11.5px] text-slate-400 mt-0.5">이 달 보강 {calendar.monthCount}건 · 칸을 누르면 그 날 보강만 아래에 보여요 (다시 누르면 전체)</p>

            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold">
              {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
                <div key={d} className={i === 0 ? 'text-rose-400' : i === 6 ? 'text-blue-400' : 'text-slate-400'}>{d}</div>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1" data-testid="makeup-calendar">
              {calendar.cells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="min-h-[58px] rounded-lg bg-slate-50/60" />;
                const isToday = cell.date === calendar.today;
                const isSel = cell.date === date;
                const hasItems = cell.items.length > 0;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setDate((prev) => (prev === cell.date ? kstToday() : cell.date))}
                    data-testid={`cal-day-${cell.date}`}
                    className={`min-h-[58px] rounded-lg border p-1 text-left align-top transition-colors ${
                      hasItems ? 'border-violet-200 bg-violet-50 hover:bg-violet-100' : 'border-slate-100 bg-white hover:bg-slate-50'
                    } ${isToday ? 'ring-2 ring-sky-400' : ''} ${isSel ? 'border-slate-900' : ''}`}
                  >
                    <span className={`text-[11px] font-bold ${isToday ? 'text-sky-600' : 'text-slate-500'}`}>{cell.day}</span>
                    <div className="mt-0.5 space-y-0.5">
                      {cell.items.slice(0, 2).map((m) => (
                        <span
                          key={m.id}
                          className={`block truncate rounded px-1 text-[9.5px] font-semibold leading-[14px] ${
                            m.status === 'DONE' ? 'bg-emerald-100 text-emerald-700' : 'bg-violet-600 text-white'
                          }`}
                        >
                          {m.student_name}
                        </span>
                      ))}
                      {cell.items.length > 2 && (
                        <span className="block text-[9px] text-violet-500 font-bold">+{cell.items.length - 2}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm lg:col-span-2">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-[15px] font-bold text-slate-900">예정된 보강 <span className="text-slate-400 font-medium">· {upcoming.length}건</span></h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">예정된 보강이 없어요.<br />위 학생 목록에서 [결석·보강]을 눌러 잡으세요.</p>
            ) : (
              <ul className="space-y-2" data-testid="upcoming-makeups">
                {upcoming.map((m) => (
                  <li key={m.id} className="rounded-xl border border-violet-200 bg-violet-50/70 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {m.student_name} <span className="text-[11.5px] font-medium text-slate-500">{m.class_name || ''}</span>
                        </p>
                        <p className="text-[12px] text-violet-800 mt-0.5">
                          {koreanDateWithWeekday(m.makeup_date)} {m.makeup_time}
                        </p>
                        <p className="text-[11px] text-slate-500">결석일 {koreanDateWithWeekday(m.absent_date)}{m.note ? ` · ${m.note}` : ''}</p>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <Button size="sm" variant="outline" className="h-7 text-[11.5px] bg-white" onClick={() => copyMakeupMessage(m)} data-testid={`mk-copy-${m.id}`}>
                          <Copy className="w-3 h-3" /> 문구
                        </Button>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 text-[11.5px] bg-white text-emerald-700 border-emerald-200" disabled={busyId === m.id} onClick={() => setMakeupStatus(m, 'DONE')} data-testid={`mk-done-${m.id}`}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> 완료
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-[11.5px] bg-white text-slate-500" disabled={busyId === m.id} onClick={() => setMakeupStatus(m, 'CANCELLED')} data-testid={`mk-cancel-${m.id}`}>
                        <XCircle className="w-3.5 h-3.5" /> 취소
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {finished.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[12px] font-semibold text-slate-500 mb-1.5">완료·취소된 보강</p>
                <ul className="space-y-1">
                  {finished.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
                      <span className="truncate">{m.student_name} · {koreanDateWithWeekday(m.makeup_date)} {m.makeup_time}</span>
                      <span className={`shrink-0 font-semibold ${m.status === 'DONE' ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {m.status === 'DONE' ? '완료' : '취소'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 결석·보강 다이얼로그 */}
      <Dialog open={!!makeupTarget} onOpenChange={(v) => { if (!v && !saving) setMakeupTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>결석 처리 · 보강 잡기</DialogTitle>
          </DialogHeader>
          {makeupTarget && (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <p className="font-semibold text-slate-900">{makeupTarget.student.student_name}</p>
                <p className="text-xs text-slate-500">
                  {makeupTarget.cls?.class_name || '반 미배정'} · 결석일 {koreanDateWithWeekday(date)}
                </p>
                {makeupTarget.row.inAt && (
                  <p className="text-xs text-emerald-700 mt-0.5">이 날 등원 기록이 있어요 ({kstTimeLabel(makeupTarget.row.inAt)}) — 저장하면 결석으로 표시됩니다.</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="mk-date">보강 날짜</Label>
                  <Input id="mk-date" type="date" value={mkDate} min={shiftDateStr(date, 0)} onChange={(e) => setMkDate(e.target.value)} data-testid="mk-date" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mk-time">보강 시간</Label>
                  <Input id="mk-time" type="time" value={mkTime} onChange={(e) => setMkTime(e.target.value)} data-testid="mk-time" />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 7].map((d) => {
                  const target = shiftDateStr(date, d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setMkDate(target)}
                      className={`rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${mkDate === target ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                      {d === 1 ? '내일' : d === 7 ? '일주일 뒤' : `${d}일 뒤`}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mk-note">안내 메모 (선택)</Label>
                <Textarea id="mk-note" rows={2} value={mkNote} maxLength={120} onChange={(e) => setMkNote(e.target.value)} placeholder="예: 이번 주 목요일 같은 시간에 보강합니다." data-testid="mk-note" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMakeupTarget(null)} disabled={saving}>취소</Button>
            <Button onClick={saveMakeup} disabled={saving} data-testid="mk-save">
              {saving ? '저장 중…' : '결석 · 보강 저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
