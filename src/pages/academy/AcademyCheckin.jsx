import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  QrCode,
  Copy,
  ExternalLink,
  Search,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  CalendarClock,
  RefreshCw,
} from 'lucide-react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import * as people from '@/lib/academyPeople';
import { publicSiteBase } from '@/lib/absenceLink';
import {
  ATTENDANCE_LOGS_COLLECTION,
  effectivePin,
  isCustomPin,
  kstToday,
  kstTimeLabel,
  pinUsageMap,
  summarizeDayLogs,
} from '@/lib/checkinKiosk';
import { copyText } from '@/lib/parentReport';
import { useLiveRefresh } from '@/lib/useLiveRefresh';

/**
 * AcademyCheckin — 등·하원 키패드 설정 (원장 화면 · 0원)
 *  · 태블릿·폰을 학원 입구에 두고 쓰는 키오스크 링크(#/kiosk/<학원코드>)를 복사한다.
 *  · 학생별 4자리 PIN을 확인·변경한다. (비우면 학생 번호 끝 4자리 자동)
 *  · 같은 PIN을 쓰는 학생이 있으면 알려 준다 — 키패드에서 이름을 골라 누르게 된다.
 */
export default function AcademyCheckin() {
  const { academy_code, academy_name, academy_id } = useCurrentAcademy();
  const { toast } = useToast();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [todayLogs, setTodayLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [pinDraft, setPinDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const kioskUrl = `${publicSiteBase()}#/kiosk/${encodeURIComponent(academy_code || '')}`;

  const load = useCallback(async () => {
    const [sRes, cRes] = await Promise.all([people.student_list(), people.class_list()]);
    if (sRes.success) setStudents(sRes.data.students || []);
    if (cRes.success) setClasses(cRes.data.classes || []);
    setLoading(false);
  }, []);

  const loadLogs = useCallback(async () => {
    if (!academy_id) return;
    try {
      if (isFirestore()) await refreshCollections([ATTENDANCE_LOGS_COLLECTION]);
      const rows = await base44.entities[ATTENDANCE_LOGS_COLLECTION].filter({ academy_id, date: kstToday() });
      setTodayLogs(rows || []);
    } catch (e) {
      setTodayLogs([]);
    }
  }, [academy_id]);

  useEffect(() => {
    load();
    loadLogs();
  }, [load, loadLogs]);

  useLiveRefresh(loadLogs, { collections: [ATTENDANCE_LOGS_COLLECTION], intervalMs: 15000, enabled: !!academy_id });

  const classMap = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'ACTIVE'),
    [students]
  );

  const usage = useMemo(() => pinUsageMap(activeStudents), [activeStudents]);

  const dupPins = useMemo(
    () => [...usage.entries()].filter(([, list]) => list.length > 1).map(([pin]) => pin),
    [usage]
  );

  const daySummary = useMemo(() => summarizeDayLogs(todayLogs, kstToday()), [todayLogs]);
  const inCount = [...daySummary.values()].filter((v) => v.in).length;
  const outCount = [...daySummary.values()].filter((v) => v.out).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = activeStudents.slice().sort((a, b) =>
      String(a.student_name || '').localeCompare(String(b.student_name || ''), 'ko')
    );
    if (!q) return base;
    return base.filter((s) => {
      const hay = `${s.student_name || ''} ${s.student_number || ''} ${effectivePin(s)} ${classMap[s.class_id]?.class_name || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeStudents, search, classMap]);

  const onCopyKiosk = async () => {
    const ok = await copyText(kioskUrl);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: ok ? '등·하원 키패드 링크를 복사했습니다.' : '링크를 복사하지 못했습니다.',
      description: ok ? '학원 입구 태블릿·폰 브라우저에 붙여넣어 열어 주세요. (로그인 불필요)' : undefined,
    });
  };

  const openPinEdit = (student) => {
    setEditing(student);
    setPinDraft(effectivePin(student));
  };

  const savePin = async () => {
    if (!editing || saving) return;
    const digits = String(pinDraft || '').replace(/\D/g, '');
    if (digits && !/^\d{4}$/.test(digits)) {
      toast({ variant: 'destructive', title: 'PIN은 숫자 4자리여야 합니다.' });
      return;
    }
    setSaving(true);
    const res = await people.student_update({ id: editing.id, checkin_pin: digits });
    setSaving(false);
    if (res.success) {
      toast({ title: `${editing.student_name} 학생 PIN을 저장했습니다.` });
      setEditing(null);
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || 'PIN을 저장하지 못했습니다.' });
    }
  };

  const resetPin = async () => {
    if (!editing || saving) return;
    setSaving(true);
    const res = await people.student_update({ id: editing.id, checkin_pin: '' });
    setSaving(false);
    if (res.success) {
      toast({ title: `${editing.student_name} 학생 PIN을 기본값(학생 번호 끝 4자리)으로 되돌렸습니다.` });
      setEditing(null);
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || 'PIN을 되돌리지 못했습니다.' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-slate-700" />
            등·하원 키패드
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            학생이 4자리 PIN을 누르면 등원·하원이 자동으로 기록됩니다. (0원 · 로그인 없이 태블릿에 띄워 두세요)
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link to="/academy/makeup">
            <CalendarClock className="w-4 h-4" />
            등하원 현황·보강
          </Link>
        </Button>
      </div>

      {/* 키오스크 링크 */}
      <Card className="border-sky-200 bg-sky-50/60 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-900">
            <KeyRound className="w-4 h-4" />
            학원 입구 태블릿에 이 링크를 열어 두세요
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input readOnly value={kioskUrl} className="bg-white font-mono text-xs" data-testid="kiosk-url" />
            <div className="flex gap-2 shrink-0">
              <Button onClick={onCopyKiosk} data-testid="kiosk-copy-btn">
                {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? '복사됨' : '링크 복사'}
              </Button>
              <Button asChild variant="outline" className="bg-white">
                <a href={kioskUrl} target="_blank" rel="noopener noreferrer" data-testid="kiosk-open-btn">
                  <ExternalLink className="w-4 h-4" />
                  키오스크 열기
                </a>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-white border border-sky-100 px-3 py-2">
              <p className="text-[11px] text-slate-400">오늘 등원</p>
              <p className="text-lg font-bold text-emerald-600">{inCount}명</p>
            </div>
            <div className="rounded-xl bg-white border border-sky-100 px-3 py-2">
              <p className="text-[11px] text-slate-400">오늘 하원</p>
              <p className="text-lg font-bold text-amber-600">{outCount}명</p>
            </div>
            <div className="rounded-xl bg-white border border-sky-100 px-3 py-2">
              <p className="text-[11px] text-slate-400">등록 학생</p>
              <p className="text-lg font-bold text-slate-800">{activeStudents.length}명</p>
            </div>
          </div>
          <p className="text-[11.5px] text-sky-800/80 break-keep">
            · PIN을 누를 때마다 <b>등원 → 하원</b>이 저절로 바뀝니다. · 같은 PIN을 쓰는 학생이 있으면 키패드에서 이름을 골라 누를 수 있어요.
            · 마지막 기록 시각: {todayLogs.length ? kstTimeLabel([...todayLogs].sort((a, b) => String(b.checked_at || '').localeCompare(String(a.checked_at || '')))[0]?.checked_at) : '아직 없음'}
          </p>
        </CardContent>
      </Card>

      {/* PIN 목록 */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">학생 PIN (4자리)</h2>
              <p className="text-xs text-slate-500">
                비워 두면 <b>학생 번호 끝 4자리</b>를 씁니다. 원하면 바꿀 수 있어요.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => { load(); loadLogs(); }}>
              <RefreshCw className="w-3.5 h-3.5" />
              새로고침
            </Button>
          </div>

          {dupPins.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 flex items-start gap-1.5" data-testid="dup-pin-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-keep">
                같은 PIN을 쓰는 학생이 있어요 ({dupPins.join(', ')}) — 키패드에서 이름을 골라 누르면 되고, 헷갈리면 PIN을 바꿔 주세요.
              </span>
            </div>
          )}

          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
            <Input
              className="pl-8"
              placeholder="이름 · 학생 번호 · PIN · 반 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="pin-search"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-2 font-medium">학생</th>
                  <th className="py-2 px-2 font-medium">반</th>
                  <th className="py-2 px-2 font-medium">학생 번호</th>
                  <th className="py-2 px-2 font-medium">등하원 PIN</th>
                  <th className="py-2 px-2 font-medium">오늘</th>
                  <th className="py-2 px-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">불러오는 중…</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">학생이 없습니다.</td></tr>
                ) : (
                  filtered.map((s) => {
                    const pin = effectivePin(s);
                    const dup = (usage.get(pin) || []).length > 1;
                    const day = daySummary.get(String(s.id));
                    return (
                      <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="py-2 px-2 font-medium text-slate-900">{s.student_name}</td>
                        <td className="py-2 px-2 text-slate-600">{classMap[s.class_id]?.class_name || '-'}</td>
                        <td className="py-2 px-2 font-mono text-xs text-slate-400">{s.student_number || '-'}</td>
                        <td className="py-2 px-2">
                          <span className={`inline-flex items-center rounded-lg px-2 py-0.5 font-mono text-sm font-bold ${dup ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800'}`}>
                            {pin}
                          </span>
                          {!isCustomPin(s) && <span className="ml-1.5 text-[10.5px] text-slate-400">기본</span>}
                        </td>
                        <td className="py-2 px-2 text-[12px] text-slate-500">
                          {day?.in ? `등원 ${kstTimeLabel(day.in)}` : '-'}
                          {day?.out ? ` · 하원 ${kstTimeLabel(day.out)}` : ''}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <Button size="sm" variant="ghost" onClick={() => openPinEdit(s)} data-testid={`pin-edit-${s.id}`}>
                            PIN 변경
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(v) => { if (!v && !saving) setEditing(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>등하원 PIN 변경</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm">
              <p className="font-semibold text-slate-900">{editing?.student_name}</p>
              <p className="text-xs text-slate-500">{classMap[editing?.class_id]?.class_name || '반 미배정'} · {editing?.student_number || '번호 없음'}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pin-draft">4자리 숫자 PIN</Label>
              <Input
                id="pin-draft"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="예: 1234"
                className="text-center text-2xl font-bold tracking-[0.4em] font-mono"
                data-testid="pin-draft"
              />
              <p className="text-[11.5px] text-slate-400">학생이 키패드에서 누를 번호예요. (숫자 4자리)</p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={resetPin} disabled={saving}>기본값으로</Button>
            <Button onClick={savePin} disabled={saving} data-testid="pin-save">
              {saving ? '저장 중…' : '저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
