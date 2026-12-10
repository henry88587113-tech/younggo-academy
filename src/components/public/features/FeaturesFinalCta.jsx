import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function FeaturesFinalCta() {
  return (
    <section className="py-20 bg-gradient-to-br from-indigo-600 to-violet-600">
      <div className="max-w-5xl mx-auto px-6 text-center">
        <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold text-white leading-tight mb-4">
          게임 하나를 도입하는 것이 아닙니다.
          <br />
          <span className="text-yellow-300">학습 운영 방식을 바꾸는 것입니다.</span>
        </h2>
        <p className="text-indigo-100/85 max-w-xl mx-auto mb-8 leading-relaxed">
          우리 학원에서 사용하는 문제를 PLAYON의 게임 학습과 관리 흐름에서 직접 경험해보세요.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
          <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-indigo-50 shadow-lg">
            <Link to="/demo">
              <Gamepad2 className="w-4 h-4 mr-2" />
              게임 체험하기
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">
            <Link to="/contact">
              <MessageSquare className="w-4 h-4 mr-2" />
              도입 문의하기
            </Link>
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-indigo-200">
          <span>학원 자체 문제 활용</span>
          <span className="text-indigo-400">·</span>
          <span>게임 기반 학습</span>
          <span className="text-indigo-400">·</span>
          <span>학생 결과 관리</span>
          <span className="text-indigo-400">·</span>
          <span>다중학원 운영</span>
        </div>
      </div>
    </section>
  );
}