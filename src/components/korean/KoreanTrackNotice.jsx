import React from 'react';
import { Link } from 'react-router-dom';
import { Languages, ArrowRight } from 'lucide-react';

/**
 * KoreanTrackNotice — 한국어 트랙 학원에 영어 전용 화면이 열렸을 때 보여 주는 안내.
 *
 * 미로 방탈출·읽기 쉐도잉·벌집 알파벳처럼 영어 자료로만 만든 화면은
 * 한국어 트랙에서 열면 영어 문제가 나가게 된다. 그래서 화면을 그리지 않고 한국어 게임으로 돌린다.
 */
export default function KoreanTrackNotice({ title = '한국어 트랙에서는 열리지 않는 화면이에요', children }) {
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center" data-testid="korean-track-notice">
      <Languages className="mx-auto h-12 w-12 text-slate-300" />
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="text-sm leading-relaxed text-slate-500">
        {children || '이 화면은 영어 자료로 만든 게임이라 한국어 학원에는 영어 문제가 나갑니다. 한국어 게임을 이용해 주세요.'}
      </p>
      <div className="flex justify-center gap-2">
        <Link to="/student/korean-games" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">
          한국어 게임 <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/student/home" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700">
          홈
        </Link>
      </div>
    </div>
  );
}
