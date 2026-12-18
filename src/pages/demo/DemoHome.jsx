import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gamepad2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PublicDemoSection from '@/components/public/home/PublicDemoSection';

/**
 * /demo — 헤더 '게임체험' 페이지.
 * 본사 홈(#/)과 같은 18종 게임 로컬 체험 구간을 그대로 쓰므로,
 * 어디서 들어와도 로그인 없이 5문항 1판을 바로 시작할 수 있다.
 */
export default function DemoHome() {
  return (
    <div className="break-keep pb-24">
      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3 text-slate-500">
          <Link to="/">
            <ArrowLeft className="mr-1 h-4 w-4" />
            메인으로
          </Link>
        </Button>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">게임 체험</h1>
            <p className="text-sm text-slate-500">
              로그인 없이 18종 게임을 5문항씩 플레이해보세요. 점수·랭킹은 저장되지 않습니다.
            </p>
          </div>
        </div>
      </div>
      <PublicDemoSection />
    </div>
  );
}
