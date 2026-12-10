import React from 'react';

/**
 * SectionBadge
 * 섹션 상단의 pill-shaped label. 모든 템플릿 공통.
 */
export default function SectionBadge({ icon: Icon, label, primaryText, secondaryBg }) {
  return (
    <div
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-4"
      style={{ ...secondaryBg, ...primaryText }}
    >
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {label}
    </div>
  );
}