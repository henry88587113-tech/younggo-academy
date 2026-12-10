import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';

/**
 * AcademyLoginCta
 * 학생 로그인 CTA 버튼. show_student_login=true일 때만 표시.
 * variant: 'solid' (primary bg) | 'outline' (border)
 */
export default function AcademyLoginCta({ config, primaryBg, primaryText, variant = 'solid', label = '학생 로그인' }) {
  if (!config.show_student_login) return null;

  if (variant === 'outline') {
    return (
      <Link
        to="/login"
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border-2 shrink-0"
        style={{ ...primaryText, borderColor: 'var(--academy-primary)' }}
      >
        <LogIn className="w-4 h-4" />
        {label}
      </Link>
    );
  }

  return (
    <Link
      to="/login"
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white shrink-0"
      style={primaryBg}
    >
      <LogIn className="w-4 h-4" />
      {label}
    </Link>
  );
}