import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronUp, RotateCcw, LogOut, Check, FlaskConical, Cloud, KeyRound, UserCheck } from 'lucide-react';
import { listDemoRoles, getDemoRoleKey, setDemoRoleKey, logoutAndGo, subscribe } from '@/api/localSession';
import { base44 } from '@/api/base44Client';
import { endRealSession, getRealUser, onRealUserChange } from '@/api/sessionBridge';
import { PAYMENT_LAB_UNLOCK_KEY } from '@/lib/hqPin';
import HqPinAccess from '@/components/hq/HqPinAccess';
import { withBase } from '@/lib/appPath';

const UNLOCKED_KEY = 'playon.demo-role-switcher.unlocked.v1';

function goTo(home) {
  window.location.assign(withBase(home));
}

function readUnlocked() {
  try {
    if (sessionStorage.getItem(UNLOCKED_KEY) === '1') return true;
    return sessionStorage.getItem(PAYMENT_LAB_UNLOCK_KEY) === '1';
  } catch (e) {
    return false;
  }
}

/**
 * DemoRoleSwitcher
 * Base44 없이 동작하는 데모에서 본사 관리자 / 학원 원장 / 선생님 / 학생 화면을
 * 원클릭으로 전환하는 우하단 데모 배지.
 *
 * 2026-12-12 보안 보강
 *  · 역할 전환은 '본사 관리자 접속 번호'(8자리)를 한 번 확인해야 열린다.
 *    (공개 홈을 방문한 누구나 본사 관리자로 들어가던 문제를 막는다)
 *  · 데모 데이터 초기화(실서버 삭제)는 잠금 해제 후에도 한 번 더 확인을 받는다.
 */
export default function DemoRoleSwitcher() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(getDemoRoleKey());
  const [roles, setRoles] = useState(() => listDemoRoles());
  const [unlocked, setUnlocked] = useState(() => readUnlocked());
  const [realUser, setRealUser] = useState(() => getRealUser());
  const ref = useRef(null);
  const location = useLocation();

  // 가맹 승인으로 원장 계정이 추가되면 데모 역할 목록도 함께 늘어난다.
  useEffect(() => {
    if (open) {
      setRoles(listDemoRoles());
      setCurrent(getDemoRoleKey());
      setRealUser(getRealUser());
    }
  }, [open]);

  // 세션이 바뀌면(역할 전환·실제 로그인·로그아웃) 하이라이트를 즉시 다시 맞춘다.
  useEffect(() => subscribe((key) => {
    setCurrent(key || 'guest');
    setRoles(listDemoRoles());
  }), []);
  useEffect(() => onRealUserChange(() => setRealUser(getRealUser())), []);

  // 화면을 옮기면 패널은 닫는다 — 모달이 남아 화면을 가리는 문제 방지.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // ESC 로도 닫힌다.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // 실제 계정으로 로그인되어 있으면 데모 역할은 적용되지 않는다 — 그때는 역할 하이라이트를 비운다.
  const effectiveKey = realUser ? '' : current;
  const activeRole = roles.find((r) => r.key === effectiveKey) || null;
  const currentLabel = realUser
    ? `실제 로그인 · ${realUser.email || realUser.full_name || '계정'}`
    : activeRole
      ? activeRole.label
      : '로그아웃(게스트)';
  const liveMode = base44.__demo.isFirestore();

  const select = async (role) => {
    setOpen(false);
    // 실제 Firebase 계정으로 로그인되어 있으면 먼저 로그아웃하고 데모 역할로 돌아간다.
    await endRealSession();
    setRealUser(null);
    if (role.key === current && !realUser) {
      goTo(role.home);
      return;
    }
    setCurrent(role.key);
    setDemoRoleKey(role.key);
    goTo(role.home);
  };

  const restartDemo = async () => {
    const ok = window.confirm(
      '데모 데이터를 초기화하면 이 프로젝트의 실서버(Firestore) 자료가 모두 지워지고 기본 데이터로 다시 채워집니다.\n계속할까요?'
    );
    if (!ok) return;
    setOpen(false);
    await base44.__demo.resetDb();
    goTo('/');
  };

  return (
    /*
     * 좌하단 고정 — 우하단에는 🐛 버그 신고(40px)와 💬 AI 도우미(48px)가 위로 쌓여 있어
     * 같은 모서리에 두면 서로 가린다(예전 sm:right-3 이면 🐛 를 덮었다).
     * 모바일에서는 학원 사이트의 하단 설치 바(약 60px) 위로 올린다.
     */
    <div ref={ref} data-demo-dock className="fixed bottom-3 left-3 z-[9999] print:hidden max-sm:bottom-20">
      {open && (
        <div className="mb-2 w-72 rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500">
              <FlaskConical className="w-3.5 h-3.5" /> DEMO ROLE
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
              <Cloud className={`w-3 h-3 ${liveMode ? 'text-emerald-500' : 'text-slate-300'}`} />
              {liveMode ? 'Firestore 실서버 연결됨' : '로컬 저장 모드'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              현재: <span className="font-medium text-slate-700">{currentLabel}</span>
            </p>
          </div>

          {!unlocked ? (
            <div className="px-4 py-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <KeyRound className="w-3.5 h-3.5 text-indigo-600" /> 역할 전환은 본사 관리자 접속 번호가 필요합니다
              </p>
              <HqPinAccess
                compact
                switchSession={false}
                onSuccess={() => {
                  try {
                    sessionStorage.setItem(UNLOCKED_KEY, '1');
                  } catch (e) {
                    /* 저장소를 못 쓰면 이번 화면에서만 열린다 */
                  }
                  setUnlocked(true);
                  setRoles(listDemoRoles());
                  setCurrent(getDemoRoleKey());
                  setRealUser(getRealUser());
                }}
              />
            </div>
          ) : (
            <>
              <div className="py-1">
                {roles.map((role) => {
                  const active = !realUser && role.key === current;
                  return (
                    <button
                      key={role.key}
                      type="button"
                      onClick={() => select(role)}
                      aria-current={active ? 'true' : undefined}
                      data-testid={`demo-role-${role.key}`}
                      className={`w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-slate-50 ${
                        active ? 'bg-blue-50 ring-1 ring-inset ring-blue-500/40' : ''
                      }`}
                    >
                      <span className="mt-0.5 w-4 shrink-0">
                        {active && <Check className="w-4 h-4 text-blue-600" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13px] ${active ? 'font-bold text-blue-700' : 'font-medium text-slate-800'}`}>
                          {role.label}
                        </span>
                        <span className="block text-[11px] text-slate-400 truncate">{role.description}</span>
                      </span>
                      {active && (
                        <span className="mt-0.5 shrink-0 rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">현재</span>
                      )}
                    </button>
                  );
                })}
                {!realUser && current === 'guest' && (
                  <p className="flex items-center gap-1.5 px-3 py-1.5 text-[10.5px] font-semibold text-slate-400">
                    <UserCheck className="w-3 h-3" /> 지금은 로그아웃(게스트) 상태입니다 — 위에서 역할을 고르세요.
                  </p>
                )}
              </div>
              <div className="border-t border-slate-100 py-1">
                <button
                  type="button"
                  onClick={restartDemo}
                  className="w-full text-left px-3 py-2 text-[12px] text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 데모 데이터 초기화
                </button>
              </div>
            </>
          )}

          <div className="border-t border-slate-100 py-1">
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
