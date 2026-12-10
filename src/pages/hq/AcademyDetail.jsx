import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { hq_updateAcademy } from '@/lib/hqAcademy';
import { ArrowLeft, Save, Pencil, CheckCircle2, X, Rocket, Crosshair } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import AcademySiteButton from '@/components/hq/AcademySiteButton';
import { useAcademySiteConfigMap } from '@/lib/academySiteStatus';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import AcademyOperationalSummary from '@/components/hq/academy-detail/AcademyOperationalSummary';
import AcademyQuickActions from '@/components/hq/academy-detail/AcademyQuickActions';
import AcademyWebsiteStatus from '@/components/hq/academy-detail/AcademyWebsiteStatus';
import AcademyRecentLogs from '@/components/hq/academy-detail/AcademyRecentLogs';

const STATUS_OPTIONS = ['ACTIVE', 'SUSPENDED', 'TEST', 'TERMINATED'];
const CONTRACT_OPTIONS = ['TRIAL', 'ACTIVE', 'OVERDUE', 'TERMINATED'];

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
      <div className="text-sm text-slate-900">{children}</div>
    </div>
  );
}

export default function AcademyDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { selectedAcademy, selectAcademy } = useSelectedAcademy();
  const isSelected = selectedAcademy?.id === id;
  const { map: siteConfigMap } = useAcademySiteConfigMap();

  const [academy, setAcademy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    setLoadError(null);
    base44.entities.Academy.get(id)
      .then((data) => {
        setAcademy(data);
        setForm({
          academy_name: data.academy_name,
          status: data.status,
          contract_status: data.contract_status,
        });
      })
      .catch((err) => {
        setLoadError(err?.message || 'ACADEMY-LOAD-FAILED');
        setAcademy(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await hq_updateAcademy(id, {
        academy_name: form.academy_name.trim(),
        status: form.status,
        contract_status: form.contract_status,
      });
      setAcademy(updated);
      setEditing(false);
      toast({ title: '학원 정보가 수정되었습니다.' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: '수정 실패',
        description: err?.message || 'ACADEMY-VALIDATION-FAILED',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!academy) {
    return (
      <div className="text-center py-20 space-y-3">
        <p className="text-slate-500">
          {loadError
            ? `학원 조회 중 오류가 발생했습니다. (${loadError})`
            : '학원을 찾을 수 없습니다. (ACADEMY-NOT-FOUND)'}
        </p>
        <Button asChild variant="outline">
          <Link to="/hq/academies">학원 목록으로</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-slate-500">
            <Link to="/hq/academies">
              <ArrowLeft className="w-4 h-4 mr-1" />
              학원 목록으로
            </Link>
          </Button>
          <h1 className="text-xl font-semibold text-slate-900">{academy.academy_name}</h1>
          <p className="text-sm text-slate-400 font-mono mt-0.5">{academy.academy_code}</p>
        </div>
        <div className="flex items-center gap-2">
          {isSelected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-sm font-medium">
              <CheckCircle2 className="w-4 h-4" />
              현재 선택된 학원
            </span>
          ) : (
            <Button
              variant="outline"
              onClick={() => selectAcademy({
                id: academy.id,
                academy_code: academy.academy_code,
                academy_name: academy.academy_name,
                primary_color: academy.primary_color,
              })}
            >
              <Crosshair className="w-4 h-4 mr-1.5" />
              관리 대상으로 선택
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to={`/hq/academies/${academy.id}/onboarding`}>
              <Rocket className="w-4 h-4 mr-1.5" />
              개통(Onboarding)
            </Link>
          </Button>
          <AcademySiteButton
            code={academy.academy_code}
            published={siteConfigMap[academy.id]?.published ?? null}
            label="홈페이지 보기"
          />
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">학원 정보</CardTitle>
          {!editing ? (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="w-4 h-4 mr-1.5" />
              수정
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                <X className="w-4 h-4 mr-1" />
                취소
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                <Save className="w-4 h-4 mr-1.5" />
                {saving ? '저장 중...' : '저장'}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {!editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <div className="sm:col-span-2 flex items-center gap-4 pb-4 border-b border-slate-100">
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: academy.primary_color || '#2563EB' }}
                >
                  <span className="text-white text-lg font-semibold">
                    {(academy.academy_name || '?').charAt(0)}
                  </span>
                </div>
                <div>
                  <p className="text-base font-semibold text-slate-900">{academy.academy_name}</p>
                  <p className="text-sm text-slate-400 font-mono">{academy.academy_code}</p>
                </div>
              </div>
              <Field label="학원코드">
                <span className="font-mono">{academy.academy_code}</span>
              </Field>
              <Field label="학원명">{academy.academy_name}</Field>
              <Field label="학원 운영 상태"><StatusBadge value={academy.status} /></Field>
              <Field label="서비스 계약 상태"><ContractBadge value={academy.contract_status} /></Field>
              <Field label="대표색상">
                <div className="flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded border border-slate-200"
                    style={{ backgroundColor: academy.primary_color }}
                  />
                  <span className="font-mono text-xs">{academy.primary_color}</span>
                </div>
              </Field>
              <Field label="보조색상">
                <div className="flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded border border-slate-200"
                    style={{ backgroundColor: academy.secondary_color }}
                  />
                  <span className="font-mono text-xs">{academy.secondary_color}</span>
                </div>
              </Field>
              <Field label="로고 URL">
                {academy.logo_url ? (
                  <a
                    href={academy.logo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline truncate block"
                  >
                    {academy.logo_url}
                  </a>
                ) : (
                  <span className="text-slate-400">없음</span>
                )}
              </Field>
              <Field label="생성일">
                {academy.created_date
                  ? new Date(academy.created_date).toLocaleString('ko-KR')
                  : '-'}
              </Field>
              <Field label="수정일">
                {academy.updated_date
                  ? new Date(academy.updated_date).toLocaleString('ko-KR')
                  : '-'}
              </Field>
              <div className="sm:col-span-2 mt-2 pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-400">
                  ※ 브랜딩(로고·색상)은 학원 관리자 포털에서 수정합니다. HQ는 학원명·운영 상태·계약 상태만 관리합니다.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>학원코드 (변경 불가)</Label>
                <Input value={academy.academy_code} disabled className="font-mono bg-slate-50" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e_name">학원명</Label>
                <Input id="e_name" value={form.academy_name} onChange={(e) => set('academy_name', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>학원 운영 상태</Label>
                <Select value={form.status} onValueChange={(v) => set('status', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>서비스 계약 상태</Label>
                <Select value={form.contract_status} onValueChange={(v) => set('contract_status', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CONTRACT_OPTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2 mt-1">
                <p className="text-xs text-slate-400">
                  ※ 브랜딩(로고·색상)은 학원 관리자 포털에서 수정합니다.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 운영 현황 + 학습 요약 */}
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
          운영 현황
        </p>
        <AcademyOperationalSummary academyId={academy.id} />
      </div>

      {/* 학원별 HQ Quick Actions */}
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
          학원별 관리
        </p>
        <AcademyQuickActions academy={academy} />
      </div>

      {/* 홈페이지 상태 + 최근 활동 */}
      <div className="grid lg:grid-cols-2 gap-4">
        <AcademyWebsiteStatus academyId={academy.id} academyCode={academy.academy_code} />
        <AcademyRecentLogs academyId={academy.id} />
      </div>
    </div>
  );
}