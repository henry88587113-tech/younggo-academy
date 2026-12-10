import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, RotateCcw, LogOut, Check, FlaskConical, Cloud } from 'lucide-react';
import { listDemoRoles, getDemoRoleKey, setDemoRoleKey, logoutAndGo } from '@/api/localSession';
import { base44 } from '@/api/base44Client';
import { endRealSession } from '@/api/sessionBridge';
import { withBase } from '@/lib/appPath';

function goTo(home) {
  window.location.assign(withBase(home));
}

/**
 * DemoRoleSwitcher
 * Base44 없이 동작하는 데모에서 본사 관리자 / 학원 원장 / 선생님 / 학생 화면을
 * 원클릭으로 전환하는 우하단 데모 배지. (앱 화면 디자인과 분리된 별도 컨트롤)
 */
export default function DemoRoleSwitcher() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(getDemoRoleKey());
  const [roles, setRoles] = useState(() => listDemoRoles());
  const ref = useRef(null);

  // 가맹 승인으로 원장 계정이 추가되면 데모 역할 목록도 함께 늘어난다.
  useEffect(() => {
    if (open) {
      setRoles(listDemoRoles());
      setCurrent(getDemoRoleKey());
    }
  }, [open]);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const activeRole = roles.find((r) => r.key === current);
  const liveMode = base44.__demo.isFirestore();

  const select = async (role) => {
    setOpen(false);
    // 실제 Firebase 계정으로 로그인되어 있으면 먼저 로그아웃하고 데모 역할로 돌아간다.
    await endRealSession();
    if (role.key === current) {
      goTo(role.home);
      return;
    }
    setCurrent(role.key);
    setDemoRoleKey(role.key);
    goTo(role.home);
  };

  return (
    <div ref={ref} className="fixed bottom-3 left-3 sm:left-auto sm:right-3 z-[9999] print:hidden">
      {open && (
        <div className="mb-2 w-64 rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500">
              <FlaskConical className="w-3.5 h-3.5" /> DEMO ROLE
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
              <Cloud className={`w-3 h-3 ${liveMode ? 'text-emerald-500' : 'text-slate-300'}`} />
              {liveMode ? 'Firestore 실서버 연결됨' : '로컬 저장 모드'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              현재: <span className="font-medium text-slate-700">{activeRole ? activeRole.label : '로그아웃'}</span>
            </p>
          </div>
          <div className="py-1">
            {roles.map((role) => {
              const active = role.key === current;
              return (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => select(role)}
                  className={`w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-slate-50 ${
                    active ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <span className="mt-0.5 w-4 shrink-0">
                    {active && <Check className="w-4 h-4 text-blue-600" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-slate-800">{role.label}</span>
                    <span className="block text-[11px] text-slate-400 truncate">{role.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="border-t border-slate-100 py-1">
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await base44.__demo.resetDb();
                goTo('/');
              }}
              className="w-full text-left px-3 py-2 text-[12px] text-slate-600 hover:bg-slate-50 flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 데모 데이터 초기화
            </button>
            <button
              type="button"
              onClick={() => logoutAndGo('/login')}
              className="w-full text-left px-3 py-2 text-[12px] text-slate-600 hover:bg-slate-50 flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" /> 로그아웃
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full bg-slate-900/85 px-2.5 py-1.5 text-[10px] font-medium text-white shadow-md backdrop-blur hover:bg-slate-900"
        aria-expanded={open}
        title={activeRole ? `데모 역할: ${activeRole.label}` : '데모 역할'}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${liveMode ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        <span className="tracking-wide">{liveMode ? 'LIVE DEMO' : 'DEMO'}</span>
        <ChevronUp className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
    </div>
  );
}
