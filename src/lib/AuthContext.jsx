import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { subscribe, getDemoRole, currentUser } from '@/api/localSession';

/**
 * AuthContext (Standalone)
 * Base44 리다이렉트/네트워크 없이 로컬 세션으로 동작한다.
 *   - 최초 마운트 시 로컬 데모 세션을 그대로 인증 상태로 인정한다.
 *   - 데모 역할 전환 시 세션을 다시 읽어 화면을 갱신한다.
 *   - 무한 로딩 없음 (isLoadingAuth / isLoadingPublicSettings 는 즉시 false)
 */

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // 로컬 세션이므로 첫 렌더부터 실제 인증 상태로 시작한다 (깜박임·불필요한 /login 리다이렉트 방지)
  const initialUser = currentUser();
  const [user, setUser] = useState(initialUser);
  const [isAuthenticated, setIsAuthenticated] = useState(!!initialUser);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(true);
  const [appPublicSettings] = useState({ id: 'younggo-academy-demo', public_settings: {} });
  const [sessionVersion, setSessionVersion] = useState(0);

  const checkUserAuth = useCallback(async () => {
    setIsLoadingAuth(true);
    try {
      const currentUser = await base44.auth.me();
      if (currentUser) {
        setUser(currentUser);
        setIsAuthenticated(true);
        setAuthError(null);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  const checkAppState = useCallback(async () => {
    await checkUserAuth();
  }, [checkUserAuth]);

  useEffect(() => {
    checkUserAuth();
  }, [checkUserAuth]);

  // 데모 역할 전환 감지 → 세션 재조회
  useEffect(() => {
    const unsubscribe = subscribe(() => {
      setSessionVersion((v) => v + 1);
      checkUserAuth();
    });
    return unsubscribe;
  }, [checkUserAuth]);

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    base44.auth.logout(shouldRedirect ? '/login' : undefined);
  };

  const navigateToLogin = () => {
    base44.auth.redirectToLogin();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authError,
        appPublicSettings,
        authChecked,
        sessionVersion,
        demoRole: getDemoRole(),
        logout,
        navigateToLogin,
        checkUserAuth,
        checkAppState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
