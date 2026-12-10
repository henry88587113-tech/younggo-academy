import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Settings2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Copy,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  KeyRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import { copyText } from '@/lib/siteAddress';
import {
  EMAILJS_DASHBOARD,
  EMAILJS_FREE_PLAN,
  EMAILJS_SIGNUP,
  emailSettingsSummary,
  isEmailjsConfigured,
  loadEmailSettings,
  missingEmailjsFields,
  saveEmailSettings,
} from '@/lib/emailSettings';
import { sendEmailjs } from '@/lib/emailjs';
import { buildApprovalMail, buildGmailComposeUrl } from '@/lib/approvalMail';

/**
 * EmailjsSettingsPanel — 본사 '가맹신청 관리' 상단의 자동 메일 설정 패널.
 *
 * 원장님이 아니라 본사 담당자가 한 번만 넣으면 되는 3개 값
 * (Service ID · Template ID · Public Key)을 저장하고, 그 자리에서 테스트 발송까지 한다.
 */

const TEMPLATE_VARIABLES = [
  { key: 'to_email', desc: '받는 사람 이메일 (원장님)' },
  { key: 'to_name', desc: '받는 사람 이름 (원장님)' },
  { key: 'academy_name', desc: '학원명' },
  { key: 'site_url', desc: '학원 공개 홈페이지 주소' },
  { key: 'admin_url', desc: '원장님 관리자 페이지 주소' },
  { key: 'login_email', desc: '로그인 이메일(ID)' },
  { key: 'message', desc: '안내 본문 전체 (줄바꿈 유지)' },
];

const VALUE_FIELDS = [
  { key: 'service_id', label: 'Service ID', placeholder: 'service_xxxxxxx', hint: 'EmailJS > Email Services 에서 Gmail 을 연결하면 생깁니다.' },
  { key: 'template_id', label: 'Template ID', placeholder: 'template_xxxxxxx', hint: 'EmailJS > Email Templates 의 템플릿 ID 입니다.' },
  { key: 'public_key', label: 'Public Key', placeholder: 'AbCdEfGhIjKlMnOp', hint: 'EmailJS > Account > General 의 Public Key 입니다. (공개용 키)' },
];

