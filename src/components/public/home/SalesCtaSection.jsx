import React from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, PhoneCall, Store, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { openFranchiseApply } from '@/lib/franchiseApply';

export default function SalesCtaSection() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-5xl mx-auto px-6">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 px-8 py-14 text-center shadow-xl">
          <h2 className="text-3xl lg:text-4xl font-bold text-white">
            플레이온과 함께 우리 학원만의 게임 학습을 시작해보세요
          </h2>
          <p className="mt-4 text-indigo-100/85 max-w-xl mx-auto">
            가맹점 신청을 남기면 본사 확인 후 학원 전용 홈페이지와 접속 주소를 만들어 드립니다.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              size="lg"
              className="bg-white text-indigo-700 hover:bg-indigo-50 shadow-lg"
              onClick={() => openFranchiseApply('sales-cta')}
            >
              <Store className="w-4 h-4 mr-2" />
              가맹점 신청
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">
              <Link to="/contact">
                <MessageSquare className="w-4 h-4 mr-2" />
                도입 문의
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/40 text-white hover:bg-white/10 bg-transparent"
            >
              <Link to="/contact">
                <PhoneCall className="w-4 h-4 mr-2" />
                서비스 상담
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}