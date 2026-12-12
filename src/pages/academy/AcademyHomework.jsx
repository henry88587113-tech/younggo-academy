import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gamepad2 } from 'lucide-react';
import HomeworkIncompletePanel from '@/components/academy/HomeworkIncompletePanel';

/**
 * AcademyHomework
 * /academy/homework — 원장/관리자 "게임 숙제 현황" 전체 화면.
 * 패널(HomeworkIncompletePanel)을 full 모드로 사용해 필터·검색·일괄 알림을 제공한다.
 */
export default function AcademyHomework() {
  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">게임 숙제 현황</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            게임 플레이 이력을 숙제와 매칭해 미완료·지연 학생을 자동으로 찾아냅니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/academy/growth"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            <Gamepad2 className="w-4 h-4" />
            학습 효과 상승 그래프
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/academy/assignments"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            숙제관리
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <HomeworkIncompletePanel variant="full" />
    </div>
  );
}
