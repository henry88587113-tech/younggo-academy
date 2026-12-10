import React, { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { prepareTossPaymentMethod, issueTossBillingKey } from '@/lib/academyBilling';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { ShieldCheck, CreditCard, Loader2, CheckCircle2 } from 'lucide-react';

/**
 * TossPaymentMethodCard
 * ACADEMY_OWNER 용 TossPayments 자동결제 카드 등록 UI.
 *
 * 흐름:
 *   1. prepareTossPaymentMethod() 로 등록 가능 여부 / client_key / customer_key / redirect URL 조회.
 *   2. registration_allowed === true 일 때만 "결제수단 등록" 버튼 노출.
 *   3. 버튼 클릭 → Toss V2 SDK 로 requestBillingAuth({ method: 'CARD', successUrl, failUrl }).
 *   4. Toss 인증 성공 redirect(?toss=billing-success&authKey=…) → issueTossBillingKey(authKey) 호출.
 *   5. 성공 시 "결제수단이 등록되었습니다." 표시, 상태 refresh, URL query cleanup.
 *   6. 실� redirect(?toss=billing-fail) → 안전 메시지 표시, backend 호출 금지, URL cleanup.
 *
 * 보안:
 *   - TOSS_SECRET_KEY / TOSS_CUSTOMER_KEY_SECRET 프론트엔드 사용 금지.
 *   - billingKey / customerKey / authKey 를 localStorage/sessionStorage 에 저장 금지.
 *   - authKey는 redirect 직후 1회 서버 전달 후 URL에서 제거.
 *   - customerKey는 서버에서 받은 값만 SDK 초기화에 사용. client 생성 금지.
 */
export default function TossPaymentMethodCard({ onRegistered }) {
  const location = useLocation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [prepare, setPrepare] = useState(null);
  const [error, setError] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [registered, setRegistered] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await prepareTossPaymentMethod();
    if (res.success) {
      setPrepare(res.data);
      if (res.data?.has_payment_method === true) {
        setRegistered(true);
      }
    } else {
      setError(res.error_message || '결제수단 정보를 불러오지 못했습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Toss redirect 처리 (success/fail). 페이지 리다이렉트 후 최초 mount 시 1회 실행.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tossStatus = params.get('toss');
    const authKey = params.get('authKey');

    if (tossStatus === 'billing-success' && authKey) {
      setIssuing(true);
      issueTossBillingKey(authKey).then((res) => {
        setIssuing(false);
        cleanRedirectQuery();
        if (res.success && res.data?.payment_method_registered === true) {
          toast({ title: '결제수단 등록 완료', description: '결제수단이 등록되었습니다.' });
          setRegistered(true);
          setPrepare((prev) =>
            prev
              ? { ...prev, registration_allowed: false, has_payment_method: true }
              : prev
          );
          if (onRegistered) onRegistered();
        } else {
          toast({
            title: '등록 실패',
            description: res.error_message || '결제수단 등록에 실패했습니다.',
            variant: 'destructive',
          });
          loadStatus();
        }
      });
    } else if (tossStatus === 'billing-fail') {
      cleanRedirectQuery();
      toast({
        title: '결제수단 등록 미완료',
        description: '결제수단 등록이 완료되지 않았습니다.',
        variant: 'destructive',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cleanRedirectQuery() {
    const url = new URL(window.location.href);
    url.searchParams.delete('toss');
    url.searchParams.delete('authKey');
    url.searchParams.delete('customerKey');
    window.history.replaceState({}, '', url.toString());
  }

  async function handleRegister() {
    if (registering) return;
    setRegistering(true);
    try {
      let prep = prepare;
      if (!prep || prep.registration_allowed !== true) {
        const res = await prepareTossPaymentMethod();
        if (!res.success || res.data?.registration_allowed !== true) {
          toast({
            title: '등록 불가',
            description:
              res.error_message ||
              '이미 결제수단이 등록되어 있거나 등록할 수 없습니다.',
            variant: 'destructive',
          });
          setRegistering(false);
          return;
        }
        prep = res.data;
        setPrepare(prep);
      }

      const clientKey = prep.client_key;
      const customerKey = prep.customer_key;
      const successUrl = prep.success_url;
      const failUrl = prep.fail_url;

      if (!clientKey || !customerKey || !successUrl || !failUrl) {
        toast({
          title: '등록 불가',
          description: '결제수단 등록 정보가 불완전합니다.',
          variant: 'destructive',
        });
        setRegistering(false);
        return;
      }

      // Toss V2 SDK 초기화 — 서버에서 받은 client_key / customer_key 만 사용.
      const tossPayments = await loadTossPayments(clientKey);
      const payment = tossPayments.payment({ customerKey });
      await payment.requestBillingAuth({
        method: 'CARD',
        successUrl,
        failUrl,
      });
      // 이후 브라우저가 successUrl / failUrl 로 redirect.
      // redirect 돌아온 후 useEffect 가 결과 처리.
    } catch (e) {
      const code = e?.code;
      if (code === 'USER_CANCEL') {
        // 사용자가 창을 닫은 경우 — 에러 토스트 미표시.
      } else {
        toast({
          title: '등록 실패',
          description: e?.message || '결제수단 등록창을 여는 데 실패했습니다.',
          variant: 'destructive',
        });
      }
    } finally {
      setRegistering(false);
    }
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-slate-500" />
          결제수단 관리
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : error ? (
          <div className="text-sm text-rose-600">{error}</div>
        ) : issuing ? (
          <div className="flex items-center gap-3 py-2">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            <p className="text-sm text-slate-600">결제수단을 등록하는 중…</p>
          </div>
        ) : registered || prepare?.has_payment_method === true ? (
          <div className="flex items-center gap-3 py-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">결제수단 등록됨</p>
              <p className="text-xs text-slate-500">
                TossPayments 자동결제 카드가 등록되어 있습니다.
              </p>
            </div>
          </div>
        ) : prepare?.registration_allowed === true ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              자동결제를 위한 카드를 등록하세요. TossPayments 보안 인증을 통해 안전하게
              등록됩니다.
            </p>
            <Button onClick={handleRegister} disabled={registering}>
              {registering ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  등록창 여는 중…
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 mr-1" />
                  결제수단 등록
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="text-sm text-slate-500 py-2">
            결제수단 상태를 확인할 수 없습니다.
          </div>
        )}
      </CardContent>
    </Card>
  );
}