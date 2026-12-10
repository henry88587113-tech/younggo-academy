import React, { useEffect, useState, useCallback } from 'react';
import { getMySubscription, listAvailablePlans, createCheckout } from '@/lib/academyBilling';
import TossPaymentMethodCard from '@/components/academy/TossPaymentMethodCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CreditCard, CalendarClock, Ban, Sparkles } from 'lucide-react';

const STATUS_LABEL = {
  trialing: '트라이얼',
  active: '정상 구독',
  past_due: '결제 지연',
  canceled: '해지됨',
  ended: '종료됨',
  incomplete: '결제 미완료',
};

const STATUS_TONE = {
  trialing: 'bg-blue-50 text-blue-700 border-blue-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  past_due: 'bg-amber-50 text-amber-700 border-amber-200',
  canceled: 'bg-rose-50 text-rose-700 border-rose-200',
  ended: 'bg-slate-100 text-slate-600 border-slate-200',
  incomplete: 'bg-amber-50 text-amber-700 border-amber-200',
};

function formatDate(value) {
  if (!value) return '-';
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch (e) {
    return value;
  }
}

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
      <div className="text-sm text-slate-900">{children}</div>
    </div>
  );
}

export default function AcademyBilling() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState(null);
  const [checkoutPlanCode, setCheckoutPlanCode] = useState(null);
  const [checkoutError, setCheckoutError] = useState(null);

  const loadSubscription = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getMySubscription();
    if (res.success) {
      setData(res.data);
      // 구독 없음 → 구독 가능 플랜 목록 로드.
      if (!res.data?.subscribed) {
        setPlansLoading(true);
        const plansRes = await listAvailablePlans();
        if (plansRes.success) {
          setPlans(plansRes.data?.plans || []);
        } else {
          setPlansError(plansRes.error_message || '플랜 목록을 불러오지 못했습니다.');
        }
        setPlansLoading(false);
      }
    } else {
      setError(res.error_message || '구독 정보를 불러오지 못했습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  async function handleCheckout(plan_code) {
    setCheckoutError(null);
    setCheckoutPlanCode(plan_code);
    const res = await createCheckout(plan_code);
    setCheckoutPlanCode(null);
    if (res.success && res.data?.checkout_url) {
      window.location.href = res.data.checkout_url;
      return;
    }
    setCheckoutError(res.error_message || '결제를 시작하지 못했습니다.');
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">구독 관리</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          현재 학원의 구독 상태를 확인합니다.
        </p>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-slate-500" />
            현재 구독
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          ) : error ? (
            <div className="text-sm text-rose-600">{error}</div>
          ) : !data?.subscribed ? (
            <div className="space-y-6">
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                  <Ban className="w-6 h-6 text-slate-400" />
                </div>
                <p className="text-sm text-slate-600 font-medium">
                  현재 구독 중인 플랜이 없습니다.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  아래에서 구독할 플랜을 선택해 결제를 시작하세요.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-slate-500" />
                  <h3 className="text-sm font-semibold text-slate-900">구독 가능한 플랜</h3>
                </div>
                {plansLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : plansError ? (
                  <div className="text-sm text-rose-600">{plansError}</div>
                ) : plans.length === 0 ? (
                  <div className="text-sm text-slate-500 py-4 text-center">
                    현재 구독 가능한 플랜이 없습니다.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {plans.map((plan) => (
                      <div
                        key={plan.plan_code}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-slate-900">{plan.name}</p>
                          <p className="text-xs font-mono text-slate-400">{plan.plan_code}</p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleCheckout(plan.plan_code)}
                          disabled={checkoutPlanCode !== null}
                        >
                          {checkoutPlanCode === plan.plan_code ? '결제 준비 중…' : '구독 시작'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                {checkoutError && (
                  <p className="text-sm text-rose-600 mt-3">{checkoutError}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <div className="sm:col-span-2 flex items-center gap-3 pb-4 border-b border-slate-100">
                <Badge
                  variant="outline"
                  className={
                    STATUS_TONE[data.subscription.subscription_status] ||
                    'bg-slate-100 text-slate-600 border-slate-200'
                  }
                >
                  {STATUS_LABEL[data.subscription.subscription_status] ||
                    data.subscription.subscription_status}
                </Badge>
                <span className="text-base font-semibold text-slate-900">
                  {data.plan?.name || data.subscription.plan_code}
                </span>
              </div>
              <Field label="플랜명">
                {data.plan?.name || '-'}
              </Field>
              <Field label="플랜 코드">
                <span className="font-mono">{data.subscription.plan_code}</span>
              </Field>
              <Field label="구독 상태">
                {STATUS_LABEL[data.subscription.subscription_status] ||
                  data.subscription.subscription_status}
              </Field>
              <Field label="결제 주기">
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                  {formatDate(data.subscription.current_period_end)}
                </span>
              </Field>
              <Field label="트라이얼 종료일">
                {formatDate(data.subscription.trial_ends_at)}
              </Field>
              <Field label="기말 해지 예약">
                {data.subscription.cancel_at_period_end ? '예약됨' : '아님'}
              </Field>
            </div>
          )}
        </CardContent>
      </Card>

      <TossPaymentMethodCard onRegistered={loadSubscription} />
    </div>
  );
}