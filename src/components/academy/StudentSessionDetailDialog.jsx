import React, { useState, useEffect } from 'react';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { learning_getSessionDetail } from '@/lib/academyLearning';

/**
 * StudentSessionDetailDialog
 * 학원 관리자용 세션 상세 조회 다이얼로그 (READ ONLY).
 * 서버에서 session.academy_id === current academy 검증 후 반환.
 * Question이 ARCHIVED되어도 QuestionResult 기록은 유지된다.
 */
export default function StudentSessionDetailDialog({ sessionId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);
    (async () => {
      const res = await learning_getSessionDetail({ session_id: sessionId });
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.error_message || '세션 정보를 불러올 수 없습니다.');
      }
      setLoading(false);
    })();
  }, [sessionId]);

  return (
    <Dialog open={!!sessionId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>세션 상세</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        ) : error ? (
          <p className="text-red-500 text-sm text-center py-8">{error}</p>
        ) : (
          <div className="space-y-4">
            {/* 요약 */}
            {data.game_result && (
              <div className="grid grid-cols-4 gap-3">
                <StatBox label="문제 수" value={data.game_result.total_questions} />
                <StatBox label="맞은 개수" value={data.game_result.correct_count} color="green" />
                <StatBox label="틀린 개수" value={data.game_result.wrong_count} color="red" />
                <StatBox label="정확도" value={`${data.game_result.accuracy_percent}%`} color="blue" />
              </div>
            )}

            {/* 문제별 결과 */}
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2">
                문제별 결과 ({data.question_results.length}개)
              </p>
              <div className="space-y-2">
                {data.question_results.map((qr, idx) => (
                  <div
                    key={qr.id}
                    className="p-3 rounded-lg border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold bg-slate-100 text-slate-600">
                        {idx + 1}
                      </div>
                      {qr.is_correct ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-medium ${
                          qr.is_correct ? 'text-green-700' : 'text-red-700'
                        }`}
                      >
                        {qr.is_correct ? '정답' : '오답'}
                      </span>
                    </div>
                    {qr.question_text && (
                      <p className="text-sm text-slate-700 pl-8">{qr.question_text}</p>
                    )}
                    {!qr.question_text && (
                      <p className="text-sm text-slate-400 italic pl-8">
                        현재 문제 정보 없음
                      </p>
                    )}
                    <div className="text-sm text-slate-600 pl-8">
                      <span className="text-slate-400">선택: </span>
                      {qr.selected_answer || '(없음)'}
                    </div>
                    <div className="text-sm text-slate-600 pl-8">
                      <span className="text-slate-400">정답: </span>
                      {qr.correct_answer_snapshot || qr.selected_answer}
                    </div>
                    {qr.response_time_ms > 0 && (
                      <p className="text-xs text-slate-400 pl-8">
                        응답 시간: {(qr.response_time_ms / 1000).toFixed(1)}초
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatBox({ label, value, color }) {
  const colors = {
    green: 'text-green-600 bg-green-50',
    red: 'text-red-600 bg-red-50',
    blue: 'text-blue-600 bg-blue-50',
    default: 'text-slate-700 bg-slate-50',
  };
  return (
    <div className={`rounded-lg p-3 text-center ${colors[color] || colors.default}`}>
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}