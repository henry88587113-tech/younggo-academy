import React from 'react';
import { CheckCircle2, XCircle, BookOpen } from 'lucide-react';

/**
 * PostGameReview
 * 게임 종료 후 오답 복습 VIEW-ONLY 컴포넌트.
 * reviewList에서 틀린 항목만 필터링하여 표시한다.
 * 재채점/다시풀기/점수 변경 없음.
 */
export default function PostGameReview({ reviewList = [] }) {
  const wrongAnswers = reviewList.filter((r) => !r.is_correct);

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-indigo-500" />
        <h3 className="text-base font-bold text-slate-800">틀린 문제 다시 확인</h3>
      </div>

      {wrongAnswers.length === 0 ? (
        <div className="p-5 rounded-xl border border-green-200 bg-green-50 text-center">
          <CheckCircle2 className="w-8 h-8 mx-auto text-green-500 mb-2" />
          <p className="text-sm font-semibold text-green-700">모든 문제를 맞혔어요!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {wrongAnswers.map((r, i) => (
            <div
              key={r.key || i}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2"
            >
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold bg-red-100 text-red-600">
                  {i + 1}
                </div>
                <p className="text-sm font-semibold text-slate-800 flex-1">
                  {r.question_text}
                </p>
                <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              </div>
              <div className="pl-8 space-y-1 text-sm">
                <p className="text-slate-600">
                  <span className="text-slate-400">내 답: </span>
                  <span className="font-medium text-red-600">{r.student_answer || '(없음)'}</span>
                </p>
                <p className="text-slate-600">
                  <span className="text-slate-400">정답: </span>
                  <span className="font-medium text-green-600">{r.correct_answer}</span>
                </p>
                {r.explanation && (
                  <p className="text-slate-500 text-xs pt-1 border-t border-slate-200">
                    {r.explanation}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}