import React, { useState } from 'react';
import { KeyRound, Loader2, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HQ_PIN_LENGTH, normalizeHqPin, unlockHqWithPin, verifyHqPin } from '@/lib/hqPin';

/**
 * HqPinAccess — 본사 관리자 접속 번호 입력 (8자리)
 *
 * 권한이 없는 상태(로그아웃·일반 계정)에서 번호만 넣으면
 * 본사 슈퍼관리자(hq · u_hq_admin) 세션으로 열린다. (해시 비교)
 */
export default function HqPinAccess({ onSuccess, compact = false, autoFocus = false, helperText = '', switchSession = true }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    if (e) e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    // switchSession=false — 번호가 맞는지만 확인하고 세션은 그대로 둔다(데모 역할 전환 잠금 해제용).
    let res;
    if (switchSession) {
      res = await unlockHqWithPin(pin);
    } else {
      const ok = await verifyHqPin(pin);
      res = ok
        ? { ok: true, message: '본사 관리자 접속 번호를 확인했습니다.' }
        : { ok: false, message: '관리자 접속 번호가 올바르지 않습니다.' };
    }
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setDone(true);
    try {
      onSuccess?.(res);
    } catch {
      /* 이동·새로고침은 호출한 화면이 맡는다 */
    }
  };

  if (done) {
    return (
      <div className="flex items-center gap-2 text-emerald-700 text-sm" data-testid="hq-pin-done">
        <ShieldCheck className="w-4 h-4" /> {switchSession ? '본사 관리자로 접속했습니다. 화면을 여는 중...' : '접속 번호를 확인했습니다.'}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2" data-testid="hq-pin-form">
      <div className="space-y-1">
        <Label htmlFor="hq-pin" className={`${compact ? 'text-[11px]' : 'text-xs'} text-slate-600`}>
          관리자 접속 번호 ({HQ_PIN_LENGTH}자리)
        </Label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
            <Input
              id="hq-pin"
              data-testid="hq-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus={autoFocus}
              maxLength={HQ_PIN_LENGTH}
              placeholder={'•'.repeat(HQ_PIN_LENGTH)}
              value={pin}
              onChange={(e) => {
                setPin(normalizeHqPin(e.target.value));
                setError('');
              }}
              className={`pl-10 font-mono tracking-widest ${compact ? 'h-9 text-sm' : 'h-10'}`}
            />
          </div>
          <Button
            type="submit"
            disabled={busy || pin.length !== HQ_PIN_LENGTH}
            data-testid="hq-pin-submit"
            className={`${compact ? 'h-9 px-3 text-xs' : 'h-10 px-4 text-sm'} bg-slate-900 hover:bg-slate-800`}
          >
            {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-1.5" />}
            본사 관리자 접속
          </Button>
        </div>
      </div>
      {error && (
        <p className="text-[11px] text-rose-600 flex items-center gap-1" data-testid="hq-pin-error">
          <ShieldAlert className="w-3 h-3" /> {error}
        </p>
      )}
      {helperText && !error && <p className="text-[11px] text-slate-400">{helperText}</p>}
    </form>
  );
}
