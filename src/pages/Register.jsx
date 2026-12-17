import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import { toast } from "@/components/ui/use-toast";
import { safeReturnTo } from "@/lib/authReturnTo";
import { resolveLoginDestination } from "@/lib/authRedirect";
import { withBase } from '@/lib/appPath';
import { checkSignupAllowed, bindDevice, registerSharedDevice, getDeviceId } from '@/lib/signupDevice';

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  // 1기기 1계정 (문자 비용 0원) — 이 기기에 이미 계정이 있으면 가입을 막는다
  const [deviceBlock, setDeviceBlock] = useState("");
  const [sharedOpen, setSharedOpen] = useState(false);
  const [sharedCode, setSharedCode] = useState("");
  const [sharedMsg, setSharedMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setDeviceBlock("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      // ── 문자 인증 없이 0원으로: 이 기기에 이미 계정이 있는지 먼저 본다 ──
      const allowed = await checkSignupAllowed({ email, deviceId: getDeviceId() });
      if (!allowed.ok) {
        setDeviceBlock(allowed.message);
        setError(allowed.message);
        return;
      }
      const created = await base44.auth.register({ email, password });
      // 가입 성공 → 이 기기에 계정을 묶는다(다음 가입을 막는 표식)
      try {
        await bindDevice({ uid: created?.id || created?.auth_uid || '', email });
      } catch (e) { /* 묶지 못해도 가입은 끝난 것이다 */ }

      // 실서버(Firebase Auth) 모드에서는 이메일 인증 코드 없이 바로 로그인된다.
      if (base44.auth.requiresOtp && !base44.auth.requiresOtp()) {
        const returnTo = safeReturnTo();
        if (returnTo && returnTo !== "/") {
          window.location.href = withBase(returnTo);
          return;
        }
        const { destination } = await resolveLoginDestination();
        window.location.href = withBase(destination || "/");
        return;
      }

      setShowOtp(true);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await base44.auth.verifyOtp({ email, otpCode });
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }
      window.location.href = withBase(safeReturnTo());
    } catch (err) {
      setError(err.message || "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    try {
      await base44.auth.resendOtp(email);
      toast({
        title: "Code sent",
        description: "Check your email for the new code.",
      });
    } catch (err) {
      setError(err.message || "Failed to resend code");
    }
  };

  const handleGoogle = async () => {
    setError("");
    setDeviceBlock("");
    // 구글 가입도 같은 기기 1계정 — 이미 계정이 있으면 로그인으로 안내한다
    const allowed = await checkSignupAllowed({ email: '', deviceId: getDeviceId() });
    if (!allowed.ok) {
      setDeviceBlock(allowed.message);
      setError(allowed.message);
      return;
    }
    base44.auth.loginWithProvider("google", safeReturnTo());
  };

  const handleSharedDevice = async () => {
    setSharedMsg("");
    const res = await registerSharedDevice({ academyCode: sharedCode });
    setSharedMsg(res.message);
    if (res.ok) {
      setDeviceBlock("");
      setError("");
      setSharedOpen(false);
      try { await bindDevice({ shared: true, academy_code: sharedCode, email: `shared@${sharedCode}` }); } catch (e) { /* noop */ }
    }
  };

  if (showOtp) {
    return (
      <AuthLayout
        icon={Mail}
        title="Verify your email"
        subtitle={`We sent a code to ${email}`}
      >
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}
        <div className="flex justify-center mb-6">
          <InputOTP
            maxLength={6}
            value={otpCode}
            onChange={setOtpCode}
            autoFocus
            autoComplete="one-time-code"
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button
          className="w-full h-12 font-medium"
          onClick={handleVerify}
          disabled={loading || otpCode.length < 6}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Verifying...
            </>
          ) : (
            "Verify"
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground mt-4">
          Didn't receive the code?{" "}
          <button onClick={handleResend} className="text-primary font-medium hover:underline">
            Resend
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your account"
      subtitle="Sign up to get started"
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={"/login" + (safeReturnTo() !== "/" ? "?returnTo=" + encodeURIComponent(safeReturnTo()) : "")}
            className="text-primary font-medium hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-6"
        onClick={handleGoogle}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">or</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      {deviceBlock ? (
        <div className="mb-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900" data-testid="device-limit-notice">
          <p className="font-bold">🔒 1기기 1계정 — 이 기기에는 이미 계정이 있어요</p>
          <p className="leading-relaxed">{deviceBlock}</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/login" className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11.5px] font-bold text-white">
              기존 계정으로 로그인
            </Link>
            <button
              type="button"
              onClick={() => setSharedOpen((v) => !v)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11.5px] font-bold text-amber-900"
            >
              🏫 학원 공용 태블릿이에요
            </button>
          </div>
          {sharedOpen ? (
            <div className="space-y-1.5 rounded-lg bg-white p-2.5" data-testid="shared-device-form">
              <p className="text-[11px] font-semibold text-slate-600">원장님께 받은 학원 코드를 넣으면 이 태블릿은 공용 기기로 바뀌고, 학생 여러 명이 각자 가입할 수 있어요.</p>
              <div className="flex gap-1.5">
                <Input
                  value={sharedCode}
                  onChange={(e) => setSharedCode(e.target.value)}
                  placeholder="학원 코드 (예: ACE-ENG)"
                  className="h-9 text-[12px]"
                  data-testid="shared-device-code"
                />
                <Button type="button" onClick={handleSharedDevice} className="h-9 shrink-0 px-3 text-[12px]">
                  공용 기기로 등록
                </Button>
              </div>
              {sharedMsg ? <p className="text-[11px] font-semibold text-slate-700">{sharedMsg}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
