import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

/**
 * academySiteStatus.js — HQ 화면에서 쓰는 "학원 공개 홈페이지" 경로·공개 상태 도우미.
 *
 * 공개 홈페이지는 HashRouter 기준 `#/a/{academy_code}` 로 열린다.
 * 공개 여부는 AcademySiteConfig.published 로 결정된다.
 *   - config 없음  → 'unset'   (아직 홈페이지 설정이 없음)
 *   - published=false → 'private' (설정은 있지만 비공개)
 *   - published=true  → 'public'
 */

export function academySitePath(academyCode) {
  return `/a/${academyCode}`;
}

export function publishedState(config) {
  if (!config) return 'unset';
  return config.published ? 'public' : 'private';
}

export const SITE_STATE_LABELS = {
  public: '공개',
  private: '비공개',
  unset: '미설정',
};

/**
 * 학원별 AcademySiteConfig 를 한 번에 읽어 academy_id → config 맵으로 돌려준다.
 * (HQ 목록/대시보드에서 학원마다 요청하지 않도록 batch 로 1회만 조회)
 */
export function useAcademySiteConfigMap() {
  const [map, setMap] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    base44.entities.AcademySiteConfig.list('-created_date', 1000)
      .then((rows) => {
        if (cancelled) return;
        const next = {};
        (rows || []).forEach((c) => {
          if (c?.academy_id) next[c.academy_id] = c;
        });
        setMap(next);
      })
      .catch(() => {
        if (!cancelled) setMap({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { map, loading };
}
