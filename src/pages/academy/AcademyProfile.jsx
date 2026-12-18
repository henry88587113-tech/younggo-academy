import React, { useEffect, useState } from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { academy_updateMyBranding } from '@/lib/academyAccess';
import { Save, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import { useToast } from '@/components/ui/use-toast';
import AcademyLogo from '@/components/academy/AcademyLogo';
import WebsiteLogoUpload from '@/components/academy-website/WebsiteLogoUpload';

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
      <div className="text-sm text-slate-900">{children}</div>
    </div>
  );
}

// 브랜드 수정하다 실수로 닫거나 새로고침해도 입력이 날아가지 않게 임시저장한다.
const BRAND_DRAFT_KEY = 'playon_academy_profile_draft_v1';

function readBrandDraft() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(BRAND_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && typeof d === 'object' && !Array.isArray(d) ? d : null;
  } catch {
    return null;
  }
}

function writeBrandDraft(form) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(BRAND_DRAFT_KEY, JSON.stringify({ ...form, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

function clearBrandDraft() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(BRAND_DRAFT_KEY);
  } catch {
    /* noop */
  }
}

export default function AcademyProfile() {
  const { academy, academy_name, academy_code, logo_url, primary_color, secondary_color, refresh } = useCurrentAcademy();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  // academy_id 는 URL 이 아니라 Context 에서만 결정된다. ?id= 파라미터는 무시한다.
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };

  // 입력이 바뀌면 0.5초 뒤 자동 임시저장
  useEffect(() => {
    if (!editing || !dirty || !form) return undefined;
    const timer = setTimeout(() => {
      if (writeBrandDraft(form)) setDraftNote('자동 임시저장됨');
    }, 500);
    return () => clearTimeout(timer);
  }, [editing, dirty, form]);

  const startEdit = () => {
    const base = {
      academy_name: academy_name || '',
      logo_url: logo_url || '',
      primary_color: primary_color || '#2563EB',
      secondary_color: secondary_color || '#FFFFFF',
    };
    const draft = readBrandDraft();
    if (draft) {
      setForm({
        academy_name: typeof draft.academy_name === 'string' ? draft.academy_name : base.academy_name,
        logo_url: typeof draft.logo_url === 'string' ? draft.logo_url : base.logo_url,
        primary_color: typeof draft.primary_color === 'string' ? draft.primary_color : base.primary_color,
        secondary_color: typeof draft.secondary_color === 'string' ? draft.secondary_color : base.secondary_color,
      });
      setDraftNote('임시저장된 내용을 불러왔습니다.');
    } else {
      setForm(base);
      setDraftNote('');
    }
    setDirty(false);
    setEditing(true);
  };

  const handleSaveDraft = () => {
    if (!form) return;
    setDraftNote(writeBrandDraft(form) ? '임시저장했습니다. 나중에 다시 열면 이어서 수정됩니다.' : '임시저장에 실패했습니다.');
  };

  const handleSave = async () => {
    if (!form.academy_name.trim()) {
      toast({ variant: 'destructive', title: '학원명을 입력해주세요.' });
      return;
    }
    setSaving(true);
    try {
      // academy_id 를 payload 에 넣지 않는다. 서버가 membership 기준으로 결정한다.
      const res = await academy_updateMyBranding({
        academy_name: form.academy_name.trim(),
        logo_url: form.logo_url.trim(),
        primary_color: form.primary_color,
        secondary_color: form.secondary_color,
      });
      if (res && res.success) {
        await refresh();
        clearBrandDraft();
        setDraftNote('');
        setDirty(false);
        setEditing(false);
        toast({ title: '학원 브랜드 정보가 수정되었습니다.' });
      } else {
        toast({
          variant: 'destructive',
          title: '수정 실패',
          description: res?.error_message || 'ACADEMY-UPDATE-FAILED',
        });
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: '수정 실패',
        description: err?.message || 'ACADEMY-UPDATE-FAILED',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">학원정보</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          현재 소속 학원의 기본정보를 확인하고 브랜드 정보를 수정합니다.
        </p>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">기본정보</CardTitle>
          {!editing ? (
            <Button variant="outline" size="sm" onClick={startEdit}>
              <Pencil className="w-4 h-4 mr-1.5" />
              브랜드 수정
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                disabled={saving}
                data-testid="academy-profile-draft-save"
              >
                임시저장
              </Button>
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
          {editing && draftNote ? (
            <p data-testid="academy-profile-draft-note" className="mb-3 text-xs font-medium text-emerald-600">
              {draftNote}
            </p>
          ) : null}
          {!editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <div className="sm:col-span-2 flex items-center gap-4 pb-4 border-b border-slate-100">
                <AcademyLogo size={56} />
                <div>
                  <p className="text-base font-semibold text-slate-900">{academy_name}</p>
                  <p className="text-sm text-slate-400 font-mono">{academy_code}</p>
                </div>
              </div>
              <Field label="학원명">{academy_name}</Field>
              <Field label="학원코드">
                <span className="font-mono">{academy_code}</span>
              </Field>
              <Field label="운영 상태">
                <StatusBadge value={academy?.status} />
              </Field>
              <Field label="계약 상태">
                <ContractBadge value={academy?.contract_status} />
              </Field>
              <Field label="대표색상">
                <div className="flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded border border-slate-200"
                    style={{ backgroundColor: primary_color }}
                  />
                  <span className="font-mono text-xs">{primary_color}</span>
                </div>
              </Field>
              <Field label="보조색상">
                <div className="flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded border border-slate-200"
                    style={{ backgroundColor: secondary_color }}
                  />
                  <span className="font-mono text-xs">{secondary_color}</span>
                </div>
              </Field>
              <Field label="로고 URL">
                {logo_url ? (
                  <a
                    href={logo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline truncate block"
                  >
                    {logo_url}
                  </a>
                ) : (
                  <span className="text-slate-400">없음</span>
                )}
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>학원코드 (변경 불가 · HQ 영역)</Label>
                <Input value={academy_code || ''} disabled className="font-mono bg-slate-50" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p_name">학원명</Label>
                <Input
                  id="p_name"
                  value={form.academy_name}
                  onChange={(e) => set('academy_name', e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <WebsiteLogoUpload
                  label="학원 로고"
                  hint="파일을 올리면 256px PNG로 자동 축소되어 공개 홈페이지 헤더/푸터, 학생 홈 사이드바, 원장 대시보드, 앱 아이콘에 함께 반영됩니다."
                  value={form.logo_url}
                  onChange={(v) => set('logo_url', v)}
                  size={80}
                />
              </div>
              <div className="space-y-1.5">
                <Label>대표색상</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.primary_color}
                    onChange={(e) => set('primary_color', e.target.value)}
                    className="w-10 h-10 rounded-md border border-slate-200 cursor-pointer"
                  />
                  <Input
                    value={form.primary_color}
                    onChange={(e) => set('primary_color', e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>보조색상</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.secondary_color}
                    onChange={(e) => set('secondary_color', e.target.value)}
                    className="w-10 h-10 rounded-md border border-slate-200 cursor-pointer"
                  />
                  <Input
                    value={form.secondary_color}
                    onChange={(e) => set('secondary_color', e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500">
                  운영 상태(status)와 계약 상태(contract_status)는 HQ 관리 영역이므로
                  학원 관리자 페이지에서 수정할 수 없습니다.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}