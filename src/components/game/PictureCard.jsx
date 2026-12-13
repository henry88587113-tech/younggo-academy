import React from 'react';
import { cn } from '@/lib/utils';

/**
 * PictureCard — GAME-007(그림 보고 단어 고르기) 그림 카드.
 *
 * · 이모지 그림을 카드 안에 크게 그린다. (외부 이미지 없음 → 깨진 이미지 0)
 * · 카드 뒤에 옅은 무지개 빛을 깔아 작은 글씨처럼 보이지 않게 한다.
 * · 화면 크기에 따라 글자 크기를 키운다(폰에서도 한눈에 보이게).
 */
export default function PictureCard({
  emoji,
  size = 'md',
  className,
  ariaLabel = '그림 카드',
}) {
  const tone =
    size === 'sm'
      ? 'text-[44px] h-16 w-16 rounded-xl'
      : size === 'lg'
        ? 'text-[92px] h-40 w-40 sm:text-[108px] sm:h-44 sm:w-44 rounded-[28px]'
        : 'text-[68px] h-28 w-28 sm:text-[80px] sm:h-32 sm:w-32 rounded-[22px]';

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      data-testid="picture-card"
      className={cn(
        'relative flex items-center justify-center overflow-hidden border-2 border-white/70 shadow-[0_18px_40px_-18px_rgba(30,64,175,0.55)]',
        tone,
        className
      )}
      style={{
        background:
          'radial-gradient(120% 120% at 20% 15%, #ffffff 0%, #eef2ff 45%, #e0e7ff 100%)',
      }}
    >
      <span
        className="pointer-events-none absolute -right-4 -top-5 h-16 w-16 rounded-full opacity-60"
        style={{ background: 'radial-gradient(circle, #fde68a 0%, rgba(253,230,138,0) 70%)' }}
      />
      <span
        className="pointer-events-none absolute -bottom-6 -left-5 h-16 w-16 rounded-full opacity-50"
        style={{ background: 'radial-gradient(circle, #a5b4fc 0%, rgba(165,180,252,0) 70%)' }}
      />
      <span
        className="relative select-none leading-none"
        style={{
          fontFamily:
            '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif',
          filter: 'drop-shadow(0 6px 10px rgba(30,41,59,0.18))',
        }}
      >
        {emoji || '🖼️'}
      </span>
    </div>
  );
}
