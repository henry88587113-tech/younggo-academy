import React from 'react';
import { Users, UserCheck, Layers, Trophy, CheckCircle2, XCircle, Target, Clock, TrendingUp } from 'lucide-react';

/**
 * AnalyticsSummary
 * 학원 학습통계 요약 카드 (9개).
 * 모든 숫자는 서버에서 GameResult 원장 기반으로 계산된 값이다.
 */
export default function AnalyticsSummary({ summary }) {
  if (!summary) return null;

  const items = [
    { label: '활성 학생 수', value: summary.active_student_count, icon: Users, color: 'text-slate-700 bg-slate-50' },
    { label: '학습 참여 학생 수', value: summary.participating_student_count, icon: UserCheck, color: 'text-emerald-600 bg-emerald-50' },
    { label: '총 플레이 횟수', value: summary.total_plays, icon: Layers, color: 'text-blue-600 bg-blue-50' },
    { label: '총 문제 수', value: summary.total_questions, icon: Trophy, color: 'text-indigo-600 bg-indigo-50' },
    { label: '총 정답 수', value: summary.total_correct, icon: CheckCircle2, color: 'text-green-600 bg-green-50' },
    { label: '총 오답 수', value: summary.total_wrong, icon: XCircle, color: 'text-red-600 bg-red-50' },
    { label: '전체 정확도', value: `${summary.overall_accuracy}%`, icon: Target, color: 'text-purple-600 bg-purple-50' },
    { label: '총 학습시간', value: formatDuration(summary.total_learning_time), icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: '학생 1인당 평균 플레이', value: summary.avg_plays_per_student, icon: TrendingUp, color: 'text-cyan-600 bg-cyan-50' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-9 gap-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${item.color}`}>
              <Icon className="w-4 h-4" />
            </div>
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{item.value}</p>
          </div>
        );
      })}
    </div>
  );
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '0분';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분`;
  return `${seconds}초`;
}