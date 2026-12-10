import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Lock,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  CreditCard,
  Globe2,
  FlaskConical,
  Loader2,
  RefreshCw,
  PlayCircle,
  Copy,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Terminal,
  ReceiptText,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { auth_checkHQAccess } from '@/lib/hqAccess';
import { verifyHqPin, normalizeHqPin, HQ_PIN_LENGTH, PAYMENT_LAB_UNLOCK_KEY } from '@/lib/hqPin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import {
  LAB_STATUS_LINE,
  TOSS_TEST_CLIENT_KEY,
  TOSS_CONFIRM_ENDPOINT,
  STRIPE_VERIFY_SPEC,
  STRIPE_SERVER_TEMPLATE,
  stripeLabState,
  listLabPlans,
  listTestLogs,
  appendTestLog,
  createTestOrder,
  getTestOrder,
  verifyRedirectAmount,
  captureTestPayment,
  runIdempotencyTest,
  runAmountTamperTest,
  runStripeSimulation,
  mountTossWidget,
  setTossWidgetAmount,
  requestTossWidgetPayment,
  makeCustomerKey,
  isTestOnlyKey,
  keyKindLabel,
  maskKey,
  fmtKRW,
  fmtTime,
} from '@/lib/paymentLab';

/**
 * HQPaymentLab — `#/hq/payment-lab`
 *
 * 본사(HQ) 관리자 전용 비공개 결제 테스트실.
 *  - 일반 홈·가맹점 홈·원장님·학생 화면에는 이 화면으로 가는 링크·버튼이 없다.
 *  - HQRouteGuard(1차) + 이 화면의 자체 권한 확인(2차) + 데모/번호 세션의 재확인 잠금(3차).
 *  - 라이브 키 없음 · 실결제 승인 없음 · 카드 정보 저장 없음.
 */

const UNLOCK_STORAGE_KEY = PAYMENT_LAB_UNLOCK_KEY;

const TONE = {
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  captured_test: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  check: 'bg-amber-50 text-amber-700 border-amber-200',
  blocked: 'bg-amber-50 text-amber-700 border-amber-200',
  canceled: 'bg-slate-100 text-slate-600 border-slate-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_LABEL = {
  passed: '통과',
  captured_test: '테스트 승인',
  check: '확인 필요',
  blocked: '차단',
  canceled: '취소',
  failed: '실패',
  info: '기록',
};

const CHANNEL_LABEL = { toss: '토스(국내)', stripe: 'Stripe(해외)' };

/* ── 3차 잠금: 데모/번호 세션은 접속 번호를 한 번 더 확인한다 ── */

function LabLock({ onUnlocked }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    if (e) e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const ok = await verifyHqPin(pin);
    setBusy(false);
    if (!ok) {
      setError('접속 번호가 올바르지 않습니다.');
      setPin('');
      return;
    }
    try {
      sessionStorage.setItem(UNLOCK_STORAGE_KEY, '1');
    } catch {
      /* 저장소를 못 쓰면 이번 화면에서만 열린다 */
    }
    onUnlocked();
  };

  return (
    <div className="max-w-md mx-auto mt-10 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-slate-900 flex items-center justify-center">
        <Lock className="w-5 h-5 text-white" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">결제 테스트실 잠금</h2>
      <p className="mt-1 text-sm text-slate-500 leading-relaxed">
        정식 본사 계정(구글) 로그인이 아닌 데모·번호 세션이라 한 번 더 확인합니다.
        <br />
        접속 번호({HQ_PIN_LENGTH}자리)를 입력하면 열립니다.
      </p>
      <form onSubmit={submit} className="mt-5 flex gap-2">
        <div className="relative flex-1">
          <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={HQ_PIN_LENGTH}
            placeholder={'•'.repeat(HQ_PIN_LENGTH)}
            value={pin}
            onChange={(e) => {
              setPin(normalizeHqPin(e.target.value));
              setError('');
            }}
            className="pl-10 font-mono tracking-widest"
            autoFocus
            data-testid="payment-lab-pin"
          />
        </div>
        <Button type="submit" disabled={busy || pin.length !== HQ_PIN_LENGTH} data-testid="payment-lab-pin-submit">
          {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Lock className="w-4 h-4 mr-1.5" />}
          열기
        </Button>
      </form>
      {error && (
        <p className="mt-2 text-xs text-rose-600 flex items-center justify-center gap-1">
          <ShieldAlert className="w-3 h-3" /> {error}
        </p>
      )}
      <p className="mt-4 text-[11px] text-slate-400">
        이 화면은 본사 관리자 전용입니다. 고객·원장님·학생 화면에는 표시되지 않습니다.
      </p>
    </div>
  );
}

