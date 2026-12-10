import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn, Phone, MessageCircle, Navigation } from 'lucide-react';

/**
 * AcademyHeroCta
 * HERO 섹션의 CTA 버튼 그룹.
 * show_student_login → 학습 시작하기
 * show_contact + (consultation_phone|phone) → 상담 문의
 * show_contact + kakao_url → 카카오 상담
 * show_contact + naver_map_url → 오시는 길
 *
 * variant: 'light' (white bg buttons on dark hero) | 'dark' (primary bg buttons on light hero)
 */
export default function AcademyHeroCta({ config, primaryBg, primaryText, variant = 'light' }) {
  const hasLogin = config.show_student_login;
  const contactPhone = config.consultation_phone || config.phone;
  const hasContact = config.show_contact && contactPhone;
  const hasKakao = config.show_contact && config.kakao_url;
  const hasMap = config.show_contact && config.naver_map_url;
  if (!hasLogin && !hasContact && !hasKakao && !hasMap) return null;

  const btnBase = 'inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all';

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {hasLogin && (
        variant === 'light' ? (
          <Link
            to="/login"
            className={`${btnBase} bg-white shadow-lg hover:shadow-xl text-white`}
            style={primaryText}
          >
            <LogIn className="w-4 h-4" />
            학습 시작하기
          </Link>
        ) : (
          <Link
            to="/login"
            className={`${btnBase} text-white shadow-lg hover:shadow-xl`}
            style={primaryBg}
          >
            <LogIn className="w-4 h-4" />
            학습 시작하기
          </Link>
        )
      )}
      {hasContact && (
        variant === 'light' ? (
          <a
            href={`tel:${contactPhone}`}
            className={`${btnBase} border-2 border-white/40 text-white hover:bg-white/10`}
          >
            <Phone className="w-4 h-4" />
            상담 문의
          </a>
        ) : (
          <a
            href={`tel:${contactPhone}`}
            className={`${btnBase} border-2 hover:opacity-80`}
            style={{ ...primaryText, borderColor: 'var(--academy-primary)' }}
          >
            <Phone className="w-4 h-4" />
            상담 문의
          </a>
        )
      )}
      {hasKakao && (
        variant === 'light' ? (
          <a
            href={config.kakao_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnBase} border-2 border-white/40 text-white hover:bg-white/10`}
          >
            <MessageCircle className="w-4 h-4" />
            카카오 상담
          </a>
        ) : (
          <a
            href={config.kakao_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnBase} border-2 hover:opacity-80`}
            style={{ ...primaryText, borderColor: 'var(--academy-primary)' }}
          >
            <MessageCircle className="w-4 h-4" />
            카카오 상담
          </a>
        )
      )}
      {hasMap && (
        variant === 'light' ? (
          <a
            href={config.naver_map_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnBase} border-2 border-white/40 text-white hover:bg-white/10`}
          >
            <Navigation className="w-4 h-4" />
            오시는 길
          </a>
        ) : (
          <a
            href={config.naver_map_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnBase} border-2 hover:opacity-80`}
            style={{ ...primaryText, borderColor: 'var(--academy-primary)' }}
          >
            <Navigation className="w-4 h-4" />
            오시는 길
          </a>
        )
      )}
    </div>
  );
}