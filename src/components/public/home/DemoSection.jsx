import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DemoSection() {
  return (
    <section className="py-20 bg-gradient-to-br from-slate-900 to-indigo-900">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-indigo-200 text-xs font-medium mb-5">
          <Gamepad2 className="w-3.5 h-3.5" />
          게임 체험
        </div>
        <h2 className="text-3xl lg:text-4xl font-bold text-white">
          게임을 직접 체험해보세요
        </h2>
        <p className="mt-4 text-lg text-indigo-100/80 max-w-xl mx-auto">
          로그인 없이 샘플 영어게임을 직접 플레이할 수 있습니다.
        </p>
        <div className="mt-8">
          <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-indigo-50 shadow-lg">
            <Link to="/demo">
              게임 직접 체험하기
              <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}