function Section({ icon: Icon, title, hint, children, right }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 py-4 border-b border-slate-100">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Icon className="w-4 h-4 text-slate-500" />
            {title}
          </h2>
          {hint && <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{hint}</p>}
        </div>
        {right}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function KV({ label, value, mono, testId }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-0.5 text-xs text-slate-900 ${mono ? 'font-mono break-all' : ''}`} data-testid={testId}>
        {value}
      </p>
    </div>
  );
}

function StepRow({ label, outcome, code, message }) {
  const okSide = outcome === 'pass';
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2.5" data-testid="payment-lab-step">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-800">{label}</p>
        <span
          className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
            okSide ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}
        >
          {okSide ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
          {okSide ? '정상' : '차단'}
        </span>
      </div>
      <p className="mt-1 font-mono text-[10.5px] text-slate-500">{code}</p>
      {message && <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{message}</p>}
    </div>
  );
}

export default function HQPaymentLab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [gate, setGate] = useState({ checking: true, allowed: false, reason: '', authSource: '', sessionLabel: '' });
  const [plans, setPlans] = useState([]);
  const [planCode, setPlanCode] = useState('');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState('');
  const [tossResult, setTossResult] = useState(null);
  const [stripeResult, setStripeResult] = useState(null);
  const [idemResult, setIdemResult] = useState(null);
  const [tamperResult, setTamperResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logsState, setLogsState] = useState({ loading: true, error: '' });
  const [tossWidget, setTossWidget] = useState({ status: 'idle', error: '' });
  const widgetsRef = useRef(null);
  const customerKeyRef = useRef('');

  const stripe = useMemo(() => stripeLabState(), []);
  const selectedPlan = plans.find((p) => p.plan_code === planCode) || plans[0] || null;

  /* ── 2차 게이트: HQ 권한을 이 화면에서도 다시 확인한다 ── */
  const checkGate = useCallback(async () => {
    const res = await auth_checkHQAccess();
    if (!res.success) {
      setGate({ checking: false, allowed: false, reason: res.error_message || 'HQ 관리자 권한이 필요합니다.', authSource: '', sessionLabel: '' });
      return;
    }
    const source = res.data?.auth_source || '';
    const label = source === 'EMAIL_WHITELIST' ? '본사 계정(구글 로그인)' : '데모·번호 세션';
    let unlocked = false;
    try {
      unlocked = sessionStorage.getItem(UNLOCK_STORAGE_KEY) === '1';
    } catch {
      unlocked = false;
    }
    const strict = source === 'EMAIL_WHITELIST';
    setGate({
      checking: false,
      allowed: strict || unlocked,
      reason: '',
      authSource: source,
      sessionLabel: label,
    });
  }, []);

  useEffect(() => {
    checkGate();
  }, [checkGate]);

  const loadLogs = useCallback(async () => {
    setLogsState({ loading: true, error: '' });
    try {
      const rows = await listTestLogs(20);
      setLogs(rows);
      setLogsState({ loading: false, error: '' });
    } catch (e) {
      setLogsState({ loading: false, error: e?.message || '테스트 로그를 불러오지 못했습니다.' });
    }
  }, []);

  // 토스 테스트 결제위젯 — 요금제가 정해진 뒤 1회 렌더링하고, 요금제가 바뀌면 금액만 갱신한다.
  useEffect(() => {
    if (!gate.allowed || !selectedPlan) return;
    let cancelled = false;
    customerKeyRef.current = customerKeyRef.current || makeCustomerKey();

    if (widgetsRef.current) {
      setTossWidgetAmount(widgetsRef.current, selectedPlan.amount).catch((e) => {
        setTossWidget((prev) => ({ ...prev, error: e?.message || '금액을 설정하지 못했습니다.' }));
      });
      return () => {
        cancelled = true;
      };
    }

    setTossWidget({ status: 'loading', error: '' });
    mountTossWidget({
      customerKey: customerKeyRef.current,
      methodSelector: '#toss-payment-methods',
      agreementSelector: '#toss-agreement',
      amount: selectedPlan.amount,
    })
      .then((widgets) => {
        if (cancelled) return;
        widgetsRef.current = widgets;
        setTossWidget({ status: 'ready', error: '' });
      })
      .catch((e) => {
        if (cancelled) return;
        setTossWidget({ status: 'error', error: e?.message || '토스 결제위젯을 불러오지 못했습니다.' });
      });
    return () => {
      cancelled = true;
    };
  }, [gate.allowed, selectedPlan]);

  useEffect(() => {
    if (!gate.allowed) return;
    listLabPlans().then((rows) => {
      setPlans(rows);
      setPlanCode((prev) => prev || rows[0]?.plan_code || '');
    });
    loadLogs();
  }, [gate.allowed, loadLogs]);

  /* ── 토스 결제창 리다이렉트 결과 처리 ── */
  useEffect(() => {
    if (!gate.allowed) return;
    const params = new URLSearchParams(location.search);
    const paylab = params.get('paylab');
    if (!paylab) return;

    const clean = () => navigate('/hq/payment-lab', { replace: true });
    const orderId = params.get('orderId') || '';

    (async () => {
      setBusy('return');
      try {
        const stored = orderId ? await getTestOrder(orderId) : null;
        if (paylab === 'toss-success') {
          const paymentKey = params.get('paymentKey') || '';
          const amount = params.get('amount') || '';
          const check = verifyRedirectAmount({ order: stored, amount, paymentKey });
          let capture = null;
          if (check.ok && stored) {
            capture = await captureTestPayment(stored, {
              amount: Number(amount),
              idempotencyKey: stored.idempotency_key,
            });
          }
          setOrder(stored);
          setTossResult({ ok: check.ok && !!capture?.ok, check, capture, amount, paymentKey, orderId });
          await appendTestLog({
            channel: 'toss',
            status: check.ok && capture?.ok ? 'captured_test' : 'check',
            code: capture?.code || check.code,
            message: `${check.message}${capture ? ` / ${capture.message}` : ''}`,
            amount: Number(amount) || stored?.amount || 0,
            plan_code: stored?.plan_code || '',
            plan_name: stored?.plan_name || '',
            order_id: orderId,
            idempotency_key: stored?.idempotency_key || '',
            actor_email: stored?.actor_email || user?.email || '',
            detail: '결제창 인증 결과 수신 (승인 API 미호출 · 실결제 없음)',
          });
          if (stored) await loadLogs();
        } else {
          const code = params.get('code') || '';
          const message = params.get('message') || '';
          setOrder(stored);
          setTossResult({ ok: false, canceled: true, code, message, orderId });
          await appendTestLog({
            channel: 'toss',
            status: 'canceled',
            code: code || 'PAY_PROCESS_CANCELED',
            message: message || '결제창에서 결제가 완료되지 않았습니다.',
            amount: stored?.amount || 0,
            plan_code: stored?.plan_code || '',
            plan_name: stored?.plan_name || '',
            order_id: orderId,
            actor_email: stored?.actor_email || user?.email || '',
          });
          await loadLogs();
        }
      } finally {
        setBusy('');
        clean();
      }
    })();
  }, [gate.allowed, location.search, loadLogs, navigate, user?.email]);

  /* ── 실행 핸들러 ── */

  const handleCreateOrder = async () => {
    if (!selectedPlan) return null;
    setBusy('order');
    try {
      const created = await createTestOrder({ plan: selectedPlan, channel: 'toss', actor: user });
      setOrder(created);
      setTossResult(null);
      await appendTestLog({
        channel: 'toss',
        status: 'info',
        code: 'ORDER_CREATED',
        message: '테스트 주문 생성 (금액 고정)',
        amount: created.amount,
        plan_code: created.plan_code,
        plan_name: created.plan_name,
        order_id: created.order_id,
        idempotency_key: created.idempotency_key,
        actor_email: created.actor_email,
      });
      await loadLogs();
      toast({ title: '테스트 주문 생성', description: `${created.plan_name} · ${fmtKRW(created.amount)}` });
      return created;
    } catch (e) {
      toast({ title: '주문 생성 실패', description: e?.message || '주문을 만들지 못했습니다.', variant: 'destructive' });
      return null;
    } finally {
      setBusy('');
    }
  };

  const handleOpenToss = async () => {
    setBusy('toss');
    try {
      const target = order || (await createTestOrder({ plan: selectedPlan, channel: 'toss', actor: user }));
      if (!target) return;
      setOrder(target);
      await requestTossWidgetPayment(widgetsRef.current, target);
      // 결제창으로 이동하므로 이 아래는 도달하지 않는다.
    } catch (e) {
      const code = e?.code || '';
      setBusy('');
      if (code === 'USER_CANCEL') {
        toast({ title: '결제창을 닫았습니다', description: '결제가 진행되지 않았습니다.' });
        return;
      }
      toast({
        title: '토스페이먼츠 테스트 결제창을 열지 못했습니다',
        description: e?.message || '네트워크·광고 차단 설정을 확인해 주세요.',
        variant: 'destructive',
      });
      await appendTestLog({
        channel: 'toss',
        status: 'failed',
        code: code || 'TOSS_WINDOW_FAILED',
        message: e?.message || '토스페이먼츠 테스트 결제창 호출 실패',
        amount: (order || {}).amount || selectedPlan?.amount || 0,
        plan_code: selectedPlan?.plan_code || '',
        plan_name: selectedPlan?.name || '',
        order_id: (order || {}).order_id || '',
        actor_email: user?.email || '',
      });
      await loadLogs();
    }
  };

  const handleStripe = async () => {
    if (!selectedPlan) return;
    setBusy('stripe');
    setStripeResult(null);
    try {
      const result = await runStripeSimulation({ plan: selectedPlan, actor: user });
      setStripeResult(result);
      await loadLogs();
    } catch (e) {
      toast({ title: 'Stripe 검증 실행 실패', description: e?.message || '시뮬레이션을 실행하지 못했습니다.', variant: 'destructive' });
    } finally {
      setBusy('');
    }
  };

  const handleIdem = async () => {
    if (!selectedPlan) return;
    setBusy('idem');
    setIdemResult(null);
    try {
      const result = await runIdempotencyTest({ plan: selectedPlan, actor: user });
      setIdemResult(result);
      await loadLogs();
    } catch (e) {
      toast({ title: '중복 결제 차단 테스트 실패', description: e?.message || '테스트를 실행하지 못했습니다.', variant: 'destructive' });
    } finally {
      setBusy('');
    }
  };

  const handleTamper = async () => {
    if (!selectedPlan) return;
    setBusy('tamper');
    setTamperResult(null);
    try {
      const result = await runAmountTamperTest({ plan: selectedPlan, actor: user });
      setTamperResult(result);
      await loadLogs();
    } catch (e) {
      toast({ title: '금액 변조 차단 테스트 실패', description: e?.message || '테스트를 실행하지 못했습니다.', variant: 'destructive' });
    } finally {
      setBusy('');
    }
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: '복사했습니다', description: text });
    } catch {
      toast({ title: '복사하지 못했습니다', description: text, variant: 'destructive' });
    }
  };

  /* ── 렌더 ── */

  if (gate.checking) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!gate.allowed && gate.reason) {
    return (
      <div className="max-w-md mx-auto mt-10 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <ShieldAlert className="w-10 h-10 mx-auto text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">접근 권한이 없습니다</h2>
        <p className="mt-1 text-sm text-slate-500">{gate.reason}</p>
        <p className="mt-3 text-[11px] text-slate-400">이 화면은 본사 관리자 전용입니다.</p>
      </div>
    );
  }

  if (!gate.allowed) {
    return <LabLock onUnlocked={checkGate} />;
  }

  return (
    <div className="space-y-5 max-w-5xl" data-testid="payment-lab">
      {/* 헤더 */}
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <FlaskConical className="w-3.5 h-3.5" /> Payment Lab · HQ only
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">결제 테스트실</h1>
            <p className="mt-1 text-sm text-slate-500">
              학원 월 구독 요금제로 국내(토스페이먼츠)·해외(Stripe) 결제 흐름을 미리 돌려 봅니다.
              실제 돈은 나가지 않으며, 이 화면은 본사 관리자 세션에서만 열립니다.
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800"
            data-testid="payment-lab-badge"
          >
            <Lock className="w-3.5 h-3.5" />
            {LAB_STATUS_LINE}
          </span>
        </div>
      </header>

      {/* 비노출 안내 */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 w-4 h-4 shrink-0 text-emerald-600" />
          <div className="text-[11.5px] leading-relaxed text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">비노출·안전 원칙</p>
            <p>• 공개 홈(#/), 가맹점 홈(#/a/:slug), 원장님(#/academy/*), 학생(#/student/*) 화면에는 결제 메뉴·버튼·링크가 없습니다.</p>
            <p>• 주소를 직접 입력해도 본사 권한이 없으면 차단됩니다 (HQ 경로 가드 + 이 화면의 자체 권한 확인).</p>
            <p>• 라이브 키를 쓰지 않습니다. 토스페이먼츠는 공개된 테스트(샌드박스) 키만, Stripe는 서버 시크릿 미설정 상태(시뮬레이션)입니다.</p>
            <p>• 카드번호·CVC·카드비밀번호는 이 앱이 받지도 저장하지도 않습니다. 카드 입력은 토스 결제창 안에서만 이루어집니다.</p>
            <p>• 결제 승인(confirm)은 시크릿 키가 필요한 서버 단계라 정적 배포본에서는 호출하지 않습니다 → {STRIPE_SERVER_TEMPLATE} 템플릿 참고.</p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <KV label="세션" value={gate.sessionLabel} />
          <KV label="권한 출처" value={gate.authSource || '—'} mono />
          <KV label="접근 경로" value="/hq/payment-lab (HQ 전용)" mono />
        </div>
      </div>

      {/* 1. 테스트 요금제 */}
      <Section
        icon={ReceiptText}
        title="1. 테스트 요금제"
        hint="플레이온 학원 월 구독 플랜입니다. 선택한 금액은 주문 기록에 고정되고, 결제창에는 이 금액만 전달됩니다."
        right={<span className="text-[11px] text-slate-400">금액 변조는 아래 4번에서 검증합니다</span>}
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {plans.map((p) => {
            const active = p.plan_code === (selectedPlan?.plan_code || '');
            return (
              <button
                key={p.plan_code}
                type="button"
                onClick={() => {
                  setPlanCode(p.plan_code);
                  setOrder(null);
                  setTossResult(null);
                }}
                className={`rounded-xl border px-3.5 py-3 text-left transition ${
                  active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
                data-testid={`payment-lab-plan-${p.plan_code}`}
              >
                <p className={`text-xs font-semibold ${active ? 'text-white' : 'text-slate-900'}`}>{p.name}</p>
                <p className={`mt-1 text-lg font-bold ${active ? 'text-white' : 'text-slate-900'}`}>{fmtKRW(p.amount)}</p>
                <p className={`mt-0.5 text-[10.5px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {p.billing_cycle === 'YEARLY' ? '연간' : '월간'} · {p.plan_code}
                </p>
              </button>
            );
          })}
          {plans.length === 0 && <p className="text-sm text-slate-500">요금제를 불러오는 중…</p>}
        </div>
      </Section>

      {/* 2. 국내 결제 */}
      <Section
        icon={CreditCard}
        title="2. 국내 결제 · 토스페이먼츠 테스트 모드"
        hint="토스 공식 테스트 결제위젯으로 결제수단을 고르고 테스트 결제창을 호출합니다. 성공·취소 결과를 받아 금액 대조와 멱등 검증까지 수행합니다."
        right={
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
              isTestOnlyKey(TOSS_TEST_CLIENT_KEY)
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <KeyRound className="w-3 h-3" />
            {isTestOnlyKey(TOSS_TEST_CLIENT_KEY) ? '테스트 키 확인 · 실결제 아님' : '테스트 키 아님 · 차단'}
          </span>
        }
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <KV label="클라이언트 키" value={maskKey(TOSS_TEST_CLIENT_KEY)} mono testId="payment-lab-toss-key" />
          <KV label="키 종류" value={keyKindLabel(TOSS_TEST_CLIENT_KEY)} />
          <KV label="승인 API(서버 전용)" value={TOSS_CONFIRM_ENDPOINT.replace('https://', '')} mono />
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <KV label="주문번호 (orderId)" value={order?.order_id || '아직 없음'} mono testId="payment-lab-order-id" />
          <KV label="주문 금액" value={order ? fmtKRW(order.amount) : '—'} />
          <KV label="멱등키" value={order?.idempotency_key || '—'} mono />
        </div>

        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <p className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-600">
            <span>토스페이먼츠 테스트 결제위젯</span>
            <span className="text-[10px] font-normal text-slate-400">
              {tossWidget.status === 'ready'
                ? '결제수단 선택 · 약관 동의 후 아래 버튼으로 결제창을 엽니다'
                : tossWidget.status === 'loading'
                  ? '위젯을 불러오는 중…'
                  : '위젯을 불러오지 못했습니다'}
            </span>
          </p>
          <div id="toss-payment-methods" className="min-h-[120px]" data-testid="payment-lab-toss-widget" />
          <div id="toss-agreement" className="mt-2 min-h-[28px]" />
          {tossWidget.status === 'error' && (
            <p className="mt-1 text-[11px] text-rose-600">
              {tossWidget.error} · 네트워크나 광고 차단 설정을 확인해 주세요. (키가 살아 있으면 위젯이 표시됩니다)
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCreateOrder} disabled={!!busy} data-testid="payment-lab-create-order">
            {busy === 'order' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <ReceiptText className="w-3.5 h-3.5 mr-1" />}
            주문만 만들기
          </Button>
          <Button size="sm" onClick={handleOpenToss} disabled={!!busy} data-testid="payment-lab-open-toss">
            {busy === 'toss' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CreditCard className="w-3.5 h-3.5 mr-1" />}
            테스트 결제창 열기
          </Button>
          {order?.order_id && (
            <Button variant="ghost" size="sm" onClick={() => copy(order.order_id)}>
              <Copy className="w-3.5 h-3.5 mr-1" /> 주문번호 복사
            </Button>
          )}
          <span className="text-[11px] text-slate-500">
            결제창에서 테스트 카드(4242-4242-4242-4242)를 넣어도 승인·청구되지 않습니다.
          </span>
        </div>

        {busy === 'return' && (
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> 결제창 결과를 확인하는 중…
          </p>
        )}

        {tossResult && (
          <div className="mt-3 space-y-2" data-testid="payment-lab-toss-result">
            {tossResult.canceled ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                  <XCircle className="w-3.5 h-3.5 text-slate-500" /> 결제창에서 완료되지 않았습니다 (취소·실패)
                </p>
                <p className="mt-1 font-mono text-[10.5px] text-slate-500">{tossResult.code || 'PAY_PROCESS_CANCELED'}</p>
                {tossResult.message && <p className="mt-1 text-[11px] text-slate-600">{tossResult.message}</p>}
              </div>
            ) : (
              <>
                <StepRow
                  label={`① 결제창 인증 결과 수신 · ${fmtKRW(tossResult.amount)}`}
                  outcome="pass"
                  code="REDIRECT_RECEIVED"
                  message={`orderId ${tossResult.orderId}`}
                />
                <StepRow
                  label="② 응답 금액 ↔ 주문 기록 대조 (변조 차단)"
                  outcome={tossResult.check?.ok ? 'pass' : 'fail'}
                  code={tossResult.check?.code}
                  message={tossResult.check?.message}
                />
                <StepRow
                  label="③ 멱등 승인 검증 (중복 청구 차단)"
                  outcome={tossResult.capture?.ok ? 'pass' : 'fail'}
                  code={tossResult.capture?.code || 'NOT_RUN'}
                  message={tossResult.capture?.message || '금액 대조 실패로 승인 단계는 실행하지 않았습니다.'}
                />
                <p className="text-[11px] leading-relaxed text-slate-500">
                  ※ 실제 승인(confirm)은 시크릿 키가 필요한 서버 단계입니다. 정적 배포본에서는 호출하지 않으므로
                  카드에 실제 청구가 발생하지 않습니다.
                </p>
              </>
            )}
          </div>
        )}
      </Section>

      {/* 3. 해외 결제 */}
      <Section
        icon={Globe2}
        title="3. 해외 결제 · Stripe 테스트 모드"
        hint="Stripe 결제 흐름과 서버 이중 검증(웹훅·금액 재검증) 스펙을 함께 두었습니다. 서버 시크릿이 없으므로 클라이언트는 시뮬레이션으로 동작합니다."
        right={
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] text-amber-800" data-testid="payment-lab-stripe-mode">
            {stripe.modeLabel}
          </span>
        }
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <KV label="서버 코드(템플릿)" value={STRIPE_SERVER_TEMPLATE} mono />
          <KV label="웹훅 검증" value="Stripe-Signature + 이벤트 id" />
          <KV label="실연동 전환" value="서버 배포 + 환경변수 설정" />
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{stripe.note}</p>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {STRIPE_VERIFY_SPEC.map((s) => (
            <div key={s.stage} className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
              <p className="text-[11.5px] font-semibold text-slate-800">{s.stage}</p>
              <p className="mt-0.5 font-mono text-[9.5px] text-slate-500">{s.endpoint}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-600">{s.rule}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{s.guard}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleStripe} disabled={!!busy} data-testid="payment-lab-run-stripe">
            {busy === 'stripe' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <PlayCircle className="w-3.5 h-3.5 mr-1" />}
            서버 검증 순서 실행 (시뮬레이션)
          </Button>
          <span className="text-[11px] text-slate-500">실제 Stripe 호출 없이 서명·중복·금액 검증 규칙만 실행합니다.</span>
        </div>

        {stripeResult && (
          <div className="mt-3 space-y-2" data-testid="payment-lab-stripe-result">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
              <span className="font-mono">{stripeResult.order.order_id}</span>
              <span className="font-mono">{stripeResult.intentId}</span>
              <span
                className={`rounded-full border px-2 py-0.5 ${
                  stripeResult.passed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {stripeResult.passed ? '모든 단계 기대대로 동작' : '확인 필요'}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {stripeResult.steps.map((s) => (
                <StepRow key={s.name} label={s.name} outcome={s.outcome} code={s.code} message={s.message} />
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* 4. 안정성 테스트 */}
      <Section icon={ShieldCheck} title="4. 결제 안정성 테스트" hint="중복 결제와 금액 변조를 실제 주문 기록으로 시험합니다.">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">중복 결제 차단 (멱등키)</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  같은 주문에 같은 멱등키로 두 번 승인을 요청합니다. 첫 요청만 통과하고 두 번째는 중복으로 막혀야 합니다.
                </p>
              </div>
              <KeyRound className="w-4 h-4 shrink-0 text-slate-400" />
            </div>
            <Button variant="outline" size="sm" className="mt-2" onClick={handleIdem} disabled={!!busy} data-testid="payment-lab-run-idem">
              {busy === 'idem' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1" />}
              중복 결제 차단 테스트
            </Button>
            {idemResult && (
              <div className="mt-2 space-y-1.5" data-testid="payment-lab-idem-result">
                <StepRow label={`1차 승인 요청 · ${fmtKRW(idemResult.order.amount)}`} outcome={idemResult.first.ok ? 'pass' : 'fail'} code={idemResult.first.code} message={idemResult.first.message} />
                <StepRow label="2차 승인 요청 (같은 멱등키)" outcome={idemResult.second.ok ? 'fail' : 'pass'} code={idemResult.second.code} message={idemResult.second.message} />
                <p className={`flex items-center gap-1.5 text-[11px] ${idemResult.passed ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {idemResult.passed ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                  {idemResult.passed ? '이중 청구가 차단되었습니다.' : '결과를 확인해 주세요.'}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">금액 변조 시도 차단</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  정상 {fmtKRW(selectedPlan?.amount)} 주문에 100원을 보내 봅니다. 결제창 결과 대조와 승인 단계 모두에서 막혀야 합니다.
                </p>
              </div>
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            </div>
            <Button variant="outline" size="sm" className="mt-2" onClick={handleTamper} disabled={!!busy} data-testid="payment-lab-run-tamper">
              {busy === 'tamper' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5 mr-1" />}
              금액 변조 차단 테스트
            </Button>
            {tamperResult && (
              <div className="mt-2 space-y-1.5" data-testid="payment-lab-tamper-result">
                <StepRow label="① 결제창 결과 금액 대조" outcome={tamperResult.redirectCheck.ok ? 'fail' : 'pass'} code={tamperResult.redirectCheck.code} message={tamperResult.redirectCheck.message} />
                <StepRow label="② 승인 단계 금액 대조" outcome={tamperResult.captureCheck.ok ? 'fail' : 'pass'} code={tamperResult.captureCheck.code} message={tamperResult.captureCheck.message} />
                <p className={`flex items-center gap-1.5 text-[11px] ${tamperResult.passed ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {tamperResult.passed ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                  {tamperResult.passed ? '변조된 금액이 모두 차단되었습니다.' : '결과를 확인해 주세요.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* 5. 서버 승인 템플릿 안내 */}
      <Section icon={Terminal} title="5. 서버 승인·웹훅 템플릿" hint="실결제로 전환할 때 그대로 배포할 수 있는 코드입니다.">
        <div className="grid gap-2 sm:grid-cols-5">
          {[
            '① 주문 기록에서 금액 재확인',
            '② 멱등키 중복 승인 차단',
            '③ PG 승인 API (시크릿 키)',
            '④ 웹훅 서명·이벤트 중복 검증',
            '⑤ 결제 로그·정산 기록',
          ].map((t) => (
            <div key={t} className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-[10.5px] leading-relaxed text-slate-600">
              {t}
            </div>
          ))}
        </div>
        <p className="mt-2 font-mono text-[11px] text-slate-500">functions/paymentVerify.js · functions/README.md</p>
      </Section>

      {/* 6. 테스트 로그 */}
      <Section
        icon={FlaskConical}
        title="6. 테스트 로그 (hq_payment_test_logs)"
        hint="테스트실에서 일어난 모든 시도를 기록합니다. 카드 정보는 저장하지 않습니다."
        right={
          <Button variant="ghost" size="sm" onClick={loadLogs} disabled={logsState.loading}>
            {logsState.loading ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1" />}
            새로고침
          </Button>
        }
      >
        {logsState.error ? (
          <p className="text-xs text-rose-600">{logsState.error}</p>
        ) : logs.length === 0 ? (
          <p className="text-xs text-slate-500">아직 기록이 없습니다. 위에서 테스트를 실행해 보세요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs" data-testid="payment-lab-logs">
              <thead className="text-slate-500">
                <tr className="border-b border-slate-100">
                  <th className="text-left font-medium px-2 py-2 whitespace-nowrap">시각</th>
                  <th className="text-left font-medium px-2 py-2 whitespace-nowrap">채널</th>
                  <th className="text-left font-medium px-2 py-2 whitespace-nowrap">결과</th>
                  <th className="text-left font-medium px-2 py-2">메시지</th>
                  <th className="text-right font-medium px-2 py-2 whitespace-nowrap">금액</th>
                  <th className="text-left font-medium px-2 py-2 whitespace-nowrap">주문번호</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {logs.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2 py-2 whitespace-nowrap text-slate-500 tabular-nums">{fmtTime(row.created_date)}</td>
                    <td className="px-2 py-2 whitespace-nowrap text-slate-700">{CHANNEL_LABEL[row.channel] || row.channel}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] ${TONE[row.status] || TONE.info}`}>
                        {STATUS_LABEL[row.status] || row.status}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-slate-600">
                      <span className="font-mono text-[10px] text-slate-400">{row.code}</span>
                      {row.message ? ` · ${row.message}` : ''}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap text-slate-700 tabular-nums">{row.amount ? fmtKRW(row.amount) : '—'}</td>
                    <td className="px-2 py-2 font-mono text-[10px] text-slate-500">{row.order_id || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <p className="pb-6 text-center text-[11px] text-slate-400">
        {LAB_STATUS_LINE} · 이 화면의 링크는 본사 사이드바에만 있습니다.
      </p>
    </div>
  );
}
