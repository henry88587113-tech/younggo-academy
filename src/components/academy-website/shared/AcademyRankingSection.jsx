import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy, ArrowRight } from 'lucide-react';
import SectionBadge from './SectionBadge';

/**
 * AcademyRankingSection
 * TEMPLATE-01~06 공통 RANKING 섹션.
 * show_ranking=true일 때만 표시.
 * 학생 개인정보/실명 노출 없이 안내만 제공.
 */
export default function AcademyRankingSection({ config, primaryText, secondaryBg, variant = 'light' }) {
  if (!config.show_ranking) return null;

  const bgCls = variant === 'tinted' ? '' : variant === 'dark' ? 'bg-slate-900 text-white' : 'bg-white';

  return (
    <section className={`py-16 sm:py-20 ${bgCls}`} style={variant === 'tinted' ? { backgroundColor: 'var(--academy-secondary)' } : undefined}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <SectionBadge icon={Trophy} label="RANKING" primaryText={primaryText} secondaryBg={secondaryBg} />
        <h2 className={`text-2xl sm:text-3xl font-bold mb-4 ${variant === 'dark' ? 'text-white' : 'text-slate-900'}`}>
          학습 랭킹
        </h2>
        <p className={`text-sm mb-6 ${variant === 'dark' ? 'text-slate-300' : 'text-slate-500'}`}>
          학생들의 학습 성과를 게임 점수 기준으로 랭킹으로 확인하세요
        </p>
        {config.show_student_login && (
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={primaryText}>
            로그인 후 랭킹 확인
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </section>
  );
}