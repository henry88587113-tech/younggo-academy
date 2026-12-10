import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { createAcademyWithOnboarding } from '@/lib/academyOnboarding';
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

const STATUS_OPTIONS = ['ACTIVE', 'SUSPENDED', 'TEST', 'TERMINATED'];
const CONTRACT_OPTIONS = ['TRIAL', 'ACTIVE', 'OVERDUE', 'TERMINATED'];

export default function AcademyCreate() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({
    academy_name: '',
    academy_code: '',
    status: 'ACTIVE',
    contract_status: 'TRIAL',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const next = {};
    if (!form.academy_name || !form.academy_name.trim()) {
      next.academy_name = '학원명은 필수입니다.';
    }
    if (!form.academy_code || !form.academy_code.trim()) {
      next.academy_code = '학원코드는 필수입니다.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const data = await createAcademyWithOnboarding({
        academy_name: form.academy_name.trim(),
        academy_code: form.academy_code.trim(),
        status: form.status,
        contract_status: form.contract_status,
      });

      toast({
        title: '학원이 생성되고 기본 게임 설정이 완료되었습니다.',
        description: `${data.academy.academy_name} (${data.academy.academy_code})`,
      });

      navigate(`/hq/academies/${data.academy.id}/onboarding`);
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('DUPLICATE-CODE')) {
        setErrors({ academy_code: '이미 존재하는 학원코드입니다. (ACADEMY-DUPLICATE-CODE)' });
      } else {
        setErrors({
          form: msg || '학원 생성 중 오류가 발생했습니다. (ACADEMY-VALIDATION-FAILED)',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-slate-500">
          <Link to="/hq/academies">
            <ArrowLeft className="w-4 h-4 mr-1" />
            학원 목록으로
          </Link>
        </Button>
        <h1 className="text-xl font-semibold text-slate-900">학원 생성</h1>
        <p className="text-sm text-slate-500 mt-0.5">새로운 학원을 등록합니다.</p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">기본 정보</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="academy_name">학원명 *</Label>
              <Input
                id="academy_name"
                value={form.academy_name}
                onChange={(e) => set('academy_name', e.target.value)}
                placeholder="예) 플레이온 테스트 학원"
              />
              {errors.academy_name && (
                <p className="text-xs text-red-600">{errors.academy_name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="academy_code">학원코드 * (고유)</Label>
              <Input
                id="academy_code"
                value={form.academy_code}
                onChange={(e) => set('academy_code', e.target.value)}
                placeholder="예) ACA-000001"
                className="font-mono"
              />
              {errors.academy_code && (
                <p className="text-xs text-red-600">{errors.academy_code}</p>
              )}
              <p className="text-xs text-slate-400">
                ※ 생성 후 변경할 수 없습니다. 기존 코드 체계를 따라주세요.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>학원 운영 상태</Label>
                <Select value={form.status} onValueChange={(v) => set('status', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>서비스 계약 상태</Label>
                <Select value={form.contract_status} onValueChange={(v) => set('contract_status', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTRACT_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-xs text-slate-500">
                ※ 브랜딩(로고·대표색상·보조색상)은 학원 생성 후 학원 관리자 포털에서 설정합니다.
              </p>
            </div>

            {errors.form && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {errors.form}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2 mt-5">
          <Button asChild variant="outline" type="button">
            <Link to="/hq/academies">취소</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            <Save className="w-4 h-4 mr-1.5" />
            {saving ? '저장 중...' : '학원 생성'}
          </Button>
        </div>
      </form>
    </div>
  );
}