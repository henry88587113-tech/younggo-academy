import React from 'react';

/**
 * AcademyHeroImage
 * hero_image_url이 있을 때만 표시. 없으면 null 반환 (빈 영역 금지).
 * 기존 hero 구조를 깨지 않고 CTA 아래에 이미지를 추가하는 방식.
 *
 * variant:
 *  - 'classic'  : 중앙 둥근 이미지
 *  - 'kids'     : 둥근 원형 이미지
 *  - 'modern'   : wide visual
 *  - 'premium'  : 절제된 이미지
 *  - 'academic' : 작은 정보형 이미지
 *  - 'play'     : 강조 visual
 */
export default function AcademyHeroImage({ imageUrl, variant = 'classic' }) {
  if (!imageUrl) return null;

  const wrapCls = {
    classic: 'mt-10 mx-auto max-w-md rounded-2xl overflow-hidden shadow-xl',
    kids: 'mx-auto mt-8 w-48 h-48 sm:w-56 sm:h-56 rounded-full overflow-hidden border-4 border-white shadow-xl',
    modern: 'mt-12 rounded-xl overflow-hidden shadow-lg max-w-2xl mx-auto',
    premium: 'mt-10 mx-auto max-w-sm rounded-sm overflow-hidden shadow-md',
    academic: 'mt-8 max-w-md rounded-lg overflow-hidden border border-slate-200',
    play: 'mt-10 mx-auto max-w-lg rounded-2xl overflow-hidden border-4 shadow-2xl',
  };

  return (
    <div className={wrapCls[variant] || wrapCls.classic}>
      <img src={imageUrl} alt="학원 대표 이미지" className="w-full h-full object-cover" />
    </div>
  );
}