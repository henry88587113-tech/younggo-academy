import React from 'react';

/**
 * PreviewBanner
 * 미리보기 모드일 때 상단에 표시되는 배너. 모든 템플릿 공통.
 */
export default function PreviewBanner({ is_preview }) {
  if (!is_preview) return null;
  return (
    <div className="bg-amber-500 text-white text-center text-xs py-1.5 font-medium">
      미리보기 모드 — 아직 공개되지 않은 사이트입니다
    </div>
  );
}