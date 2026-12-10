import React from 'react';
import { Trophy, Target, Clock, CheckCircle2, XCircle, Calendar, Layers } from 'lucide-react';

/**
 * StudentHistorySummary
 * 학생 학습이력 요약 통계 카드.
 * 모든 숫자는 서버에서 GameResult 원장 기반으로 계산된 값이다.
 */
export default function StudentHistorySummary({ summary }) {
  if (!summary) return null;

  const items = [
    { label: '총 플레이', value: summary.total_plays, icon: Layers, color: 'text-slate-700 bg-slate-50' },
    { label: '총 문제 수', value: summary.total_questions, icon: Trophy, color: 'text-blue-600 bg-blue-50' },
    { label: '총 정답', value: summary.total_correct, icon: CheckCircle2, color: 'text-green-600 bg-green-50' },
    { label: '총 오답', value: summary.total_wrong, icon: XCircle, color: 'text-red-600 bg-red-50' },
    { label: '전체 정확도', value: `${summary.overall_accuracy}%`, icon: Target, color: 'text-indigo-600 bg-indigo-50' },
    { label: '총 학습시간', value: formatDuration(summary.total_learning_time), icon: Clock, color: 'text-purple-600 bg-purple-50' },
    { label: '최근 학습일', value: summary.last_learning_date ? formatDate(summary.last_learning_date) : '-', icon: Calendar, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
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
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}분 ${s}초`;
  return `${s}초`;
}

function formatDate(dt) {
  if (!dt) return '-';
  return new Date(dt).toLocaleDateString('ko-KR');
}