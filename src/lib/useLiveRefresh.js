import { useEffect, useRef } from 'react';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';

/**
 * useLiveRefresh — 다른 기기(학부모 폰·본사 PC)에서 들어온 변경을 몇 초 안에 당겨온다.
 *
 * Firestore 모드에서만 동작하고(로컬 데모 모드에서는 아무 일도 하지 않는다),
 * 탭이 화면에 보일 때만 조회하므로 읽기 사용량을 아끼다.
 *
 * 사용: useLiveRefresh(reload, { collections: ['FranchiseInquiry'], intervalMs: 8000 })
 */
export function useLiveRefresh(reload, { collections = [], intervalMs = 10000, enabled = true } = {}) {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const busyRef = useRef(false);
  const key = collections.join(',');

  useEffect(() => {
    if (!enabled || !intervalMs || !isFirestore()) return undefined;
    let stopped = false;

    const tick = async () => {
      if (stopped || busyRef.current) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      busyRef.current = true;
      try {
        await refreshCollections(collections);
        await reloadRef.current?.({ silent: true });
      } catch (e) {
        /* 일시적인 조회 실패는 다음 주기에 다시 시도한다 */
      } finally {
        busyRef.current = false;
      }
    };

    const id = setInterval(tick, intervalMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [enabled, intervalMs, key]);
}

export default useLiveRefresh;
