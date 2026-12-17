import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { withBase } from '@/lib/appPath';
import { isHqAdminEmail } from '@/lib/hqEmails';

/**
 * AcademyRouteGuard
 * Academy Portal 접근 권한을 한 곳에서 판정한다.
 * 각 Academy 페이지마다 권한 로직을 중복 작성하지 않는다.
 */
export default function AcademyRouteGuard({ children }) {
  const { isLoadingAuth, isAuthenticated, user } = useAuth();
  const { loading, error, academy, academy_role } = useCurrentAcademy();
  const location = useLocation();

  if (isLoadingAuth || loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (error || !academy) {
    const code = error?.code || 'ACADEMY-AUTH-002';
    const message = error?.message || '소속 학원 정보가 없습니다.';
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-1">
            Academy Portal 접근 불가
          </h2>
          <p className="text-xs font-mono text-slate-400 mb-2">{code}</p>
          <p className="text-sm text-slate-500 mb-6">{message}</p>
          <div className="flex gap-2 justify-center">
            {isHqAdminEmail(user?.email) && (
              <Button asChild variant="default" data-testid="academy-guard-back-to-hq">
                <Link to="/hq/korean">본사 화면으로</Link>
              </Button>
            )}
            <Button variant="outline" onClick={() => (window.location.href = withBase('/'))}>
              공식 사이트로
            </Button>
            <Button variant="ghost" onClick={() => base44.auth.logout(window.location.href)}>
              로그아웃
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (academy_role === 'TEACHER') {
    // 2026-12-16: 선생님도 '문제 업로드'로 학원 문제를 올려 게임·방탈출에 낼 수 있다.
    const TEACHER_ALLOWED_ROUTES = ['/academy/assignments', '/academy/attendance', '/academy/question-upload'];
    if (!TEACHER_ALLOWED_ROUTES.includes(location.pathname)) {
      return <Navigate to="/academy/assignments" replace />;
    }
  }

  // 구독 관리는 ACADEMY_OWNER 전용. ADMIN/TEACHER의 direct URL 접근 차단.
  if (location.pathname === '/academy/billing' && academy_role !== 'ACADEMY_OWNER') {
    return <Navigate to="/academy/dashboard" replace />;
  }

  return children;
}