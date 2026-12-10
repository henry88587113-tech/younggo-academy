import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, AlertCircle, CreditCard, Plus, Pencil, Tag, X } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  hq_listBillingPlans,
  hq_createBillingPlan,
  hq_updateBillingPlan,
} from '@/lib/hqBilling';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'ACTIVE', className: 'bg-emerald-100 text-emerald-700' },
  { value: 'INACTIVE', label: 'INACTIVE', className: 'bg-amber-100 text-amber-700' },
  { value: 'ARCHIVED', label: 'ARCHIVED', className: 'bg-slate-200 text-slate-600' },
];

const BILLING_CYCLE_OPTIONS = [
  { value: 'MONTHLY', label: '월간' },
  { value: 'YEARLY', label: '연간' },
];

const BILLING_CYCLE_LABELS = BILLING_CYCLE_OPTIONS.reduce((acc, o) => {
  acc[o.value] = o.label;
  return acc;
}, {});

function statusBadgeClass(status) {
  return STATUS_OPTIONS.find((o) => o.value === status)?.className || 'bg-slate-100 text-slate-600';
}

// KRW 원화 formatting (표시 전용 — 가격 계산/검증은 Backend가 담당).
function formatKRW(amount) {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('ko-KR').format(Math.round(n)) + '원';
}

function billingCycleLabel(cycle) {
  return BILLING_CYCLE_LABELS[cycle] || '—';
}

const EMPTY_FORM = {
  plan_code: '',
  name: '',
  status: 'ACTIVE',
  amount: '',
  billing_cycle: '',
  stripe_price_id: '',
};

