import React from 'react';
import { Link } from 'react-router-dom';
import PlayonLogo from '@/components/brand/PlayonLogo';

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      {/* 좌하단 데모 배지·우하단 AI 버튼이 푸터 글자를 가리지 않도록 아래 여백을 둔다 */}
      <div className="max-w-6xl mx-auto px-6 pt-10 pb-32 sm:pb-24">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div>
            <div className="mb-3">
              <PlayonLogo size={32} compact />
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              게임으로 배우고, 학원을 연결하다.
            </p>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              배움누리 · 코리언클릭 국제교육원
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              서비스 안내
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/features" className="hover:text-indigo-600">기능소개</Link></li>
              <li><Link to="/demo" className="hover:text-indigo-600">게임체험</Link></li>
              <li><Link to="/contact" className="hover:text-indigo-600">도입문의</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              문의
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/contact" className="hover:text-indigo-600">도입 문의하기</Link></li>
              <li>
                <span className="text-slate-400">문의 전화</span>{" "}
                <a href="tel:+821033378858" className="font-semibold hover:text-indigo-600">010-3337-8858</a>
              </li>
              <li>
                <span className="text-slate-400">문의 메일</span>{" "}
                <a href="mailto:contact@battlelingo.com" className="break-all font-semibold hover:text-indigo-600">contact@battlelingo.com</a>
              </li>
              <li><Link to="/login" className="hover:text-indigo-600">로그인</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-6">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} 플레이온 PLAYON. All rights reserved.
          </p>
          <p className="text-xs text-slate-400">게임으로 배우고, 학원을 연결하다</p>
        </div>
      </div>
    </footer>
  );
}