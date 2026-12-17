import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { academy_checkPortalAccess } from '@/lib/academyAccess';
import { ensureAcademyOwnerIndex } from '@/lib/academyOwnerIndex.js';
import { getTeacherOperationsContext } from '@/lib/teacherOperations';

const CurrentAcademyContext = createContext(null);

const EMPTY = {
  loading: true,
  error: null,
  academy: null,
  academy_id: null,
  academy_name: null,
  academy_code: null,
  logo_url: null,
  primary_color: null,
  secondary_color: null,
  membership: null,
  academy_role: null,
};

const TEACHER_FALLBACK_CODE = 'ACADEMY-AUTH-003';

/**
 * Resolve Academy Portal context — OWNER/ADMIN first (academy_getCurrentContext),
 * TEACHER fallback only on role-insufficient (ACADEMY-AUTH-003).
 * Generic errors do NOT trigger the teacher fallback.
 */
async function resolveAcademyOrTeacherContext() {
  const admin = await academy_checkPortalAccess();
  if (admin.allowed) {
    return { allowed: true, data: admin.data };
  }
  if (admin.error_code === TEACHER_FALLBACK_CODE) {
    try {
      const t = await getTeacherOperationsContext();
      if (t && t.ok) {
        return {
          allowed: true,
          data: {
            academy: {
              id: t.academy.id,
              academy_name: t.academy.academy_name,
              academy_code: null,
              logo_url: null,
              primary_color: null,
              secondary_color: null,
            },
            academy_id: t.academy.id,
            academy_name: t.academy.academy_name,
            academy_code: null,
            logo_url: null,
            primary_color: null,
            secondary_color: null,
            membership: null,
            academy_role: 'TEACHER',
            teacher: t.teacher,
            allowed_class_ids: t.allowed_class_ids,
          },
        };
      }
    } catch (e) {
      // teacher fallback failed — fall through to admin error
    }
  }
  return {
    allowed: false,
    error_code: admin.error_code,
    error_message: admin.error_message,
  };
}

/**
 * CurrentAcademyContext
 * 현재 로그인한 학원 사용자의 실제 소속 Academy 를 관리한다.
 * academy_id 는 AcademyMember -> academy_id 순서로 서버에서 결정된다.
 * URL / localStorage / 사용자 입력값을 신뢰하지 않는다.
 */
export function CurrentAcademyProvider({ children }) {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();
  const [state, setState] = useState(EMPTY);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const res = await resolveAcademyOrTeacherContext();
    if (res.allowed) {
      const d = res.data;
      setState({
        loading: false,
        error: null,
        academy: d.academy,
        academy_id: d.academy_id,
        academy_name: d.academy_name,
        academy_code: d.academy_code,
        logo_url: d.logo_url,
        primary_color: d.primary_color,
        secondary_color: d.secondary_color,
        membership: d.membership,
        academy_role: d.academy_role,
      });
      // 원장·관리자 신원 인덱스 — 2027 신청서(KoreanApplication) 읽기 권한을 규칙에서 확인하는 데 쓴다.
      //  본사 세션이면 여기서 바로 1건 만들고, 원장 세션이면 이미 있는 인덱스를 읽기만 한다(규칙이 쓰기를 본사로 제한).
      if (d.academy_role === 'ACADEMY_OWNER' || d.academy_role === 'ACADEMY_ADMIN') {
        ensureAcademyOwnerIndex({
          academyId: d.academy_id,
          academyCode: d.academy_code,
          role: d.academy_role,
          email: user?.email || '',
          authUid: user?.auth_uid || '',
        });
      }
    } else {
      setState({
        ...EMPTY,
        loading: false,
        error: { code: res.error_code, message: res.error_message },
      });
    }
  }, []);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!isAuthenticated) {
      setState({
        ...EMPTY,
        loading: false,
        error: { code: 'ACADEMY-AUTH-001', message: '인증되지 않은 사용자입니다.' },
      });
      return;
    }
    let active = true;
    resolveAcademyOrTeacherContext().then((res) => {
      if (!active) return;
      if (res.allowed) {
        const d = res.data;
        setState({
          loading: false,
          error: null,
          academy: d.academy,
          academy_id: d.academy_id,
          academy_name: d.academy_name,
          academy_code: d.academy_code,
          logo_url: d.logo_url,
          primary_color: d.primary_color,
          secondary_color: d.secondary_color,
          membership: d.membership,
          academy_role: d.academy_role,
        });
      } else {
        setState({
          ...EMPTY,
          loading: false,
          error: { code: res.error_code, message: res.error_message },
        });
      }
    });
    return () => {
      active = false;
    };
  }, [isLoadingAuth, isAuthenticated]);

  return (
    <CurrentAcademyContext.Provider value={{ ...state, refresh: load }}>
      {children}
    </CurrentAcademyContext.Provider>
  );
}

export function useCurrentAcademy() {
  const ctx = useContext(CurrentAcademyContext);
  if (!ctx) {
    throw new Error('useCurrentAcademy must be used within CurrentAcademyProvider');
  }
  return ctx;
}