import React from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Grid, MessageSquare, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DemoResult({ result, onPlayAgain, onBackToList }) {
  const { score, total, correct } = result;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;

  return (
    <div className="max-w-xl mx-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
          <Trophy className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">게임 결과</h1>
        <p className="mt-1 text-slate-500">데모 플레이가 완료되었습니다.</p>

        <div className="mt-7 grid grid-cols-3 gap-3">
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-xs text-slate-400">점수</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{percent}점</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-xs text-slate-400">정답</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{correct}개</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4">
            <p className="text-xs text-slate-400">전체</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{total}개</p>
          </div>
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
          <Button onClick={onPlayAgain} variant="outline" className="flex-1">
            <RotateCcw className="w-4 h-4 mr-1.5" />
            다시하기
          </Button>
          <Button onClick={onBackToList} variant="outline" className="flex-1">
            <Grid className="w-4 h-4 mr-1.5" />
            다른 게임
          </Button>
        </div>
        <Button asChild className="w-full mt-2.5 bg-indigo-600 hover:bg-indigo-700">
          <Link to="/contact">
            <MessageSquare className="w-4 h-4 mr-1.5" />
            도입 문의
          </Link>
        </Button>

        <p className="mt-5 text-xs text-slate-400">
          데모 결과는 저장되지 않으며 브라우저에서만 유지됩니다.
        </p>
      </div>
    </div>
  );
}