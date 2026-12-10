import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { auth_checkHQAccess } from '@/lib/hqAccess';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';

/**
 * HQRouteGuard
 * 본사 페이지 접근 시 HQ 권한을 확인한다.
 * 메뉴 숨김만이 아니라 페이지 진입 자체에서 역할을 검사한다.
 */
export default function HQRouteGuard({ children }) {
  const { isLoadingAuth } = useAuth();
  const [state, setState] = useState({ checking: true, allowed: false, reason: '' });

  useEffect(() => {
    if (isLoadingAuth) return;
    let active = true;
    auth_checkHQAccess().then((res) => {
      if (!active) return;
      setState({ checking: false, allowed: res.success, reason: res.error_message || '' });
    });
    return () => {
      active = false;
    };
  }, [isLoadingAuth]);

  if (isLoadingAuth || state.checking) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!state.allowed) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-1">접근 권한이 없습니다</h2>
          <p className="text-sm text-slate-500 mb-6">
            {state.reason || '이 페이지는 HQ 관리자만 접근할 수 있습니다.'}
          </p>
          <Button variant="outline" onClick={() => base44.auth.logout(window.location.href)}>
            로그아웃
          </Button>
        </div>
      </div>
    );
  }

  return children;
}