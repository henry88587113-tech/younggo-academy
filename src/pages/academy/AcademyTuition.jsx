import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import * as people from '@/lib/academyPeople';
import * as attendanceApi from '@/lib/academyAttendance';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  loadPayments,
  savePayments,
  loadOverrides,
  saveOverrides,
  monthKey,
  monthLabel,
  shiftMonth,
  computeRow,
  buildSiblingGroups,
  countMakeups,
  formatWon,
  buildUnpaidMessage,
} from '@/lib/tuition';
import { copyText } from '@/lib/parentReport';
import {
  Wallet,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Settings2,
  AlertCircle,
  MessageSquareText,
  Users,
} from 'lucide-react';

const LEVELS = ['초급', '중급', '고급'];

const STATUS_TONE = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  unpaid: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function AcademyTuition() {
  const { academy_id, academy_name, academy_role } = useCurrentAcademy();
  const { toast } = useToast();
  const [month, setMonth] = useState(monthKey());
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [payments, setPayments] = useState({});
  const [overrides, setOverrides] = useState({});
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftSettings, setDraftSettings] = useState(DEFAULT_SETTINGS);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [sRes, cRes, aRes] = await Promise.all([
      people.student_list(),
      people.class_list(),
      attendanceApi.listAssignments({}),
    ]);
    if (sRes.success) {
      setStudents((sRes.data.students || []).filter((s) => s.status === 'ACTIVE'));
    } else {
      setError(sRes.error_message || '학생 목록을 불러오지 못했습니다.');
    }
    if (cRes.success) setClasses(cRes.data.classes || []);
    if (aRes && aRes.ok) setAssignments(aRes.assignments || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!academy_id) return;
    setSettings(loadSettings(academy_id));
    setPayments(loadPayments(academy_id, month));
    setOverrides(loadOverrides(academy_id, month));
  }, [academy_id, month]);

  const classById = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const siblingGroups = useMemo(() => buildSiblingGroups(students), [students]);
  const makeupCounts = useMemo(
    () => countMakeups(assignments, students, month),
    [assignments, students, month]
  );

  const rows = useMemo(() => {
    return students
      .map((s) =>
        computeRow(s, { month, settings, overrides, makeupCountByStudent: makeupCounts, siblingGroups })
      )
      .sort((a, b) => String(a.student_number).localeCompare(String(b.student_number)));
  }, [students, month, settings, overrides, makeupCounts, siblingGroups]);

  const filteredRows = useMemo(() => {
    const kw = search.trim();
    return rows.filter((r) => {
      const paid = !!payments[r.student_id]?.paid;
      if (filter === 'unpaid' && paid) return false;
      if (filter === 'paid' && !paid) return false;
      if (kw && !r.student_name.includes(kw)) return false;
      return true;
    });
  }, [rows, filter, search, payments]);

  const summary = useMemo(() => {
    let billed = 0;
    let paidAmount = 0;
    let unpaidAmount = 0;
    let unpaidCount = 0;
    let discountTotal = 0;
    for (const r of rows) {
      billed += r.total;
      discountTotal += r.siblingDiscount + r.longTermDiscount + r.prorationReduction + r.makeupDeduction;
      if (payments[r.student_id]?.paid) paidAmount += r.total;
      else {
        unpaidAmount += r.total;
        unpaidCount += 1;
      }
    }
    return { billed, paidAmount, unpaidAmount, unpaidCount, discountTotal };
  }, [rows, payments]);

  const unpaidRows = rows.filter((r) => !payments[r.student_id]?.paid);

  function togglePaid(row) {
    const next = {
      ...payments,
      [row.student_id]: {
        ...(payments[row.student_id] || {}),
        paid: !payments[row.student_id]?.paid,
        paidAt: new Date().toISOString(),
      },
    };
    setPayments(next);
    savePayments(academy_id, month, next);
  }

  function onCopyOne(row) {
    const text = buildUnpaidMessage({
      academyName: academy_name,
      studentName: row.student_name,
      month,
      amount: row.total,
    });
    copyText(text).then((ok) => {
      if (ok) {
        setCopiedId(row.student_id);
        setTimeout(() => setCopiedId(null), 2000);
      } else {
        toast({ variant: 'destructive', title: '복사하지 못했습니다.' });
      }
    });
  }

  async function copyAllUnpaid() {
    if (unpaidRows.length === 0) {
      toast({ title: '미납자가 없습니다.' });
      return;
    }
    const text = unpaidRows
      .map((r) => buildUnpaidMessage({ academyName: academy_name, studentName: r.student_name, month, amount: r.total }))
      .join('\n\n');
    const ok = await copyText(text);
    toast({
      variant: ok ? undefined : 'destructive',
      title: ok ? `미납자 ${unpaidRows.length}명 안내 문구를 복사했습니다.` : '복사하지 못했습니다.',
    });
  }

  function openSettings() {
    setDraftSettings(JSON.parse(JSON.stringify(settings)));
    setSettingsOpen(true);
  }

  function applySettings() {
    const next = {
      ...draftSettings,
      baseFees: {
        초급: Number(draftSettings.baseFees['초급']) || 0,
        중급: Number(draftSettings.baseFees['중급']) || 0,
        고급: Number(draftSettings.baseFees['고급']) || 0,
      },
      siblingRate: Number(draftSettings.siblingRate) || 0,
      longTermRate: Number(draftSettings.longTermRate) || 0,
      longTermMonths: Number(draftSettings.longTermMonths) || 0,
      makeupUnit: Number(draftSettings.makeupUnit) || 0,
    };
    setSettings(next);
    saveSettings(academy_id, next);
    setSettingsOpen(false);
    toast({ title: '수납 기준을 저장했습니다.' });
  }

  function applyOverride(studentId, patch) {
    const next = { ...overrides, [studentId]: { ...(overrides[studentId] || {}), ...patch } };
    setOverrides(next);
    saveOverrides(academy_id, month, next);
  }

  if (academy_role === 'TEACHER') {
    return (
      <div className="max-w-xl">
        <Card className="border-slate-200">
          <CardContent className="p-6 text-sm text-slate-600">
            원생 수납관리는 원장/관리자만 사용할 수 있습니다.
          </CardContent>
        </Card>
      </div>
    );
  }

  const adjustRow = adjustTarget ? rows.find((r) => r.student_id === adjustTarget) : null;

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">원생 수납관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            수강료 정산 · 형제/장기 할인 · 중도 등록 일할 · 보강 차감 자동 계산
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openSettings}>
            <Settings2 className="w-4 h-4 mr-1.5" />
            수납 기준
          </Button>
          <Button size="sm" variant="outline" onClick={copyAllUnpaid}>
            <MessageSquareText className="w-4 h-4 mr-1.5" />
            미납자 전체 문자
          </Button>
        </div>
      </div>

      {/* 월 이동 + 요약 */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setMonth(shiftMonth(month, -1))}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <p className="text-sm font-semibold text-slate-900 min-w-[108px] text-center">{monthLabel(month)}</p>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setMonth(shiftMonth(month, 1))}>
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="text-xs text-slate-400" onClick={() => setMonth(monthKey())}>
                이번 달
              </Button>
            </div>
            <Badge variant="outline" className="hidden sm:inline-flex text-[10px] text-slate-500">
              <Users className="w-3 h-3 mr-1" />
              원생 {rows.length}명
            </Badge>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-lg bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">청구 총액</p>
              <p className="text-lg font-semibold text-slate-900 mt-0.5">{formatWon(summary.billed)}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 px-3 py-2.5">
              <p className="text-[11px] text-emerald-600">수납 완료</p>
              <p className="text-lg font-semibold text-emerald-700 mt-0.5">{formatWon(summary.paidAmount)}</p>
            </div>
            <div className="rounded-lg bg-rose-50 px-3 py-2.5">
              <p className="text-[11px] text-rose-600">미납 {summary.unpaidCount}명</p>
              <p className="text-lg font-semibold text-rose-700 mt-0.5">{formatWon(summary.unpaidAmount)}</p>
            </div>
            <div className="rounded-lg bg-indigo-50 px-3 py-2.5">
              <p className="text-[11px] text-indigo-600">자동 할인·차감</p>
              <p className="text-lg font-semibold text-indigo-700 mt-0.5">-{formatWon(summary.discountTotal)}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 overflow-hidden">
              {[
                { key: 'all', label: '전체' },
                { key: 'unpaid', label: '미납만' },
                { key: 'paid', label: '완납만' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`px-3 py-1.5 text-xs font-medium ${filter === t.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="학생 이름 검색"
              className="h-8 w-[160px] text-sm"
            />
            <span className="text-[11px] text-slate-400">
              형제 할인 {settings.siblingRate}% · 장기({settings.longTermMonths}개월↑) {settings.longTermRate}% · 보강 1회 {formatWon(settings.makeupUnit)} 차감
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 정산표 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-slate-500" />
            원생별 수강료 정산표
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-2 py-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="py-6 text-sm text-rose-600 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">
              조건에 맞는 원생이 없습니다.
            </div>
          ) : (
            <>
              {/* Desktop */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] text-slate-400 border-b border-slate-100">
                      <th className="py-2 px-2 font-medium">원생</th>
                      <th className="py-2 px-2 font-medium text-right">기본</th>
                      <th className="py-2 px-2 font-medium text-right">형제</th>
                      <th className="py-2 px-2 font-medium text-right">장기</th>
                      <th className="py-2 px-2 font-medium text-right">일할</th>
                      <th className="py-2 px-2 font-medium text-right">보강</th>
                      <th className="py-2 px-2 font-medium text-right">청구액</th>
                      <th className="py-2 px-2 font-medium">상태</th>
                      <th className="py-2 px-2 font-medium">관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((r) => {
                      const paid = !!payments[r.student_id]?.paid;
                      const cls = classById[r.class_id];
                      return (
                        <tr key={r.student_id} className="border-b border-slate-50 hover:bg-slate-50/60">
                          <td className="py-2.5 px-2">
                            <div className="font-medium text-slate-900">{r.student_name}</div>
                            <div className="text-[11px] text-slate-400">
                              {cls ? cls.class_name : '반 미배정'} · {r.level}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-600">{formatWon(r.base)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-500">
                            {r.siblingDiscount ? `-${formatWon(r.siblingDiscount)}` : '-'}
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-500">
                            {r.longTermDiscount ? `-${formatWon(r.longTermDiscount)}` : '-'}
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-500">
                            {r.prorationReduction ? (
                              <span title={`${r.prorationDays}일분 청구`}>-{formatWon(r.prorationReduction)}</span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-500">
                            {r.makeupDeduction ? `-${formatWon(r.makeupDeduction)}` : '-'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-semibold text-slate-900">{formatWon(r.total)}</td>
                          <td className="py-2.5 px-2">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${paid ? STATUS_TONE.paid : STATUS_TONE.unpaid}`}>
                              {paid ? '완납' : '미납'}
                            </span>
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-1">
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => togglePaid(r)}>
                                {paid ? '완납 취소' : '완납'}
                              </Button>
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => onCopyOne(r)}>
                                {copiedId === r.student_id ? <Check className="w-3 h-3 mr-0.5" /> : <Copy className="w-3 h-3 mr-0.5" />}
                                문자
                              </Button>
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-slate-400" onClick={() => setAdjustTarget(r.student_id)}>
                                조정
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile */}
              <div className="md:hidden space-y-2">
                {filteredRows.map((r) => {
                  const paid = !!payments[r.student_id]?.paid;
                  const cls = classById[r.class_id];
                  return (
                    <div key={r.student_id} className="rounded-lg border border-slate-100 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{r.student_name}</p>
                          <p className="text-[11px] text-slate-400">{cls ? cls.class_name : '반 미배정'} · {r.level}</p>
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border shrink-0 ${paid ? STATUS_TONE.paid : STATUS_TONE.unpaid}`}>
                          {paid ? '완납' : '미납'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">청구액</span>
                        <span className="font-semibold text-slate-900">{formatWon(r.total)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                        <span className="rounded bg-slate-50 px-1.5 py-0.5">기본 {formatWon(r.base)}</span>
                        {r.siblingDiscount > 0 && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-600">형제 -{formatWon(r.siblingDiscount)}</span>}
                        {r.longTermDiscount > 0 && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-600">장기 -{formatWon(r.longTermDiscount)}</span>}
                        {r.prorationReduction > 0 && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-600">일할 -{formatWon(r.prorationReduction)}</span>}
                        {r.makeupDeduction > 0 && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-600">보강 -{formatWon(r.makeupDeduction)}</span>}
                      </div>
                      <div className="flex gap-1.5 pt-1 border-t border-slate-100">
                        <Button size="sm" variant="outline" className="flex-1 h-7 text-[11px]" onClick={() => togglePaid(r)}>
                          {paid ? '완납 취소' : '완납 처리'}
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1 h-7 text-[11px]" onClick={() => onCopyOne(r)}>
                          {copiedId === r.student_id ? '복사됨' : '미납 문자'}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-[11px] text-slate-400" onClick={() => setAdjustTarget(r.student_id)}>
                          조정
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <p className="text-[11px] text-slate-400 pt-3 leading-relaxed">
            · 형제 할인은 같은 성(姓) 원생이 2명 이상일 때 자동 적용됩니다. (조정에서 개별 ON/OFF)
            <br />
            · 보강 차감은 이번 달 발급된 [보강] 숙제 개수로 자동 계산됩니다.
            <br />
            · 완납 여부는 이 브라우저에 저장되며, 실제 수납 시스템 연동 시 자동 동기화됩니다.
          </p>
        </CardContent>
      </Card>

      {/* 수납 기준 설정 */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">수납 기준 설정</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((lv) => (
                <div key={lv} className="space-y-1">
                  <Label className="text-xs">{lv} 월 수강료</Label>
                  <Input
                    type="number"
                    value={draftSettings.baseFees[lv]}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        baseFees: { ...s.baseFees, [lv]: e.target.value },
                      }))
                    }
                    className="h-8 text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">형제 할인 (%)</Label>
                <Input
                  type="number"
                  value={draftSettings.siblingRate}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, siblingRate: e.target.value }))}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">장기 할인 (%)</Label>
                <Input
                  type="number"
                  value={draftSettings.longTermRate}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, longTermRate: e.target.value }))}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">장기 기준 (개월)</Label>
                <Input
                  type="number"
                  value={draftSettings.longTermMonths}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, longTermMonths: e.target.value }))}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">보강 1회 차감액</Label>
                <Input
                  type="number"
                  value={draftSettings.makeupUnit}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, makeupUnit: e.target.value }))}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              할인율·차감액을 바꾸면 정산표가 즉시 다시 계산됩니다.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>취소</Button>
            <Button onClick={applySettings}>저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 개별 조정 */}
      <Dialog open={!!adjustRow} onOpenChange={(v) => { if (!v) setAdjustTarget(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">{adjustRow?.student_name} 수납 조정</DialogTitle>
          </DialogHeader>
          {adjustRow && (
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
                <span>청구액</span>
                <span className="text-sm font-semibold text-slate-900">{formatWon(adjustRow.total)}</span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-800">형제 할인 {settings.siblingRate}%</p>
                  <p className="text-[11px] text-slate-400">자동 감지: {adjustRow.siblingOn ? '적용 중' : '미적용'}</p>
                </div>
                <Switch
                  checked={adjustRow.siblingOn}
                  onCheckedChange={(v) => applyOverride(adjustRow.student_id, { sibling: !!v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-800">장기 할인 {settings.longTermRate}%</p>
                  <p className="text-[11px] text-slate-400">
                    등록일 {String(adjustRow.joined_at || '').slice(0, 10) || '-'} · {settings.longTermMonths}개월 이상
                  </p>
                </div>
                <Switch
                  checked={adjustRow.longTermOn}
                  onCheckedChange={(v) => applyOverride(adjustRow.student_id, { longTerm: !!v })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">중도 등록일 (일할 계산)</Label>
                <Input
                  type="date"
                  value={adjustRow.override?.midMonthDate || ''}
                  onChange={(e) => applyOverride(adjustRow.student_id, { midMonthDate: e.target.value })}
                  className="h-8 text-sm"
                />
                <p className="text-[11px] text-slate-400">
                  {adjustRow.prorationDays
                    ? `${monthLabel(month)} 중 ${adjustRow.prorationDays}일분만 청구 (${formatWon(adjustRow.prorationReduction)} 차감)`
                    : '등록일이 이번 달이 아니면 일할이 적용되지 않습니다.'}
                </p>
              </div>
              <div className="rounded-lg bg-indigo-50 px-3 py-2 text-[11.5px] text-indigo-700">
                보강 차감: {adjustRow.makeupCount}회 × {formatWon(settings.makeupUnit)} = -
                {formatWon(adjustRow.makeupDeduction)}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setAdjustTarget(null)}>확인</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
