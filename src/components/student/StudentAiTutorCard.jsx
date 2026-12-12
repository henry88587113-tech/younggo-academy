import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Volume2 } from 'lucide-react';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';

/**
 * StudentAiTutorCard — 학생 홈에서 AI 아바타 영어 튜터로 바로 들어가는 카드.
 * 원장님이 프리미엄 기능을 끄면 "준비 중" 상태로 바뀐다.
 */
export default function StudentAiTutorCard() {
  const { academy_id, primary_color } = useStudentPlay();
  const enabled = useAiTutorSetting(academy_id);
  const accent = primary_color || '#2563EB';

  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 text-white shadow-sm"
      style={{
        background: enabled
          ? `linear-gradient(120deg, ${accent} 0%, #4f46e5 55%, #7c3aed 100%)`
          : 'linear-gradient(120deg, #64748b 0%, #475569 100%)',
      }}
      data-testid="student-ai-tutor-card"
    >
      <div className="pointer-events-none absolute -right-6 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 text-2xl">🎙️</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-bold">AI 아바타 영어 튜터</p>
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">프리미엄</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100">
                <Sparkles className="h-2.5 w-2.5" /> AI 대화 하루 30회
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-white/80">
              {enabled
                ? '3D 아바타 Ava와 영어로 대화하면 틀린 문장을 바로 고쳐 주고, 발음까지 들려줘요. AI 대화는 오늘 30회까지, 그 뒤엔 내장 엔진으로 계속 연습해요.'
                : '원장님이 프리미엄 기능을 켜면 3D 아바타와 영어 대화를 시작할 수 있어요.'}
            </p>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-white/60">
              <Volume2 className="h-2.5 w-2.5" /> 자기소개 · 카페 주문 · 학교 생활 · 자유 토픽
            </p>
          </div>
        </div>
        {enabled ? (
          <Link
            to="/student/tutor"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-sm hover:bg-white/90"
          >
            대화 시작하기 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="shrink-0 rounded-xl bg-white/15 px-3 py-2 text-[11px] font-semibold text-white/80">
            원장님 설정 대기 중
          </span>
        )}
      </div>
    </div>
  );
}
