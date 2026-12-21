import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import {
  ATTENDANCE_LOGS_COLLECTION,
  kstToday,
  kstTimeLabel,
  matchStudentsByPin,
  nextCheckinType,
} from '@/lib/checkinKiosk';
import { useLiveRefresh } from '@/lib/useLiveRefresh';
import { Delete, CheckCircle2, LogIn, LogOut, Users, Loader2, AlertCircle } from 'lucide-react';

/**
 * KioskCheckin — 등·하원 키패드 (태블릿·폰을 학원 입구에 두고 쓰는 공개 화면 · 0원)
 *
 * 경로: /#/kiosk/<academyCode>
 *  · 학생이 4자리 PIN(기본: 학생 번호 끝 4자리)을 누르면 등원/하원이 자동으로 번갈아 기록된다.
 *  · 같은 PIN 을 쓰는 학생이 여러 명이면 이름을 골라 누르게 한다. (동명이인 처리)
 *  · 기록은 Firestore attendance_logs 컬렉션에 저장 → 원장 화면(등하원·보강)에 바로 보인다.
 */
export default function KioskCheckin() {
  const { academyCode } = useParams();
  const code = String(academyCode || '').trim();

  const [academy, setAcademy] = useState(null);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [today, setToday] = useState(() => kstToday());
  const [clock, setClock] = useState(() => kstTimeLabel(new Date()));

  const [entry, setEntry] = useState('');
  const [phase, setPhase] = useState('keypad'); // keypad | picking | result
  const [candidates, setCandidates] = useState([]);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const timersRef = useRef([]);
  const clearTimers = () => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  // 시계 · 날짜가 넘어가면 오늘 목록을 다시 불러온다
  useEffect(() => {
    const id = setInterval(() => {
      setClock(kstTimeLabel(new Date()));
      const nowDay = kstToday();
      setToday((prev) => (prev === nowDay ? prev : nowDay));
    }, 15000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    if (!code) {
      setLoading(false);
      setLoadError('학원 주소가 없어요. 학원에서 받은 키오스크 링크를 다시 열어 주세요.');
      return;
    }
    try {
      const academies = await base44.entities.Academy.list();
      const found = (academies || []).find(
        (a) => String(a.academy_code || '').toLowerCase() === code.toLowerCase()
      );
      if (!found) {
        setLoading(false);
        setLoadError('학원 정보를 찾을 수 없어요. 링크를 다시 확인해 주세요.');
        return;
      }
      setAcademy(found);
      if (isFirestore()) await refreshCollections(['StudentProfile', ATTENDANCE_LOGS_COLLECTION, 'AcademyClass']);
      const day = kstToday();
      setToday(day);
      const [stu, cls, dayLogs] = await Promise.all([
        base44.entities.StudentProfile.filter({ academy_id: found.id, status: 'ACTIVE' }),
        base44.entities.AcademyClass.filter({ academy_id: found.id }),
        base44.entities[ATTENDANCE_LOGS_COLLECTION].filter({ academy_id: found.id, date: day }),
      ]);
      setStudents(stu || []);
      setClasses(cls || []);
      setLogs(dayLogs || []);
      setLoadError(null);
    } catch (e) {
      setLoadError(e?.message || '정보를 불러오지 못했어요.');
    }
    setLoading(false);
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  // 날짜가 바뀌면 그날 기록으로 교체
  const lastTodayRef = useRef(today);
  useEffect(() => {
    if (lastTodayRef.current !== today) {
      lastTodayRef.current = today;
      load();
    }
  }, [today, load]);

  // 다른 기기에서 등록한 학생·기록을 몇 초 안에 당겨온다
  useLiveRefresh(load, {
    collections: ['StudentProfile', ATTENDANCE_LOGS_COLLECTION, 'AcademyClass'],
    intervalMs: 20000,
    enabled: !loading && !!academy,
  });

  const classMap = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const recent = useMemo(() => {
    return [...logs]
      .filter((l) => l.type === 'IN' || l.type === 'OUT')
      .sort((a, b) => String(b.checked_at || '').localeCompare(String(a.checked_at || '')))
      .slice(0, 6);
  }, [logs]);

  const resetToKeypad = () => {
    clearTimers();
    setEntry('');
    setPhase('keypad');
    setCandidates([]);
    setResult(null);
    setErrorMsg('');
    setSaving(false);
  };

  const popError = (msg) => {
    setErrorMsg(msg);
    clearTimers();
    timersRef.current.push(
      setTimeout(() => {
        setEntry('');
        setErrorMsg('');
      }, 1600)
    );
  };

  const recordCheckin = async (student) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const day = kstToday();
      // 최신 하루치 기록으로 등원/하원 차례를 정한다 (방금 다른 기기가 찍었어도 맞게)
      let dayLogs = [];
      try {
        dayLogs = await base44.entities[ATTENDANCE_LOGS_COLLECTION].filter({
          academy_id: academy.id,
          student_id: student.id,
          date: day,
        });
      } catch (e) {
        dayLogs = [];
      }
      const mine = (dayLogs || []).filter((l) => String(l.student_id) === String(student.id));
      const type = nextCheckinType(mine);
      const cls = student.class_id ? classMap[student.class_id] : null;
      const nowIso = new Date().toISOString();
      const created = await base44.entities[ATTENDANCE_LOGS_COLLECTION].create({
        academy_id: academy.id,
        academy_code: academy.academy_code || code,
        student_id: student.id,
        student_name: student.student_name || '학생',
        class_id: student.class_id || null,
        class_name: cls?.class_name || '',
        type,
        date: day,
        checked_at: nowIso,
        via: 'KIOSK',
      });
      setLogs((prev) => [...(prev || []).filter((l) => l.id !== created.id), created]);
      setCandidates([]);
      setEntry('');
      setResult({
        studentName: student.student_name || '학생',
        type,
        timeLabel: kstTimeLabel(nowIso),
        className: cls?.class_name || '',
      });
      setPhase('result');
      setSaving(false);
      clearTimers();
      timersRef.current.push(setTimeout(() => resetToKeypad(), 4200));
    } catch (e) {
      setSaving(false);
      setPhase('keypad');
      popError('기록을 저장하지 못했어요. 잠시 후 다시 눌러 주세요.');
    }
  };

  const submitPin = (pin) => {
    if (saving) return;
    const matches = matchStudentsByPin(students, pin);
    if (matches.length === 0) {
      popError(`PIN ${pin} 학생을 찾을 수 없어요. 다시 눌러 주세요.`);
      return;
    }
    if (matches.length === 1) {
      recordCheckin(matches[0]);
      return;
    }
    // 같은 PIN 학생이 여러 명 → 이름을 골라 누르게 한다
    setCandidates(matches);
    setPhase('picking');
  };

  const onDigit = (d) => {
    if (saving || phase !== 'keypad') return;
    if (errorMsg) {
      clearTimers();
      setErrorMsg('');
    }
    const next = (entry + String(d)).slice(0, 4);
    setEntry(next);
    if (next.length === 4) submitPin(next);
  };

  const onBackspace = () => {
    if (saving || phase !== 'keypad') return;
    setErrorMsg('');
    setEntry((v) => v.slice(0, -1));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-2 bg-sky-50 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
        <p className="text-sm font-medium">키오스크를 준비하는 중…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sky-50 p-4">
        <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-6 text-center shadow-sm">
          <AlertCircle className="w-10 h-10 mx-auto text-rose-400" />
          <p className="mt-3 text-base font-bold text-slate-900">키오스크를 열 수 없어요</p>
          <p className="mt-1 text-sm text-slate-500 break-keep">{loadError}</p>
          <Link to="/" className="inline-block mt-4 text-sm font-semibold text-blue-600 hover:underline">
            PLAYON 홈으로
          </Link>
        </div>
      </div>
    );
  }

  const academyName = academy?.academy_name || '학원';
  const accent = /^#[0-9a-fA-F]{6}$/.test(String(academy?.primary_color || '')) ? academy.primary_color : '#2563EB';

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-white to-sky-50 pb-8">
      <div className="mx-auto w-full max-w-lg px-4 pt-5 sm:pt-8">
        {/* 머리 */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-slate-400">등·하원 키패드</p>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">{academyName}</h1>
          </div>
          <div className="text-right shrink-0">
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 leading-none" data-testid="kiosk-clock">
              {clock}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{today}</p>
          </div>
        </div>

        {/* 본체 카드 */}
        <div className="mt-4 rounded-3xl bg-white border border-slate-200 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] p-4 sm:p-6">
          {phase === 'result' && result ? (
            <div className="py-4 text-center" data-testid="kiosk-result">
              <div className="mx-auto w-24 h-24 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="w-14 h-14 text-emerald-600" />
              </div>
              <p className="mt-4 text-2xl sm:text-3xl font-extrabold text-emerald-700 break-keep" data-testid="kiosk-result-title">
                {result.studentName}님 {result.type === 'OUT' ? '하원 완료!' : '등원 완료!'}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-700 tabular-nums" data-testid="kiosk-result-time">
                {result.timeLabel}
              </p>
              {result.className ? (
                <p className="mt-1 text-[13px] text-slate-400">{result.className}</p>
              ) : null}
              <button
                type="button"
                onClick={resetToKeypad}
                className="mt-5 rounded-full bg-slate-900 text-white px-5 py-2 text-sm font-bold"
              >
                처음으로
              </button>
              <p className="mt-2 text-[11px] text-slate-400">잠시 뒤 처음 화면으로 돌아갑니다</p>
            </div>
          ) : phase === 'picking' ? (
            <div data-testid="kiosk-picker">
              <p className="text-center text-[15px] font-bold text-slate-800 break-keep">
                같은 PIN을 쓰는 학생이 {candidates.length}명이에요
              </p>
              <p className="mt-1 text-center text-[12px] text-slate-400">내 이름을 눌러 주세요</p>
              <div className="mt-4 space-y-2">
                {candidates.map((s) => {
                  const cls = s.class_id ? classMap[s.class_id] : null;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={saving}
                      data-testid={`kiosk-candidate-${s.id}`}
                      onClick={() => recordCheckin(s)}
                      className="w-full flex items-center justify-between gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:border-sky-400 hover:bg-sky-50 px-4 py-3.5 text-left transition-colors disabled:opacity-60"
                    >
                      <span className="min-w-0">
                        <span className="block text-lg font-extrabold text-slate-900 truncate">{s.student_name}</span>
                        <span className="block text-[12px] text-slate-500 truncate">
                          {cls?.class_name || '반 미배정'}
                        </span>
                      </span>
                      <LogIn className="w-5 h-5 text-sky-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={resetToKeypad}
                disabled={saving}
                className="mt-4 w-full rounded-2xl border border-slate-200 py-3 text-sm font-bold text-slate-500"
              >
                취소 · 다시 누르기
              </button>
            </div>
          ) : (
            <>
              <p className="text-center text-[15px] sm:text-base font-bold text-slate-800 break-keep">
                학생 PIN 4자리를 눌러 주세요
              </p>
              <p className="mt-0.5 text-center text-[12px] text-slate-400">
                등원 → 하원이 저절로 바뀌어요
              </p>

              {/* 4칸 표시 */}
              <div className="mt-4 flex items-center justify-center gap-2.5" data-testid="kiosk-display">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-extrabold tabular-nums ${
                      errorMsg
                        ? 'border-rose-300 bg-rose-50 text-rose-600'
                        : entry[i]
                          ? 'border-sky-400 bg-sky-50 text-slate-900'
                          : 'border-slate-200 bg-slate-50 text-slate-300'
                    }`}
                  >
                    {entry[i] ? '●' : ''}
                  </span>
                ))}
              </div>
              <div className="mt-2 h-5 text-center">
                {errorMsg ? (
                  <p className="text-[13px] font-bold text-rose-600 break-keep" data-testid="kiosk-error">
                    {errorMsg}
                  </p>
                ) : saving ? (
                  <p className="text-[13px] font-semibold text-sky-600">저장 중…</p>
                ) : null}
              </div>

              {/* 키패드 */}
              <div className="mt-2 grid grid-cols-3 gap-2.5 sm:gap-3">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    data-testid={`kiosk-key-${d}`}
                    onClick={() => onDigit(d)}
                    disabled={saving}
                    className="h-16 sm:h-[72px] rounded-2xl border border-slate-200 bg-white text-3xl font-extrabold text-slate-900 shadow-sm hover:bg-sky-50 active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onBackspace}
                  disabled={saving}
                  aria-label="한 칸 지우기"
                  data-testid="kiosk-back"
                  className="h-16 sm:h-[72px] rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 flex items-center justify-center hover:bg-slate-100 active:scale-95 transition-transform disabled:opacity-50"
                >
                  <Delete className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  data-testid="kiosk-key-0"
                  onClick={() => onDigit('0')}
                  disabled={saving}
                  className="h-16 sm:h-[72px] rounded-2xl border border-slate-200 bg-white text-3xl font-extrabold text-slate-900 shadow-sm hover:bg-sky-50 active:scale-95 transition-transform disabled:opacity-50"
                >
                  0
                </button>
                <div className="h-16 sm:h-[72px] rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                  <LogIn className="w-6 h-6 text-slate-300" />
                </div>
              </div>

              {students.length === 0 && (
                <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800 text-center break-keep">
                  아직 등록된 학생이 없어요. 원장님이 학생을 등록하면 바로 쓸 수 있어요.
                </p>
              )}
            </>
          )}
        </div>

        {/* 오늘의 등하원 */}
        <div className="mt-4 rounded-3xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-700">
              <Users className="w-4 h-4 text-slate-400" />
              오늘의 등하원
            </p>
            <p className="text-[11px] text-slate-400">최근 {recent.length}건</p>
          </div>
          {recent.length === 0 ? (
            <p className="mt-2 text-[12px] text-slate-400">아직 오늘 기록이 없어요.</p>
          ) : (
            <ul className="mt-2 space-y-1.5" data-testid="kiosk-recent">
              {recent.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex items-center gap-1.5 min-w-0">
                    {l.type === 'OUT' ? (
                      <LogOut className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <LogIn className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-800 truncate">{l.student_name}</span>
                    <span className={`text-[11px] font-semibold ${l.type === 'OUT' ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {l.type === 'OUT' ? '하원' : '등원'}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] tabular-nums text-slate-500">
                    {kstTimeLabel(l.checked_at || l.created_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          PLAYON 등·하원 키패드 ·{' '}
          <span style={{ color: accent }} className="font-semibold">
            {academy?.academy_code}
          </span>
        </p>
      </div>
    </div>
  );
}
