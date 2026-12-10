import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Users } from 'lucide-react';

/**
 * StudentActivityTable
 * 학생별 학습 활동 테이블 (페이지네이션).
 * 순위가 아닌 활동 기준 정렬 (최근 학습일 / 플레이 횟수).
 */
export default function StudentActivityTable({
  students,
  pagination,
  loading,
  error,
  onPageChange,
}) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">학생별 활동</h3>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        ) : error ? (
          <p className="text-red-500 text-sm text-center py-8">{error}</p>
        ) : students.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-slate-500">선택한 기간에 학습 기록이 없습니다.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                    <th className="py-2 px-2 font-medium">학생</th>
                    <th className="py-2 px-2 font-medium">반</th>
                    <th className="py-2 px-2 font-medium text-right">플레이</th>
                    <th className="py-2 px-2 font-medium text-right">문제</th>
                    <th className="py-2 px-2 font-medium text-right">정답</th>
                    <th className="py-2 px-2 font-medium text-right">오답</th>
                    <th className="py-2 px-2 font-medium text-right">정확도</th>
                    <th className="py-2 px-2 font-medium text-right">학습시간</th>
                    <th className="py-2 px-2 font-medium text-right">최근 학습일</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.student_id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="py-2 px-2">
                        <div className="font-medium text-slate-900">{s.student_name}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {s.student_number !== '-' ? s.student_number : ''}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-slate-600">{s.class_name}</td>
                      <td className="py-2 px-2 text-right text-slate-600">{s.total_plays}</td>
                      <td className="py-2 px-2 text-right text-slate-600">{s.total_questions}</td>
                      <td className="py-2 px-2 text-right text-green-600">{s.total_correct}</td>
                      <td className="py-2 px-2 text-right text-red-500">{s.total_wrong}</td>
                      <td className="py-2 px-2 text-right">
                        <AccuracyBadge value={s.overall_accuracy} />
                      </td>
                      <td className="py-2 px-2 text-right text-slate-600">
                        {formatDuration(s.total_learning_time)}
                      </td>
                      <td className="py-2 px-2 text-right text-xs text-slate-500">
                        {s.last_learning_date
                          ? new Date(s.last_learning_date).toLocaleDateString('ko-KR')
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.total_pages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-400">
                  총 {pagination.total}명 · {pagination.page}/{pagination.total_pages}페이지
                </p>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page <= 1}
                    onClick={() => onPageChange(pagination.page - 1)}
                  >
                    이전
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page >= pagination.total_pages}
                    onClick={() => onPageChange(pagination.page + 1)}
                  >
                    다음
                  </Button>
                </div>
              </div>
            )}
          </>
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