import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, UserRound } from 'lucide-react';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import KoreanCourse from '@/components/korean/KoreanCourse';

/**
 * StudentKorean — 학생 포털의 '왕초보 한국어 6단계'
 *   #/student/korean
 *
 * 로그인한 학생이면 진행이 학원(Firestore)에 저장되어
 * 학생 마이페이지·원장 통합관리 대시보드에 그대로 보인다.
 */
export default function StudentKorean() {
  const { academy_id, academy_name, academy_code, primary_color, secondary_color, student_id, student_name } = useStudentPlay();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/student/home" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
          <ArrowLeft className="h-3.5 w-3.5" /> 홈
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 border border-slate-200">
          <UserRound className="h-3.5 w-3.5" /> {student_name || '학생'} · 진행 자동 저장
        </span>
      </div>
      <KoreanCourse
        academyCode={academy_code}
        academyName={academy_name}
        primaryColor={primary_color || undefined}
        secondaryColor={secondary_color || undefined}
        student={{ student_id, student_name, academy_id }}
        embedded
      />
    </div>
  );
}
