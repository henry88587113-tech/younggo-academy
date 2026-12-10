import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Mail, Lock, Loader2, KeyRound } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import HqPinAccess from "@/components/hq/HqPinAccess";
import { safeReturnTo } from "@/lib/authReturnTo";
import { resolveLoginDestination } from "@/lib/authRedirect";
import { useAuth } from "@/lib/AuthContext";
import { withBase } from '@/lib/appPath';

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  // Post-login destination (e.g. the MCP OAuth consent page sends users here
  // with returnTo so the grant flow can resume). Same-origin paths only.
  const returnTo = safeReturnTo();
  const { isAuthenticated, isLoadingAuth } = useAuth();

  // 이미 인증된 사용자는 역할 페이지로 이동 (무한 redirect 방지: 1회만 실행)
  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated) return;
    if (returnTo && returnTo !== "/") {
      window.location.href = withBase(returnTo);
      return;
    }
    setRedirecting(true);
    resolveLoginDestination().then(({ destination }) => {
      if (destination) {
        window.location.href = withBase(destination);
      } else {
        setRedirecting(false);
      }
    });
  }, [isLoadingAuth, isAuthenticated, returnTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await base44.auth.loginViaEmailPassword(email, password);

      // 명시적 returnTo (MCP OAuth consent 등) 가 있으면 우선 적용
      if (returnTo && returnTo !== "/") {
        window.location.href = withBase(returnTo);
        return;
      }

      // 역할별 리다이렉트
      const { destination, error: roleError } = await resolveLoginDestination();
      if (roleError) {
        setError(roleError);
        setLoading(false);
        return;
      }
      window.location.href = withBase(destination || "/");
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    base44.auth.loginWithProvider("google", returnTo);
  };

  if (redirecting) {
    return (
      <AuthLayout
        icon={LogIn}
        title="이동 중"
        subtitle="잠시만 기다려주세요"
      >
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={LogIn}
      title="Welcome back"
      subtitle="Log in to your account"
      footer={
        <>
          Don't have an account?{" "}
          <Link
            to={"/register" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
            className="text-primary font-medium hover:underline"
          >
            Create one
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Logging in...
            </>
          ) : (
            "Log in"
          )}
        </Button>
      </form>

      {/* 본사 관리자 전용 — 접속 번호로 본사(hq) 화면에 바로 들어가는 길 */}
      <div className="mt-6 pt-5 border-t border-border" data-testid="hq-pin-login-section">
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <KeyRound className="w-4 h-4 text-primary" /> 본사 관리자 전용
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 mb-2">
          구글 로그인 없이 본사 관리자 접속 번호로 들어갈 수 있습니다.
        </p>
        <HqPinAccess
          compact
          onSuccess={() => {
            window.location.href = withBase(returnTo && returnTo !== "/" ? returnTo : "/hq/dashboard");
          }}
        />
      </div>
    </AuthLayout>
  );
}