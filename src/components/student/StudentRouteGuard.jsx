import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { withBase } from '@/lib/appPath';

/**
 * StudentRouteGuard
 * Student Portal 접근 권한을 한 곳에서 판정한다.
 * 허용: STUDENT
 * 차단: ACADEMY_OWNER, ACADEMY_ADMIN, TEACHER, HQ
 */
export default function StudentRouteGuard({ children }) {
  const { isLoadingAuth, isAuthenticated } = useAuth();
  const { loading, error, student_id } = useStudentPlay();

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

  if (error || !student_id) {
    const code = error?.code || 'STUDENT-PLAY-002';
    const message = error?.message || '학생 정보를 확인할 수 없습니다.';
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-1">
            Student Portal 접근 불가
          </h2>
          <p className="text-xs font-mono text-slate-400 mb-2">{code}</p>
          <p className="text-sm text-slate-500 mb-6">{message}</p>
          <div className="flex gap-2 justify-center">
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

  return children;
}