export default function EmailjsSettingsPanel({ onSettingsLoaded }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ service_id: '', template_id: '', public_key: '' });
  const [source, setSource] = useState('');
  const [saving, setSaving] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const settings = await loadEmailSettings();
      if (!active) return;
      setForm({
        service_id: settings.service_id || '',
        template_id: settings.template_id || '',
        public_key: settings.public_key || '',
      });
      setSource(settings.__source || '');
      setLoading(false);
      onSettingsLoaded?.(settings);
      try {
        const me = await base44.auth.me();
        if (active && me?.email) setTestTo(me.email);
      } catch {
        /* 테스트 받는 사람은 직접 입력할 수 있다 */
      }
    })();
    return () => {
      active = false;
    };
    // 설정은 패널이 처음 열릴 때 한 번 읽는다.
  }, []);

  const summary = useMemo(() => emailSettingsSummary(form), [form]);

  const update = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value.trim() }));
    setTestResult(null);
  };

  const save = async () => {
    setSaving(true);
    const res = await saveEmailSettings(form);
    setSaving(false);
    onSettingsLoaded?.(res.settings);
    if (res.remote_saved) {
      setSource('firestore');
      toast({
        title: '자동 메일 설정을 저장했습니다.',
        description: '본사 다른 PC·휴대폰에서도 같은 설정으로 발송됩니다.',
      });
    } else if (res.local_saved) {
      setSource('local');
      toast({
        title: '이 브라우저에 저장했습니다.',
        description: `서버(Firestore) 저장은 실패했습니다. ${res.remote_error || ''}`.trim(),
      });
    } else {
      toast({ variant: 'destructive', title: '설정을 저장하지 못했습니다.', description: res.remote_error || '' });
    }
  };

  const sendTest = async () => {
    if (!testTo.trim()) {
      toast({ variant: 'destructive', title: '테스트 받을 이메일을 입력해 주세요.' });
      return;
    }
    if (!isEmailjsConfigured(form)) {
      toast({
        variant: 'destructive',
        title: '3개 값을 모두 입력해야 테스트할 수 있습니다.',
        description: `${missingEmailjsFields(form).join(', ')} 가 비어 있습니다.`,
      });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const sample = buildApprovalMail({
      academy_name: '플레이온 테스트 학원',
      academy_code: 'test-academy',
      owner_name: testTo.split('@')[0] || '원장님',
      login_email: testTo.trim(),
    });
    const res = await sendEmailjs(
      { ...sample.params, subject: '[플레이온 테스트] 자동 메일 설정 확인' },
      form
    );
    setTesting(false);
    setTestResult({
      ...res,
      gmail_url: buildGmailComposeUrl({
        to: testTo.trim(),
        subject: '[플레이온 테스트] 자동 메일 설정 확인',
        body: sample.message,
      }),
    });
    if (res.ok) {
      toast({ title: '테스트 메일을 보냈습니다.', description: `${testTo.trim()} 받은 편지함을 확인해 주세요.` });
    } else {
      toast({ variant: 'destructive', title: '테스트 메일 발송 실패', description: res.message });
    }
  };

  const badgeClass =
    summary.state === 'ready'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : summary.state === 'partial'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-slate-100 text-slate-500 border-slate-200';

  return (
    <Card className="border-slate-200 shadow-sm" data-testid="emailjs-settings-panel">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-600" />
              자동 메일 설정 (EmailJS)
              <Badge variant="outline" className={`text-[10px] ${badgeClass}`} data-testid="emailjs-status-badge">
                {loading ? '확인 중...' : summary.label}
              </Badge>
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              승인 버튼을 누르면 원장님 이메일로 <b>승인 안내 메일</b>이 자동 발송됩니다. 무료 플랜은{' '}
              <b>월 {EMAILJS_FREE_PLAN.requests}통 · 0원</b>이고 카드 등록도 필요 없습니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const ok = await copyText(TEMPLATE_VARIABLES.map((v) => `{{${v.key}}}`).join('\n'));
                toast({ title: ok ? '템플릿 변수를 복사했습니다.' : '복사에 실패했습니다.' });
              }}
              className="h-7 px-2 text-xs"
            >
              <Copy className="w-3 h-3 mr-1" /> 변수 복사
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen((v) => !v)}
              data-testid="emailjs-toggle"
              className="h-7 px-2 text-xs"
            >
              <Settings2 className="w-3 h-3 mr-1" />
              {open ? '접기' : '설정 열기'}
              {open ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      {open && (
        <CardContent className="space-y-4" data-testid="emailjs-settings-body">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {VALUE_FIELDS.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={`emailjs-${f.key}`} className="text-xs font-medium text-slate-600">
                  {f.label}
                </Label>
                <Input
                  id={`emailjs-${f.key}`}
                  data-testid={`emailjs-${f.key}`}
                  className="font-mono text-xs"
                  placeholder={f.placeholder}
                  value={form[f.key]}
                  onChange={update(f.key)}
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="text-[11px] text-slate-400 leading-snug">{f.hint}</p>
              </div>
            ))}
          </div>

          {source === 'env' && (
            <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 leading-relaxed" data-testid="emailjs-default-keys">
              플레이온 기본 키(service_playon · template_ppds46d)가 이미 들어 있습니다. 이대로 두면 승인 즉시 발송됩니다.
              다른 계정으로 바꾸려면 위 값을 고쳐 [설정 저장]을 누르세요.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={save} disabled={saving} data-testid="emailjs-save">
              {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
              설정 저장
            </Button>
            <span className="text-[11px] text-slate-400">
              저장 위치: Firestore(hq_settings/emailjs) + 이 브라우저
              {source === 'local' && ' · 지금은 이 브라우저에만 저장됨'}
              {source === 'env' && ' · 빌드 기본값 사용 중'}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-indigo-500" />
              테스트 메일 보내기
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[220px] space-y-1">
                <Label htmlFor="emailjs-test-to" className="text-[11px] text-slate-500">
                  받을 이메일
                </Label>
                <Input
                  id="emailjs-test-to"
                  data-testid="emailjs-test-to"
                  className="h-8 text-xs"
                  placeholder="본사 이메일 (예: hq@playon.kr)"
                  value={testTo}
                  onChange={(e) => setTestTo(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={sendTest}
                disabled={testing}
                data-testid="emailjs-test-send"
                className="h-8"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                테스트 메일 보내기
              </Button>
            </div>
            {testResult && (
              <div
                className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                  testResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
                data-testid="emailjs-test-result"
              >
                <p className="font-medium">
                  {testResult.ok ? '테스트 메일 발송 성공' : '테스트 메일 발송 실패'} · {testResult.to}
                </p>
                {!testResult.ok && <p className="mt-0.5">{testResult.message}</p>}
                {!testResult.ok && (
                  <a
                    href={testResult.gmail_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 mt-1 font-medium underline"
                  >
                    <ExternalLink className="w-3 h-3" /> Gmail 작성 창으로 보내기
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 space-y-2" data-testid="emailjs-guide">
            <p className="text-xs font-semibold text-indigo-800 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              발급 순서 (처음 한 번, 10분)
            </p>
            <ol className="text-[11px] text-slate-700 leading-relaxed space-y-1 list-decimal pl-4">
              <li>
                <a href={EMAILJS_SIGNUP} target="_blank" rel="noreferrer" className="text-indigo-700 underline">
                  emailjs.com
                </a>{' '}
                가입 (무료 · 카드 등록 없음)
              </li>
              <li>
                <b>Email Services → Add New Service → Gmail</b> 연결 → 생긴 <b>Service ID</b> 복사
              </li>
              <li>
                <b>Email Templates → Create New Template</b> → 제목에{' '}
                <span className="font-mono">{'{{subject}}'}</span>, 본문에{' '}
                <span className="font-mono">{'{{message}}'}</span>, To Email 에{' '}
                <span className="font-mono">{'{{to_email}}'}</span> 입력 → <b>Template ID</b> 복사
              </li>
              <li>
                <b>Account → General</b> 의 <b>Public Key</b> 복사 → 위 세 칸에 붙여 넣고 저장
              </li>
              <li>아래 [테스트 메일 보내기]로 한 번 확인하면 끝입니다.</li>
            </ol>
            <div className="rounded-lg bg-white/70 border border-indigo-100 px-3 py-2">
              <p className="text-[11px] font-medium text-slate-700 mb-1">
                템플릿에 넣을 변수 (그대로 붙여 넣으세요)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5">
                {TEMPLATE_VARIABLES.map((v) => (
                  <p key={v.key} className="text-[11px] text-slate-500">
                    <span className="font-mono text-slate-800">{`{{${v.key}}}`}</span> — {v.desc}
                  </p>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
              <AlertTriangle className="w-3 h-3 mt-0.5 text-amber-500 shrink-0" />
              {EMAILJS_FREE_PLAN.note} 설정이 없거나 발송이 실패하면 승인 창에서{' '}
              <b>Gmail 작성 창으로 바로 보내기</b> 버튼이 나타나 업무가 멈추지 않습니다.
            </p>
            <a
              href={EMAILJS_DASHBOARD}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-indigo-700 underline"
            >
              <ExternalLink className="w-3 h-3" /> EmailJS 대시보드 열기
            </a>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
