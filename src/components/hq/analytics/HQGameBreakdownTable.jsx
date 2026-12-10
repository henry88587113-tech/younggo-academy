import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Gamepad2 } from 'lucide-react';

/**
 * HQGameBreakdownTable
 * 게임별 통계 테이블 (기존 Academy GameBreakdownTable 디자인 재사용).
 */
export default function HQGameBreakdownTable({ gameBreakdown }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Gamepad2 className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">게임별 통계</h3>
        </div>
        {gameBreakdown.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">학습 기록이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-2 font-medium">게임</th>
                  <th className="py-2 px-2 font-medium text-right">플레이</th>
                  <th className="py-2 px-2 font-medium text-right">문제</th>
                  <th className="py-2 px-2 font-medium text-right">정답</th>
                  <th className="py-2 px-2 font-medium text-right">정확도</th>
                  <th className="py-2 px-2 font-medium text-right">학습시간</th>
                  <th className="py-2 px-2 font-medium text-right">참여 학생</th>
                </tr>
              </thead>
              <tbody>
                {gameBreakdown.map((g) => (
                  <tr key={g.game_code} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-2 px-2">
                      <div className="font-medium text-slate-900">{g.game_name}</div>
                      <div className="text-xs text-slate-400 font-mono">{g.game_code}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">{g.total_plays}</td>
                    <td className="py-2 px-2 text-right text-slate-600">{g.total_questions}</td>
                    <td className="py-2 px-2 text-right text-green-600">{g.total_correct}</td>
                    <td className="py-2 px-2 text-right">
                      <AccuracyBadge value={g.overall_accuracy} />
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {formatDuration(g.total_learning_time)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-600">
                      {g.participating_student_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AccuracyBadge({ value }) {
  const color =
    value >= 80
      ? 'text-green-600 bg-green-50'
      : value >= 50
      ? 'text-amber-600 bg-amber-50'
      : value > 0
      ? 'text-red-600 bg-red-50'
      : 'text-slate-400 bg-slate-50';
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {value}%
    </span>
  );
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '-';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분`;
  return `${seconds}초`;
}