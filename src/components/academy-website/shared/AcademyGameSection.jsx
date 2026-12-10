import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, ArrowRight } from 'lucide-react';
import SectionBadge from './SectionBadge';

/**
 * AcademyGameSection
 * TEMPLATE-01~06 공통 PLAYON LEARNING 섹션.
 * enabled games만 표시. show_student_login일 때 "로그인 후 학습하기" CTA.
 *
 * variant: 'cards' (3-col grid) | 'list' (1-col) | 'feature' (큰 카드)
 */
export default function AcademyGameSection({
  config, enabled_games, primaryBg, primaryText, secondaryBg,
  variant = 'cards',
}) {
  if (!config.show_games || !enabled_games || enabled_games.length === 0) return null;

  return (
    <section className="py-16 sm:py-20 bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <SectionBadge icon={Gamepad2} label="PLAYON LEARNING" primaryText={primaryText} secondaryBg={secondaryBg} />
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            게임으로 배우는 영어
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            PLAYON 영어 학습게임으로 즐겁게 학습하세요
          </p>
        </div>

        {variant === 'feature' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {enabled_games.map((g) => (
              <div
                key={g.game_code}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                    <Gamepad2 className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 text-sm mb-1">{g.game_name}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-2">{g.description}</p>
                    <span className="inline-block text-[10px] font-mono px-2 py-0.5 rounded" style={{ ...secondaryBg, ...primaryText }}>
                      {g.game_code}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${variant === 'list' ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-4`}>
            {enabled_games.map((g) => (
              <div
                key={g.game_code}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-3" style={primaryBg}>
                  <Gamepad2 className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900 text-sm mb-1">{g.game_name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2 mb-2">{g.description}</p>
                <span className="inline-block text-[10px] font-mono px-2 py-0.5 rounded" style={{ ...secondaryBg, ...primaryText }}>
                  {g.game_code}
                </span>
              </div>
            ))}
          </div>
        )}

        {config.show_student_login && (
          <div className="text-center mt-8">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={primaryText}>
              로그인 후 학습하기
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}