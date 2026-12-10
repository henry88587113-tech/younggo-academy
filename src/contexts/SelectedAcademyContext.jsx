import React, { createContext, useContext, useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

const SelectedAcademyContext = createContext(null);

const STORAGE_KEY = 'younggo_hq_selected_academy';

/**
 * SelectedAcademyContext
 * HQ UI convenience state — 본사 관리자가 HQ 화면에서 특정 학원을 선택해 둔 상태를 유지한다.
 *
 * 중요: 이 Context는 Academy Portal 접근 권한이나 테넌시 컨텍스트가 아니다.
 * Academy Portal 접근은 CurrentAcademyContext + AcademyRouteGuard + resolveAcademyContext
 * (AcademyMember 기반)에서 독립적으로 판정한다.
 * 이 값은 HQ 필터, 학원 상세 context, navigation convenience 용도로만 사용한다.
 *
 * Authorization: 절대 사용하지 않는다. 실제 HQ 권한은 resolveHQ()에서 서버 검증한다.
 *
 * Fallback: localStorage에 더 이상 존재하지 않는 academy id가 남아 있을 수 있다.
 * 마운트 시 1회 Academy list를 조회하여 selectedAcademy.id가 유효한지 검증하고,
 * 유효하지 않으면 자동으로 clear한다 (무한 redirect / white screen 금지).
 */
export function SelectedAcademyProvider({ children }) {
  const [selectedAcademy, setSelectedAcademy] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (selectedAcademy) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedAcademy));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [selectedAcademy]);

  // --- Invalid academy fallback (1회만 실행) ---
  // localStorage에 남아 있는 academy id가 더 이상 존재하지 않으면 자동 clear.
  // 에러 시에도 white screen 금지 — 조용히 무시.
  useEffect(() => {
    if (!selectedAcademy?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.Academy.list('-created_date', 500);
        if (cancelled) return;
        const exists = (list || []).some((a) => a.id === selectedAcademy.id);
        if (!exists) {
          setSelectedAcademy(null);
        }
      } catch {
        /* 검증 실패 시 조용히 무시 — 기존 선택 유지 */
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectAcademy = (academy) => setSelectedAcademy(academy);
  const clearAcademy = () => setSelectedAcademy(null);

  return (
    <SelectedAcademyContext.Provider
      value={{ selectedAcademy, selectAcademy, clearAcademy }}
    >
      {children}
    </SelectedAcademyContext.Provider>
  );
}

export function useSelectedAcademy() {
  const ctx = useContext(SelectedAcademyContext);
  if (!ctx) {
    throw new Error('useSelectedAcademy must be used within SelectedAcademyProvider');
  }
  return ctx;
}