export default function HQBillingPlans() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [plans, setPlans] = useState([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    status: 'ACTIVE',
    amount: '',
    billing_cycle: '',
    stripe_price_id: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_listBillingPlans();
    if (res.success) {
      setPlans(res.data?.plans || []);
    } else {
      setError(res.error_message || '데이터를 불러올 수 없습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setCreateForm(EMPTY_FORM);
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    if (!createForm.plan_code.trim() || !createForm.name.trim()) {
      toast({ title: '입력 오류', description: 'plan_code와 name은 필수입니다.', variant: 'destructive' });
      return;
    }
    // ACTIVE 플랜 생성 시 amount / billing_cycle 필수 UX 보조 (최종 검증은 Backend).
    if (createForm.status === 'ACTIVE') {
      if (createForm.amount === '' || createForm.billing_cycle === '') {
        toast({
          title: '입력 오류',
          description: 'ACTIVE 플랜은 가격(amount)과 결제주기(billing_cycle)가 필요합니다.',
          variant: 'destructive',
        });
        return;
      }
    }
    const amountNum = createForm.amount === '' ? undefined : Number(createForm.amount);
    setSubmitting(true);
    const res = await hq_createBillingPlan({
      plan_code: createForm.plan_code.trim(),
      name: createForm.name.trim(),
      status: createForm.status,
      ...(amountNum !== undefined ? { amount: amountNum } : {}),
      ...(createForm.billing_cycle ? { billing_cycle: createForm.billing_cycle } : {}),
      // currency는 KRW만 지원 — 사용자 임의 변경 불가 (Backend default KRW).
      stripe_price_id: createForm.stripe_price_id.trim(),
    });
    setSubmitting(false);
    if (res.success) {
      toast({ title: '플랜 생성 완료', description: `${res.data?.plan?.plan_code} 플랜이 생성되었습니다.` });
      setCreateOpen(false);
      await load();
    } else {
      toast({ title: '생성 실패', description: res.error_message, variant: 'destructive' });
    }
  };

  const openEdit = (plan) => {
    setEditTarget(plan);
    setEditForm({
      name: plan.name || '',
      status: plan.status || 'ACTIVE',
      amount: plan.amount ?? '',
      billing_cycle: plan.billing_cycle || '',
      stripe_price_id: plan.stripe_price_id || '',
    });
  };

  const handleUpdate = async () => {
    if (!editForm.name.trim()) {
      toast({ title: '입력 오류', description: 'name은 비워둘 수 없습니다.', variant: 'destructive' });
      return;
    }
    // ACTIVE effective-plan UX 보조 — amount / billing_cycle 누락 시 사전 안내 (최종 검증은 Backend).
    if (editForm.status === 'ACTIVE') {
      if (editForm.amount === '' || editForm.billing_cycle === '') {
        toast({
          title: '입력 오류',
          description: 'ACTIVE 플랜은 가격(amount)과 결제주기(billing_cycle)가 필요합니다.',
          variant: 'destructive',
        });
        return;
      }
    }
    const amountNum = editForm.amount === '' ? undefined : Number(editForm.amount);
    setSubmitting(true);
    const res = await hq_updateBillingPlan({
      plan_code: editTarget.plan_code,
      name: editForm.name.trim(),
      status: editForm.status,
      ...(amountNum !== undefined ? { amount: amountNum } : {}),
      ...(editForm.billing_cycle ? { billing_cycle: editForm.billing_cycle } : {}),
      stripe_price_id: editForm.stripe_price_id.trim(),
    });
    setSubmitting(false);
    if (res.success) {
      toast({ title: '플랜 수정 완료', description: `${editTarget.plan_code} 플랜이 수정되었습니다.` });
      setEditTarget(null);
      await load();
    } else {
      toast({ title: '수정 실패', description: res.error_message, variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
        <p className="text-sm font-medium text-slate-600">{error}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={load}>
          다시 시도
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">결제 플랜 관리</h1>
          <p className="text-sm text-slate-500 mt-1">
            플랫폼 BillingPlan을 생성하고 상태를 관리합니다.
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="w-4 h-4 mr-1" />
          새 플랜
        </Button>
      </div>

      {plans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <CreditCard className="w-10 h-10 text-slate-300 mb-3" />
          <p className="text-sm font-medium text-slate-500">등록된 결제 플랜이 없습니다.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
            첫 플랜 생성
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap">플랜 코드</th>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap">플랜명</th>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap">상태</th>
                  <th className="text-right font-medium px-4 py-3 whitespace-nowrap">가격</th>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap">결제주기</th>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap">Stripe Price ID</th>
                  <th className="text-right font-medium px-4 py-3 whitespace-nowrap">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plans.map((plan) => (
                  <tr key={plan.plan_code} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {plan.plan_code}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{plan.name}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass(plan.status)}`}
                      >
                        {plan.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-slate-900 tabular-nums">
                      {formatKRW(plan.amount)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {billingCycleLabel(plan.billing_cycle)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {plan.stripe_price_id || '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(plan)}
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" />
                        수정
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>새 결제 플랜 생성</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="create-plan-code">플랜 코드 *</Label>
              <Input
                id="create-plan-code"
                value={createForm.plan_code}
                onChange={(e) => setCreateForm({ ...createForm, plan_code: e.target.value })}
                placeholder="예: PLAN-STARTER"
                className="font-mono text-sm"
              />
              <p className="text-xs text-slate-500">생성 후 변경할 수 없습니다.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-name">플랜명 *</Label>
              <Input
                id="create-name"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="예: 스타터 플랜"
              />
            </div>
            <div className="space-y-1.5">
              <Label>상태</Label>
              <Select
                value={createForm.status}
                onValueChange={(v) => setCreateForm({ ...createForm, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {createForm.status === 'ACTIVE' && (
                <p className="text-xs text-amber-600">
                  ACTIVE 플랜은 가격과 결제주기가 필수입니다.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="create-amount">
                  가격 (KRW){createForm.status === 'ACTIVE' ? ' *' : ''}
                </Label>
                <Input
                  id="create-amount"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={createForm.amount}
                  onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                  placeholder="예: 10000"
                  className="tabular-nums"
                />
                <p className="text-xs text-slate-500">0 이상 정수 (원).</p>
              </div>
              <div className="space-y-1.5">
                <Label>
                  결제주기{createForm.status === 'ACTIVE' ? ' *' : ''}
                </Label>
                <Select
                  value={createForm.billing_cycle}
                  onValueChange={(v) => setCreateForm({ ...createForm, billing_cycle: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {BILLING_CYCLE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500">통화는 KRW만 지원됩니다.</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-price-id">Legacy Stripe Price ID (선택)</Label>
              <Input
                id="create-price-id"
                value={createForm.stripe_price_id}
                onChange={(e) => setCreateForm({ ...createForm, stripe_price_id: e.target.value })}
                placeholder="price_..."
                className="font-mono text-sm"
              />
              <p className="text-xs text-slate-500">
                레거시 Stripe 참조 값만 저장됩니다. 신규 결제연동 필드가 아닙니다. Stripe API 검증 없음.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
              취소
            </Button>
            <Button onClick={handleCreate} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              생성
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-slate-400" />
              플랜 수정
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>플랜 코드 (변경 불가)</Label>
              <div className="px-3 py-2 rounded-md bg-slate-50 border border-slate-200 font-mono text-sm text-slate-500">
                {editTarget?.plan_code}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">플랜명</Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>상태</Label>
              <Select
                value={editForm.status}
                onValueChange={(v) => setEditForm({ ...editForm, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">
                폐기는 ARCHIVED, 일시 중단은 INACTIVE로 처리합니다. 삭제는 제공되지 않습니다.
              </p>
              {editForm.status === 'ACTIVE' && (
                <p className="text-xs text-amber-600">
                  ACTIVE 플랜은 가격과 결제주기가 필수입니다.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-amount">
                  가격 (KRW){editForm.status === 'ACTIVE' ? ' *' : ''}
                </Label>
                <Input
                  id="edit-amount"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={editForm.amount}
                  onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                  placeholder="예: 10000"
                  className="tabular-nums"
                />
                <p className="text-xs text-slate-500">0 이상 정수 (원).</p>
              </div>
              <div className="space-y-1.5">
                <Label>
                  결제주기{editForm.status === 'ACTIVE' ? ' *' : ''}
                </Label>
                <Select
                  value={editForm.billing_cycle}
                  onValueChange={(v) => setEditForm({ ...editForm, billing_cycle: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {BILLING_CYCLE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500">통화는 KRW만 지원됩니다.</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-price-id">Legacy Stripe Price ID (선택)</Label>
              <Input
                id="edit-price-id"
                value={editForm.stripe_price_id}
                onChange={(e) => setEditForm({ ...editForm, stripe_price_id: e.target.value })}
                placeholder="price_..."
                className="font-mono text-sm"
              />
              <p className="text-xs text-slate-500">레거시 참조 값만 저장됩니다. Stripe API 검증 없음.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)} disabled={submitting}>
              취소
            </Button>
            <Button onClick={handleUpdate} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}