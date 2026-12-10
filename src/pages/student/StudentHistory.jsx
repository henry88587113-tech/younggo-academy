import React, { useState, useEffect } from 'react';
import { History, Loader2, Trophy, Target, Clock, CheckCircle2, XCircle, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { learning_getMyHistory } from '@/lib/studentLearning';
import SessionDetailDialog from '@/components/student/SessionDetailDialog';
import { useGameNames } from '@/lib/gameNames';

/**
 * StudentHistory
 * 학생 본인의 학습이력 조회 페이지.
 * 서버에서 본인 student_id로 결정된 GameResult 목록을 표시한다.
 */
export default function StudentHistory() {
  const { student_name } = useStudentPlay();
  const { getGameName } = useGameNames();
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);

  useEffect(() => {
    (async () => {
      const res = await learning_getMyHistory();
      if (res.success) {
        setHistory(res.data.history);
      } else {
        setError(res.error_message || '이력을 불러올 수 없습니다.');
      }
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">학습 이력</h1>
        <p className="text-sm text-slate-500 mt-1">
          {student_name ? `${student_name}님의 ` : ''}게임 학습 기록을 확인하세요
        </p>
      </div>

      {error ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-red-500 text-sm">{error}</p>
          </CardContent>
        </Card>
      ) : history.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <History className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-slate-500">아직 학습 이력이 없습니다.</p>
            <p className="text-xs text-slate-400">게임을 플레이하면 이력이 쌓입니다.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <HistoryCard
              key={item.id}
              item={item}
              getGameName={getGameName}
              onClick={() => setSelectedSession(item.session_id)}
            />
          ))}
        </div>
      )}

      {selectedSession && (
        <SessionDetailDialog
          sessionId={selectedSession}
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  );
}

function HistoryCard({ item, getGameName, onClick }) {
  const accuracyColor =
    item.accuracy_percent >= 80
      ? 'text-green-600 bg-green-50'
      : item.accuracy_percent >= 50
      ? 'text-amber-600 bg-amber-50'
      : 'text-red-600 bg-red-50';

  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer" >
      <CardContent className="p-4 flex items-center gap-4" onClick={onClick}>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${accuracyColor}`}>
          <Trophy className="w-6 h-6" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">{getGameName(item.game_code)}</span>
            <span className="text-xs text-slate-400">
              {item.completed_at
                ? new Date(item.completed_at).toLocaleString('ko-KR')
                : ''}
            </span>
          </div>
          <div className="flex items-center gap-4 mt-1.5 text-sm">
            <span className="flex items-center gap-1 text-green-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {item.correct_count} 맞음
            </span>
            <span className="flex items-center gap-1 text-red-500">
              <XCircle className="w-3.5 h-3.5" />
              {item.wrong_count} 틀림
            </span>
            <span className="flex items-center gap-1 text-slate-500">
              <Target className="w-3.5 h-3.5" />
              {item.accuracy_percent}%
            </span>
            <span className="flex items-center gap-1 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              {Math.floor(item.duration_seconds / 60)}분 {item.duration_seconds % 60}초
            </span>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-xs text-slate-400">점수</p>
          <p className="text-xl font-bold text-slate-900">{item.score}</p>
        </div>

        <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
      </CardContent>
    </Card>
  );
}