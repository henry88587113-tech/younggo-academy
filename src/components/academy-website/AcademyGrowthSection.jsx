import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Gamepad2, ArrowRight, Sparkles, Trophy } from 'lucide-react';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';
import { GAME_CODES } from '@/lib/gameMeta';
import { onLaunchTrial } from '@/lib/trialLauncher';
import DemoTrialDialog from '@/components/public/DemoTrialDialog';
import { DEMO_QUESTIONS_PER_ROUND } from '@/lib/demoTrial';

/**
 * AcademyGrowthSection
 * 학원 공개 사이트의 신규 학부모/원생 유입 구간.
 *  - 🎮 18종 게임 무료 체험: 초등/중등/고등/수능 + 교재 코스 × 18종 게임 실제 문제 5개
 *    → 결과 카드 → 상담 신청 (문제·채점은 로컬 체험 모드: Firestore 0회, 비용 0원)
 *  - 📱 학원 전용 앱 설치 안내
 *  - 🏆 배틀링고 전국 대항전
 * 6개 공개 템플릿 공통으로 footer 직전에 삽입된다.
 */
export default function AcademyGrowthSection({ academy }) {
  const [open, setOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [launch, setLaunch] = useState({ level: '중등', gameCode: 'GAME-006' });
  const academyName = academy?.academy_name || '학원';
  const aiTutorEnabled = useAiTutorSetting(academy?.id);
  const brandPrimary = academy?.primary_color || '#2563EB';
  const brandSecondary = academy?.secondary_color || '#EFF6FF';
  const primaryBg = { backgroundColor: brandPrimary };
  const primaryText = { color: brandPrimary };
  const secondaryBg = { backgroundColor: brandSecondary };

  useEffect(() => onLaunchTrial((payload = {}) => {
    setLaunch((prev) => ({
      level: LEVEL_TAGS.includes(payload.level) ? payload.level : prev.level,
      gameCode: GAME_CODES.includes(payload.gameCode) ? payload.gameCode : prev.gameCode,
    }));
    setOpen(true);
  }), []);

  return (
    <section id="level-trial" className="py-16 sm:py-20 bg-white border-t border-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-9">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{ ...secondaryBg, ...primaryText }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            처음 오셨나요?
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
            우리 아이 수준, 2분이면 확인됩니다
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            초등 · 중등 · 고등 · 수능, 초등 교재용 · 수능시험 교재용 중에서 고르면 실제 게임 문제 {DEMO_QUESTIONS_PER_ROUND}개로 레벨과 학습 성향을 바로 진단해 드려요. 가입 없이 바로 시작합니다.
          </p>
        </div>

        {/* 🎙️ AI 아바타 영어 튜터 — 가입 없이 1분 대화 체험 (프리미엄 기능, 원장님 ON/OFF 반영) */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => { if (aiTutorEnabled) setTutorOpen(true); }}
            disabled={!aiTutorEnabled}
            className={`w-full overflow-hidden rounded-2xl p-5 text-left shadow-sm transition ${
              aiTutorEnabled ? 'text-white hover:-translate-y-0.5 hover:shadow-md' : 'cursor-not-allowed bg-slate-100 text-slate-500'
            }`}
            style={aiTutorEnabled ? { background: `linear-gradient(120deg, #1e293b 0%, ${brandPrimary} 62%, #7c3aed 100%)` } : undefined}
            data-testid="public-ai-tutor-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${aiTutorEnabled ? 'bg-white/15' : 'bg-white'}`}>🎙️</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">🎙️ AI 아바타 영어 튜터</h3>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${aiTutorEnabled ? 'bg-white/20' : 'bg-slate-200 text-slate-600'}`}>프리미엄</span>
                    {aiTutorEnabled && (
                      <span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100">가입 없이 체험</span>
                    )}
                  </div>
                  <p className={`mt-1 text-xs leading-relaxed ${aiTutorEnabled ? 'text-white/80' : 'text-slate-500'}`}>
                    {aiTutorEnabled
                      ? '3D 아바타 Ava와 영어로 1분 대화 — 틀린 문장은 바로 교정하고, 발음은 소리로 들려줘요.'
                      : 'AI 아바타 튜터는 원장님이 켜면 이 자리에서 바로 체험할 수 있습니다.'}
                  </p>
                  <p className={`mt-1 flex items-center gap-1 text-[10px] ${aiTutorEnabled ? 'text-white/60' : 'text-slate-400'}`}>
                    실시간 음성 대화 · 자기소개 · 카페 주문 · 학교 생활 · 자유 토픽
                  </p>
                </div>
              </div>
              {aiTutorEnabled && (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold">
                  대화 시작하기 <ArrowRight className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <Gamepad2 className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900">🎮 레벨별 무료 체험</h3>
                  <Badge variant="outline" className="text-[10px]" style={{ ...primaryText, borderColor: 'currentColor' }}>
                    가입 없이
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  초등·중등·고등·수능 + 초등 교재용·수능시험 교재용 × 18종 게임에서 골라 실제 문제 {DEMO_QUESTIONS_PER_ROUND}개를 풀어 보세요.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={primaryText}>
                  체험 시작하기 <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </button>

          <AcademyAppInstall
            academyName={academyName}
            academyCode={academy?.academy_code}
            logoUrl={academy?.logo_url}
            primaryColor={academy?.primary_color || '#2563EB'}
            variant="card"
          />

          <a
            href={`https://battlelingo.com/tournament?utm_source=playon&utm_medium=academy_site&academy=${encodeURIComponent(academyName)}&academy_code=${encodeURIComponent(academy?.academy_code || '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm hover:shadow-md transition-shadow block"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">🏆 배틀링고 전국 대항전</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {academyName} 학생들이 학원 대표로 전국 랭킹에 도전합니다.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                  대회 둘러보기 <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </a>
        </div>
      </div>

      <Dialog open={tutorOpen} onOpenChange={setTutorOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-4 sm:max-w-5xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="text-lg">🎙️</span>
              {academyName} · AI 아바타 영어 튜터 체험
            </DialogTitle>
          </DialogHeader>
          <AiTutorPanel
            variant="guest"
            academyName={academyName}
            academyCode={academy?.academy_code || ''}
            primaryColor={brandPrimary}
          />
        </DialogContent>
      </Dialog>

      {/* 18종 게임 1판 체험 — 문제·채점 모두 로컬(비용 0원, GameSession/랭킹에 저장 없음) */}
      <DemoTrialDialog
        open={open}
        onOpenChange={setOpen}
        academyName={academyName}
        brandColor={brandPrimary}
        initialLevel={launch.level}
        initialGameCode={launch.gameCode}
        showConsult
      />
    </section>
  );
}
