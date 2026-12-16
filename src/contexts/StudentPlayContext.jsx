import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { student_getPlayContext } from '@/lib/studentAccess';

const StudentPlayContext = createContext(null);

const EMPTY = {
  loading: true,
  error: null,
  student_id: null,
  student_name: null,
  student_number: null,
  nickname: null,
  academy_id: null,
  academy_name: null,
  academy_code: null,
  logo_url: null,
  primary_color: null,
  secondary_color: null,
  class_id: null,
  class_name: null,
  class_code: null,
  membership_role: null,
  level: null,
};

/**
 * StudentPlayContext
 * 현재 로그인한 학생의 플레이 컨텍스트를 관리한다.
 * student_id, academy_id 모두 서버에서 결정된다.
 * URL / localStorage / 사용자 입력값을 신뢰하지 않는다.
 * CurrentAcademyContext와 독립적으로 동작한다.
 */
export function StudentPlayProvider({ children }) {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const [state, setState] = useState(EMPTY);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const res = await student_getPlayContext();
    if (res.allowed) {
      const d = res.data;
      setState({
        loading: false,
        error: null,
        student_id: d.student_id,
        student_name: d.student_name,
        student_number: d.student_number,
        nickname: d.nickname,
        academy_id: d.academy_id,
        academy_name: d.academy_name,
        academy_code: d.academy_code,
        logo_url: d.logo_url,
        primary_color: d.primary_color,
        secondary_color: d.secondary_color,
        class_id: d.class_id,
        class_name: d.class_name,
        class_code: d.class_code,
        membership_role: d.membership_role,
        level: d.level,
      });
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
        error: { code: 'STUDENT-PLAY-001', message: '인증되지 않은 사용자입니다.' },
      });
      return;
    }
    let active = true;
    student_getPlayContext().then((res) => {
      if (!active) return;
      if (res.allowed) {
        const d = res.data;
        setState({
          loading: false,
          error: null,
          student_id: d.student_id,
          student_name: d.student_name,
          student_number: d.student_number,
          nickname: d.nickname,
          academy_id: d.academy_id,
          academy_name: d.academy_name,
          academy_code: d.academy_code,
          logo_url: d.logo_url,
          primary_color: d.primary_color,
          secondary_color: d.secondary_color,
          class_id: d.class_id,
          class_name: d.class_name,
          class_code: d.class_code,
          membership_role: d.membership_role,
          level: d.level,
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
    <StudentPlayContext.Provider value={{ ...state, refresh: load }}>
      {children}
    </StudentPlayContext.Provider>
  );
}

export function useStudentPlay() {
  const ctx = useContext(StudentPlayContext);
  if (!ctx) {
    throw new Error('useStudentPlay must be used within StudentPlayProvider');
  }
  return ctx;
}

/**
 * 학생 화면 밖(공개 체험 팝업·원장 미리보기)에서도 안전하게 쓰는 버전.
 * Provider 가 없으면 null 을 돌려준다 — "학생 정보 없음"으로 보고 넘어가면 된다.
 */
export function useStudentPlayOptional() {
  return useContext(StudentPlayContext);
}