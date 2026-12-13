import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { submitFranchiseInquiry } from '@/lib/franchise';
import { onFranchiseApply } from '@/lib/franchiseApply';
import { normalizeAcademyCode, validateAcademyCode } from '@/server/shared/franchiseSite.ts';
import {
  Loader2,
  CheckCircle2,
  Store,
  Send,
  ArrowRight,
  Copy,
  Globe,
  Mail,
  UserRound,
  MapPin,
  Phone,
  Link2,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { copyText } from '@/lib/siteAddress';
import { captureSalesRef, recordSalesLead } from '@/lib/salesLeads';

const EMPTY = {
  academy_name: '',
  owner_name: '',
  address: '',
  phone: '',
  email: '',
  requested_code: '',
  call_time: '',
  message: '',
};

// 영업사원 링크(?ref=kim01)로 들어왔는지 — 접수되면 통합 영업센터에도 함께 남긴다.
const CALL_TIME_OPTIONS = ['오전 10~12시', '오후 2~5시', '오후 5~7시', '저녁 7~9시'];

/**
 * FranchiseApplyDialog
 * 본사 공개 홈페이지의 '가맹점 신청' 창.
 * 접수되면 FranchiseInquiry(NEW)로 저장되고, 본사 관리자 '가맹신청 관리'에서 승인하면
 * 학원 사이트와 임시 주소가 자동으로 만들어진다.
 */
export default function FranchiseApplyDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    return onFranchiseApply(() => {
      setOpen(true);
      setErrors({});
      setReceipt(null);
    });
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const validate = () => {
    const next = {};
    if (!form.academy_name.trim()) next.academy_name = '학원명을 입력해 주세요.';
    if (!form.owner_name.trim()) next.owner_name = '원장님 성함을 입력해 주세요.';
    if (!form.address.trim()) next.address = '위치(주소)를 입력해 주세요.';
    if (!form.phone.trim()) next.phone = '전화번호를 입력해 주세요.';
    if (!form.email.trim()) next.email = '이메일을 입력해 주세요.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = '올바른 이메일 형식이 아닙니다.';
    if (form.requested_code.trim()) {
      const code = normalizeAcademyCode(form.requested_code);
      const codeError = validateAcademyCode(code);
      if (codeError) next.requested_code = codeError;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e && e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    const res = await submitFranchiseInquiry({
      academy_name: form.academy_name.trim(),
      owner_name: form.owner_name.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      requested_code: form.requested_code.trim(),
      message: form.message.trim(),
    });
    setSubmitting(false);
    if (res?.success) {
      // 통합 영업센터(/younggo-academy/sales/)에도 같은 접수를 남긴다.
      //  실패해도 가맹 신청 자체는 이미 접수되었으므로 화면은 그대로 진행한다.
      const refCode = captureSalesRef();
      recordSalesLead({
        type: 'franchise',
        refCode: refCode || 'HQ',
        name: form.owner_name.trim(),
        phone: form.phone.trim(),
        preferredCallTime: form.call_time.trim(),
        program: '플레이온 가맹점',
        memo: [form.academy_name.trim(), form.address.trim(), form.message.trim()].filter(Boolean).join(' / '),
        source: 'younggo-academy-franchise',
      });
      setReceipt(res.data);
      return;
    }
    setErrors({ form: res?.error_message || '신청 접수 중 오류가 발생했습니다.' });
  };

  const close = (next) => {
    setOpen(next);
    if (!next) {
      setForm(EMPTY);
      setErrors({});
      setReceipt(null);
    }
  };

  const copyReceipt = async () => {
    if (!receipt) return;
    const text = [
      `[플레이온 가맹점 신청 접수] ${receipt.receipt_no}`,
      `· 학원명: ${receipt.academy_name}`,
      `· 원장님: ${receipt.owner_name}`,
      `· 이메일: ${receipt.email}`,
      receipt.requested_code ? `· 희망 주소: #/a/${receipt.requested_code}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await copyText(text);
    toast({
      title: ok ? '접수 내용이 복사되었습니다.' : '복사에 실패했습니다.',
      variant: ok ? undefined : 'destructive',
    });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" data-testid="franchise-apply-dialog">
        {receipt ? (
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            </div>
            <DialogHeader>
              <DialogTitle className="text-center text-lg">가맹점 신청이 접수되었습니다</DialogTitle>
              <DialogDescription className="text-center">
                접수번호 <span className="font-mono font-semibold text-slate-700">{receipt.receipt_no}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left space-y-1.5">
              <p className="text-sm text-slate-700">
                <span className="font-medium">{receipt.academy_name}</span> · {receipt.owner_name} 원장님
              </p>
              <p className="text-xs text-slate-500">{receipt.email}</p>
              {receipt.requested_code && (
                <p className="text-xs text-slate-500">
                  희망 주소: <span className="font-mono">#/a/{receipt.requested_code}</span>
                </p>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-left">
              <p className="text-xs font-semibold text-indigo-700 mb-1.5">다음 순서</p>
              <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
                <li>본사가 접수 내용을 확인합니다. (영업일 기준 1~2일)</li>
                <li>승인되면 학원 홈페이지와 임시 접속 주소가 자동으로 만들어집니다.</li>
                <li>입력하신 이메일로 원장님 계정과 접속 주소를 안내드립니다.</li>
              </ol>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2">
              <Button variant="outline" className="flex-1" onClick={copyReceipt}>
                <Copy className="w-4 h-4 mr-1.5" />
                접수 내용 복사
              </Button>
              <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={() => close(false)}>
                확인
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Store className="w-5 h-5 text-indigo-600" />
                가맹점 신청
              </DialogTitle>
              <DialogDescription>
                학원 정보를 남겨 주시면 본사 확인 후 <b>학원 전용 홈페이지와 접속 주소</b>를 만들어 드립니다.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={submit} className="space-y-4 mt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_academy_name">학원명 *</Label>
                  <div className="relative">
                    <Store className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_academy_name"
                      className="pl-9"
                      value={form.academy_name}
                      onChange={(e) => set('academy_name', e.target.value)}
                      placeholder="예) 강남 에이스 잉글리시"
                    />
                  </div>
                  {errors.academy_name && <p className="text-xs text-red-600">{errors.academy_name}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fa_owner_name">원장님 성함 *</Label>
                  <div className="relative">
                    <UserRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_owner_name"
                      className="pl-9"
                      value={form.owner_name}
                      onChange={(e) => set('owner_name', e.target.value)}
                      placeholder="예) 김도현"
                    />
                  </div>
                  {errors.owner_name && <p className="text-xs text-red-600">{errors.owner_name}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fa_phone">전화번호 *</Label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_phone"
                      className="pl-9"
                      value={form.phone}
                      onChange={(e) => set('phone', e.target.value)}
                      placeholder="02-000-0000"
                    />
                  </div>
                  {errors.phone && <p className="text-xs text-red-600">{errors.phone}</p>}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_address">위치(주소) *</Label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_address"
                      className="pl-9"
                      value={form.address}
                      onChange={(e) => set('address', e.target.value)}
                      placeholder="예) 서울특별시 강남구 역삼로 210, 4층"
                    />
                  </div>
                  {errors.address && <p className="text-xs text-red-600">{errors.address}</p>}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_email">이메일 * (원장님 로그인 ID로 사용됩니다)</Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_email"
                      className="pl-9"
                      type="email"
                      value={form.email}
                      onChange={(e) => set('email', e.target.value)}
                      placeholder="owner@myacademy.kr"
                    />
                  </div>
                  {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_code">
                    희망 학원 주소 (선택)
                    <span className="ml-1 font-normal text-slate-400">— 비워 두면 본사가 정해 드립니다</span>
                  </Label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="fa_code"
                      className="pl-9 font-mono"
                      value={form.requested_code}
                      onChange={(e) => set('requested_code', e.target.value)}
                      placeholder="예) gangnam-ace"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    영문 소문자·숫자·하이픈. 승인되면 <span className="font-mono">#/a/{normalizeAcademyCode(form.requested_code) || 'my-academy'}</span> 로 열립니다.
                  </p>
                  {errors.requested_code && <p className="text-xs text-red-600">{errors.requested_code}</p>}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_call_time">
                    통화하기 편한 시간 (선택)
                    <span className="ml-1 font-normal text-slate-400">— 본사가 이 시간에 전화드립니다</span>
                  </Label>
                  <Input
                    id="fa_call_time"
                    value={form.call_time}
                    onChange={(e) => set('call_time', e.target.value)}
                    placeholder="예) 오후 2~5시"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {CALL_TIME_OPTIONS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => set('call_time', t)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                          form.call_time === t
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fa_message">하고 싶은 말 (선택)</Label>
                  <Textarea
                    id="fa_message"
                    rows={2}
                    value={form.message}
                    onChange={(e) => set('message', e.target.value)}
                    placeholder="예) 초등·중등 40명 규모입니다. 3월 개원 예정이에요."
                  />
                </div>
              </div>

              {errors.form && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {errors.form}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-slate-400">
                  승인 전까지는 어떤 사이트도 공개되지 않습니다.
                </p>
                <Button type="submit" disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700">
                  {submitting ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-1.5" />
                  )}
                  {submitting ? '접수 중...' : '가맹점 신청 접수'}
                  {!submitting && <ArrowRight className="w-3.5 h-3.5 ml-1.5" />}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
