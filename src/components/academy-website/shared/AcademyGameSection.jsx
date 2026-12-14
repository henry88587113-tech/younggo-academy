import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, ArrowRight, Play, Sparkles, Headphones, Keyboard, ListOrdered, Image as ImageIcon, Hand, Layers, Timer, Search, BookOpen, Repeat, TrendingUp, FileText, Mic, Zap } from 'lucide-react';
import SectionBadge from './SectionBadge';
import { launchTrial } from '@/lib/trialLauncher';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';

const LEVEL_TONE = {
  초등: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  중등: 'bg-sky-50 text-sky-700 border-sky-200',
  고등: 'bg-violet-50 text-violet-700 border-violet-200',
  수능: 'bg-rose-50 text-rose-700 border-rose-200',
  '초등 교재용': 'bg-teal-50 text-teal-700 border-teal-200',
  '수능시험 교재용': 'bg-amber-50 text-amber-700 border-amber-200',
};

const GAME_ICON = {
  'GAME-001': Keyboard,
  'GAME-002': Keyboard,
  'GAME-003': Hand,
  'GAME-004': ListOrdered,
  'GAME-005': Keyboard,
  'GAME-006': Hand,
  'GAME-007': ImageIcon,
  'GAME-008': Layers,
  'GAME-009': Headphones,
  'GAME-010': Timer,
  'GAME-011': Search,
  'GAME-012': BookOpen,
  'GAME-013': Repeat,
  'GAME-014': ListOrdered,
  'GAME-015': TrendingUp,
  'GAME-016': FileText,
  'GAME-017': Mic,
  'GAME-018': Zap,
};

const GAME_SKILL = {
  'GAME-001': '철자 · 어휘',
  'GAME-002': '스펠링',
  'GAME-003': '문법',
  'GAME-004': '어순',
  'GAME-005': '영작',
  'GAME-006': '어휘 · 독해',
  'GAME-007': '그림 어휘',
  'GAME-008': '단어 짝 · 순발력',
  'GAME-009': '듣기',
  'GAME-010': '어휘 · 스피드',
  'GAME-011': '동의어',
  'GAME-012': '문맥 어휘',
  'GAME-013': '문장 패턴',
  'GAME-014': '문장 패턴 · 어순',
  'GAME-015': '문장 확장',
  'GAME-016': '모의고사',
  'GAME-017': '발음 · 말하기',
  'GAME-018': '어휘 · 콤보',
};

/**
 * AcademyGameSection
 * TEMPLATE-01~06 공통 PLAYON LEARNING 섹션.
 *  - 18종 게임 카드 + 레벨 뱃지(초등/중등/고등/수능/초등 교재용/수능시험 교재용)
 *  - 레벨 필터 + 카드의 "바로 체험" → 레벨 체험 모달 실행 (가입 없이)
 *
 * variant: 'cards' | 'list' | 'feature' | 'play'
 */
export default function AcademyGameSection({
  config, enabled_games, primaryBg, primaryText, secondaryBg,
  variant = 'cards',
}) {
  const [level, setLevel] = useState('전체');
  if (!config.show_games || !enabled_games || enabled_games.length === 0) return null;

  const tryGame = (gameCode) => {
    launchTrial({ level: level === '전체' ? '중등' : level, gameCode });
  };

  const isPlay = variant === 'play';

  return (
    <section
      id="games"
      className={`py-16 sm:py-20 ${isPlay ? '' : 'bg-slate-50'}`}
      style={isPlay ? { background: 'linear-gradient(180deg, var(--academy-secondary) 0%, white 100%)' } : undefined}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          {isPlay ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold mb-4 text-white" style={primaryBg}>
              <Gamepad2 className="w-4 h-4" />
              PLAYON LEARNING · 18종 게임
            </div>
          ) : (
            <SectionBadge icon={Gamepad2} label="PLAYON LEARNING" primaryText={primaryText} secondaryBg={secondaryBg} />
          )}
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            게임으로 배우는 영어
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            초등 파닉스부터 수능 빈칸추론까지, 18종 게임을 레벨별로 바로 체험해 보세요.
          </p>
        </div>

        {/* 레벨 필터 */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-7">
          {['전체', ...LEVEL_TAGS].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setLevel(tag)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                level === tag
                  ? 'text-white border-transparent'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
              style={level === tag ? { backgroundColor: 'var(--academy-primary)' } : undefined}
            >
              {tag}
            </button>
          ))}
        </div>

        <div className={`grid grid-cols-1 ${variant === 'list' ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-4`}>
          {enabled_games.map((g, idx) => {
            const Icon = GAME_ICON[g.game_code] || Gamepad2;
            return (
              <div
                key={g.game_code}
                className={`bg-white rounded-2xl border overflow-hidden shadow-sm hover:shadow-lg transition-all ${
                  isPlay ? 'border-2 border-slate-200 hover:-translate-y-1' : 'border-slate-200'
                }`}
              >
                {isPlay && <div className="h-1.5" style={primaryBg} />}
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={primaryBg}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-semibold text-slate-400">{GAME_SKILL[g.game_code] || g.category}</span>
                      <span className="block text-[10px] font-mono text-slate-300">{String(idx + 1).padStart(2, '0')}</span>
                    </div>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm mb-1">{g.game_name}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2 mb-3">{g.description}</p>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {LEVEL_TAGS.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${LEVEL_TONE[tag]} ${
                          level !== '전체' && level !== tag ? 'opacity-30' : ''
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => tryGame(g.game_code)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90"
                      style={primaryBg}
                    >
                      <Play className="w-3.5 h-3.5" />
                      {level === '전체' ? '바로 체험' : `${level} 체험`}
                    </button>
                    {config.show_student_login && (
                      <Link to="/login" className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
                        학습 로그인
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-3 py-1">
            <Sparkles className="w-3 h-3" style={primaryText} /> 가입 없이 3문제 무료 체험
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-3 py-1">
            초등 · 중등 · 고등 · 수능 4단계
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-3 py-1">
            듣기 문제는 브라우저 음성으로 바로 재생
          </span>
        </div>

        {config.show_student_login && (
          <div className="text-center mt-8">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={primaryText}>
              로그인 후 우리 학원 문제로 학습하기
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
