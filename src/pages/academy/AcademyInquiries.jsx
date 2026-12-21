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
  UserPlus,
  Phone,
  ClipboardList,
  GraduationCap,
  Pencil,
  Trash2,
  CheckCircle2,
  ArrowRight,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import * as people from '@/lib/academyPeople';

/**
 * AcademyInquiries — 신규 상담 · 레벨테스트 & 반 배정 (원장 화면 · 0원)
 *
 * 흐름: 상담 대기 → 레벨테스트(점수·추천 반) → 등록 완료 / 보류
 *  · 1클릭 [학생·반으로 등록 전환] → StudentProfile 생성(기존 student_create 함수 재사용) + 추천 반 배정.
 *  · 저장 위치: AcademyConsultation (기존 학원·학생 데이터와 이어서 동작)
 */
const CONSULT_COLLECTION = 'AcademyConsultation';

const STATUS_META = {
  WAIT: { label: '상담 대기', badge: 'bg-slate-100 text-slate-700 border-slate-200', tile: 'bg-slate-100 text-slate-700' },
  LEVEL_TEST: { label: '레벨테스트', badge: 'bg-amber-100 text-amber-800 border-amber-200', tile: 'bg-amber-50 text-amber-700' },
  ENROLLED: { label: '등록 완료', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200', tile: 'bg-emerald-50 text-emerald-700' },
  HOLD: { label: '보류', badge: 'bg-rose-50 text-rose-700 border-rose-200', tile: 'bg-rose-50 text-rose-700' },
};
const STATUS_KEYS = ['WAIT', 'LEVEL_TEST', 'ENROLLED', 'HOLD'];
const SOURCES = ['지인 소개', '간판·전단', '온라인·블로그', '학원 행사', '기타'];

function emptyForm() {
  return {
    student_name: '',
    grade: '',
    parent_name: '',
    phone: '',
    source: '지인 소개',
    memo: '',
    status: 'WAIT',
  };
}

export default function AcademyInquiries() {
  const { academy_id } = useCurrentAcademy();
  const { toast } = useToast();

  const [rows, setRows] = useState([]);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // 신규/수정 다이얼로그
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  // 레벨테스트 기록 다이얼로그
  const [testTarget, setTestTarget] = useState(null);
  const [testScore, setTestScore] = useState('');
  const [testClassId, setTestClassId] = useState('');
  const [testMemo, setTestMemo] = useState('');
  const [testSaving, setTestSaving] = useState(false);

  // 등록 전환 중인 상담 id
  const [convertingId, setConvertingId] = useState('');

  const load = useCallback(async () => {
    if (!academy_id) return;
    try {
      if (isFirestore()) await refreshCollections([CONSULT_COLLECTION]);
      const [list, cRes, sRes] = await Promise.all([
        base44.entities[CONSULT_COLLECTION].filter({ academy_id }, '-created_date'),
        people.class_list(),
        people.student_list(),
      ]);
      setRows(list || []);
      if (cRes.success) setClasses(cRes.data.classes || []);
      if (sRes.success) setStudents(sRes.data.students || []);
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '상담 목록을 불러오지 못했습니다.' });
    }
    setLoading(false);
  }, [academy_id, toast]);

  useEffect(() => { load(); }, [load]);

  const classMap = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const counts = useMemo(() => {
    const c = { WAIT: 0, LEVEL_TEST: 0, ENROLLED: 0, HOLD: 0 };
    for (const r of rows) if (c[r.status] !== undefined) c[r.status] += 1;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== 'ALL' && r.status !== filter) return false;
      if (!q) return true;
      const hay = `${r.student_name || ''} ${r.grade || ''} ${r.parent_name || ''} ${r.phone || ''} ${r.memo || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, filter, search]);

  /* ---------- 신규/수정 ---------- */
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
  };
  const openEdit = (row) => {
    setEditing(row);
    setForm({
      student_name: row.student_name || '',
      grade: row.grade || '',
      parent_name: row.parent_name || '',
      phone: row.phone || '',
      source: row.source || '기타',
      memo: row.memo || '',
      status: row.status || 'WAIT',
    });
    setFormOpen(true);
  };
  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const saveForm = async () => {
    if (saving) return;
    if (!form.student_name.trim()) {
      toast({ variant: 'destructive', title: '학생 이름을 적어 주세요.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        academy_id,
        student_name: form.student_name.trim().slice(0, 30),
        grade: form.grade.trim().slice(0, 20),
        parent_name: form.parent_name.trim().slice(0, 30),
        phone: form.phone.trim().slice(0, 30),
        source: form.source || '기타',
        memo: form.memo.trim().slice(0, 500),
        status: form.status || 'WAIT',
      };
      if (editing) {
        await base44.entities[CONSULT_COLLECTION].update(editing.id, payload);
        toast({ title: '상담 기록을 수정했습니다.' });
      } else {
        await base44.entities[CONSULT_COLLECTION].create(payload);
        toast({ title: '신규 상담을 추가했습니다.', description: '레벨테스트를 기록하고 [학생·반으로 등록 전환]을 누르면 학생으로 등록됩니다.' });
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '저장하지 못했습니다.' });
    }
    setSaving(false);
  };

  const deleteRow = async () => {
    if (!editing || saving) return;
    if (!window.confirm(`${editing.student_name} 상담 기록을 삭제할까요?`)) return;
    setSaving(true);
    try {
      await base44.entities[CONSULT_COLLECTION].delete(editing.id);
      toast({ title: '상담 기록을 삭제했습니다.' });
      setFormOpen(false);
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '삭제하지 못했습니다.' });
    }
    setSaving(false);
  };

  /* ---------- 레벨테스트 기록 ---------- */
  const openTest = (row) => {
    setTestTarget(row);
    setTestScore(row.level_test_score === null || row.level_test_score === undefined ? '' : String(row.level_test_score));
    setTestClassId(row.recommended_class_id || '');
    setTestMemo(row.memo || '');
  };

  const saveTest = async () => {
    if (!testTarget || testSaving) return;
    const scoreNum = testScore === '' ? null : Number(testScore);
    if (scoreNum !== null && (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100)) {
      toast({ variant: 'destructive', title: '점수는 0~100 사이 숫자로 적어 주세요.' });
      return;
    }
    setTestSaving(true);
    try {
      const cls = testClassId ? classMap[testClassId] : null;
      const nextStatus = testTarget.status === 'WAIT' || testTarget.status === 'HOLD' ? 'LEVEL_TEST' : testTarget.status;
      await base44.entities[CONSULT_COLLECTION].update(testTarget.id, {
        level_test_score: scoreNum,
        recommended_class_id: cls ? cls.id : null,
        recommended_class_name: cls ? cls.class_name : '',
        memo: testMemo.trim().slice(0, 500),
        status: nextStatus,
      });
      toast({ title: '레벨테스트 결과를 저장했습니다.' });
      setTestTarget(null);
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '저장하지 못했습니다.' });
    }
    setTestSaving(false);
  };

  const changeStatus = async (row, status) => {
    if (row.status === status) return;
    try {
      await base44.entities[CONSULT_COLLECTION].update(row.id, { status });
      toast({ title: `${row.student_name} · ${STATUS_META[status].label}로 바꿨습니다.` });
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '상태를 바꾸지 못했습니다.' });
    }
  };

  /* ---------- 1클릭 등록 전환 ---------- */
  const convertToStudent = async (row) => {
    if (convertingId) return;
    if (row.converted_student_id) {
      toast({ title: '이미 학생으로 등록되었습니다.' });
      return;
    }
    if (!row.student_name) {
      toast({ variant: 'destructive', title: '학생 이름이 없습니다.' });
      return;
    }
    if (!row.recommended_class_id) {
      toast({
        variant: 'destructive',
        title: '먼저 [레벨테스트 기록]에서 추천 반을 골라 주세요.',
        description: '추천 반이 있어야 등록과 동시에 반 배정까지 한 번에 됩니다.',
      });
      return;
    }
    if (!window.confirm(`${row.student_name} 학생을 ${row.recommended_class_name || '추천 반'}으로 등록할까요?`)) return;
    setConvertingId(row.id);
    try {
      const score = Number(row.level_test_score);
      const level = row.level_test_score === null || row.level_test_score === undefined || isNaN(score)
        ? '신규'
        : score >= 80 ? '고급' : score >= 60 ? '중급' : '초급';
      const res = await people.student_create({
        student_name: row.student_name,
        class_id: row.recommended_class_id,
        level,
        checkin_pin: '',
      });
      if (!res.success) {
        throw new Error(res.error_message || '학생 등록에 실패했습니다.');
      }
      const created = res.data?.student;
      await base44.entities[CONSULT_COLLECTION].update(row.id, {
        status: 'ENROLLED',
        converted_student_id: created?.id || '',
        enrolled_at: new Date().toISOString(),
      });
      toast({
        title: `${row.student_name} 학생이 등록되었습니다!`,
        description: `${row.recommended_class_name || '추천 반'} 배정 완료 · 학생관리에서 확인할 수 있어요.`,
      });
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '등록 전환에 실패했습니다.' });
    }
    setConvertingId('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-slate-700" />
            신규 상담 · 레벨테스트
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            상담 대기 → 레벨테스트 → 등록 완료 / 보류. 1클릭으로 학생·반까지 등록 전환됩니다. (0원)
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={load}>
            <RefreshCw className="w-3.5 h-3.5" />
            새로고침
          </Button>
          <Button onClick={openCreate} data-testid="consult-new">
            <Plus className="w-4 h-4" />
            신규 상담 추가
          </Button>
        </div>
      </div>

      {/* 상태 요약 타일 (누르면 필터) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" data-testid="consult-summary">
        {STATUS_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter((prev) => (prev === k ? 'ALL' : k))}
            data-testid={`consult-tile-${k}`}
            className={`rounded-xl px-3 py-2.5 text-left ${STATUS_META[k].tile} ${filter === k ? 'ring-2 ring-slate-900/70' : ''}`}
          >
            <p className="text-2xl font-extrabold leading-tight">{counts[k]}</p>
            <p className="text-[12px] font-semibold mt-0.5">{STATUS_META[k].label}</p>
          </button>
        ))}
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className={`rounded-full px-3 py-1 text-[12.5px] font-semibold border ${filter === 'ALL' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                전체 {rows.length}
              </button>
              {STATUS_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-full px-3 py-1 text-[12.5px] font-semibold border ${filter === k ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                >
                  {STATUS_META[k].label} {counts[k]}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
              <Input
                className="pl-8"
                placeholder="이름 · 연락처 · 메모 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">불러오는 중…</p>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              <ClipboardList className="w-8 h-8 mx-auto text-slate-200 mb-2" />
              <p className="text-sm">{rows.length === 0 ? '아직 신규 상담이 없어요. [신규 상담 추가]로 첫 상담을 적어 보세요.' : '조건에 맞는 상담이 없습니다.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="consult-cards">
              {filtered.map((r) => {
                const meta = STATUS_META[r.status] || STATUS_META.WAIT;
                const converted = !!r.converted_student_id || r.status === 'ENROLLED';
                return (
                  <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col gap-2 shadow-sm" data-testid={`consult-card-${r.id}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold text-slate-900 truncate">
                          {r.student_name}
                          {r.grade ? <span className="ml-1.5 text-[12px] font-semibold text-slate-500">{r.grade}</span> : null}
                        </p>
                        <p className="text-[11.5px] text-slate-400 mt-0.5 truncate">
                          {r.source ? `${r.source}` : '유입 경로 없음'}
                          {r.created_date ? ` · ${String(r.created_date).slice(0, 10)}` : ''}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                        {meta.label}
                      </span>
                    </div>

                    {(r.parent_name || r.phone) && (
                      <div className="text-[12.5px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {r.parent_name && <span>학부모 {r.parent_name}</span>}
                        {r.phone && (
                          <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-blue-600 font-semibold">
                            <Phone className="w-3 h-3" />
                            {r.phone}
                          </a>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-2 text-[12.5px] space-y-0.5">
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                        레벨테스트 점수:{' '}
                        <b className={r.level_test_score !== null && r.level_test_score !== undefined ? 'text-slate-900' : 'text-slate-400'}>
                          {r.level_test_score !== null && r.level_test_score !== undefined ? `${r.level_test_score}점` : '아직 없음'}
                        </b>
                      </p>
                      <p className="text-slate-700">
                        추천 반:{' '}
                        <b className={r.recommended_class_id ? 'text-indigo-700' : 'text-slate-400'}>
                          {r.recommended_class_name || (r.recommended_class_id ? (classMap[r.recommended_class_id]?.class_name || '반 정보 없음') : '아직 없음')}
                        </b>
                      </p>
                    </div>

                    {r.memo && <p className="text-[12px] text-slate-500 whitespace-pre-wrap line-clamp-3 break-keep">{r.memo}</p>}

                    {converted ? (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[12px] text-emerald-800 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          학생으로 등록되었습니다
                        </span>
                        <Link to="/academy/students" className="font-bold text-emerald-700 hover:underline whitespace-nowrap">
                          학생관리 →
                        </Link>
                      </div>
                    ) : null}

                    <div className="mt-auto pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" className="h-8 text-[12px]" onClick={() => openTest(r)} data-testid={`consult-test-${r.id}`}>
                        <GraduationCap className="w-3.5 h-3.5" />
                        레벨테스트 기록
                      </Button>
                      {!converted && (
                        <Button
                          size="sm"
                          className="h-8 text-[12px] bg-indigo-600 hover:bg-indigo-700"
                          disabled={convertingId === r.id}
                          onClick={() => convertToStudent(r)}
                          data-testid={`consult-convert-${r.id}`}
                        >
                          {convertingId === r.id ? '등록 중…' : '학생·반으로 등록 전환'}
                          {convertingId === r.id ? null : <ArrowRight className="w-3.5 h-3.5" />}
                        </Button>
                      )}
                      <Select value={r.status} onValueChange={(v) => changeStatus(r, v)}>
                        <SelectTrigger className="h-8 w-[104px] text-[11.5px]" data-testid={`consult-status-${r.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_KEYS.map((k) => (
                            <SelectItem key={k} value={k}>{STATUS_META[k].label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="ghost" className="h-8 ml-auto text-slate-400" onClick={() => openEdit(r)} aria-label="수정">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 신규/수정 다이얼로그 */}
      <Dialog open={formOpen} onOpenChange={(v) => { if (!v && !saving) setFormOpen(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? '상담 기록 수정' : '신규 상담 추가'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cf-name">학생 이름 *</Label>
                <Input id="cf-name" value={form.student_name} onChange={(e) => setField('student_name', e.target.value)} maxLength={30} placeholder="예: 김하늘" data-testid="consult-form-name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cf-grade">학년</Label>
                <Input id="cf-grade" value={form.grade} onChange={(e) => setField('grade', e.target.value)} maxLength={20} placeholder="예: 초5" data-testid="consult-form-grade" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cf-parent">학부모 이름</Label>
                <Input id="cf-parent" value={form.parent_name} onChange={(e) => setField('parent_name', e.target.value)} maxLength={30} placeholder="선택" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cf-phone">연락처</Label>
                <Input id="cf-phone" value={form.phone} onChange={(e) => setField('phone', e.target.value)} maxLength={30} placeholder="010-0000-0000" inputMode="tel" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>유입 경로</Label>
                <Select value={form.source} onValueChange={(v) => setField('source', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {editing && (
                <div className="space-y-1.5">
                  <Label>상태</Label>
                  <Select value={form.status} onValueChange={(v) => setField('status', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_KEYS.map((k) => <SelectItem key={k} value={k}>{STATUS_META[k].label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cf-memo">상담 메모</Label>
              <Textarea id="cf-memo" rows={3} value={form.memo} onChange={(e) => setField('memo', e.target.value)} maxLength={500} placeholder="예: 초등 5학년, 파닉스 복습 필요 · 화·목 저녁 가능" data-testid="consult-form-memo" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            {editing && (
              <Button variant="ghost" className="text-rose-600 hover:text-rose-700 mr-auto" onClick={deleteRow} disabled={saving}>
                <Trash2 className="w-4 h-4" />
                삭제
              </Button>
            )}
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>취소</Button>
            <Button onClick={saveForm} disabled={saving} data-testid="consult-form-save">
              {saving ? '저장 중…' : editing ? '수정' : '추가'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 레벨테스트 기록 다이얼로그 */}
      <Dialog open={!!testTarget} onOpenChange={(v) => { if (!v && !testSaving) setTestTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>레벨테스트 기록 · 추천 반</DialogTitle>
          </DialogHeader>
          {testTarget && (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <p className="font-semibold text-slate-900">{testTarget.student_name} {testTarget.grade ? `· ${testTarget.grade}` : ''}</p>
                <p className="text-xs text-slate-500">현재 상태: {STATUS_META[testTarget.status]?.label || testTarget.status}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="lt-score">레벨테스트 점수 (0~100)</Label>
                  <Input
                    id="lt-score"
                    type="number"
                    min={0}
                    max={100}
                    value={testScore}
                    onChange={(e) => setTestScore(e.target.value)}
                    placeholder="예: 78"
                    data-testid="consult-test-score"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>추천 반</Label>
                  <Select value={testClassId || 'none'} onValueChange={(v) => setTestClassId(v === 'none' ? '' : v)}>
                    <SelectTrigger data-testid="consult-test-class">
                      <SelectValue placeholder="반 선택" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">아직 없음</SelectItem>
                      {classes.filter((c) => c.status === 'ACTIVE').map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.class_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lt-memo">테스트 메모 · 상담 기록</Label>
                <Textarea id="lt-memo" rows={3} value={testMemo} maxLength={500} onChange={(e) => setTestMemo(e.target.value)} placeholder="예: 알파벳 읽기 가능, 기초 회화부터 시작하면 좋음" />
              </div>
              <p className="text-[11.5px] text-slate-400 break-keep">
                저장하면 상태가 <b>레벨테스트</b>로 바뀌고, 카드에서 [학생·반으로 등록 전환]을 누르면 추천 반으로 바로 배정됩니다.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestTarget(null)} disabled={testSaving}>취소</Button>
            <Button onClick={saveTest} disabled={testSaving} data-testid="consult-test-save">
              {testSaving ? '저장 중…' : '저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
