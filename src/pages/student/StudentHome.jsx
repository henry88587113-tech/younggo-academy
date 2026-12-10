import React from 'react';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { User, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import StudentTodayLearning from '@/components/student/StudentTodayLearning';
import StudentMakeupMissions from '@/components/student/StudentMakeupMissions';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import BattlelingoCard from '@/components/academy/BattlelingoCard';
import { useAcademyManifest } from '@/lib/pwaInstall';

/**
 * StudentHome
 * 학생 Portal 홈 페이지.
 * 학원 로고, 학원명, 학생 이름, 반 정보를 표시한다.
 * 게임 영역은 다음 단계에서 연결 예정.
 */
export default function StudentHome() {
  const { academy_name, academy_code, logo_url, primary_color, student_name, student_number, class_name, class_code, level } = useStudentPlay();

  useAcademyManifest({
    academyName: academy_name,
    academyCode: academy_code,
    logoUrl: logo_url,
    primaryColor: primary_color,
    startPath: './#/student/home',
    enabled: !!academy_name,
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">안녕하세요, {student_name}님!</h1>
        <p className="text-sm text-slate-500 mt-1">학생 포털에 오신 것을 환영합니다.</p>
      </div>

      {/* Academy Info Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            {logo_url ? (
              <img
                src={logo_url}
                alt={academy_name}
                className="w-16 h-16 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div
                className="w-16 h-16 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: primary_color || '#2563EB' }}
              >
                <span className="text-white font-bold text-2xl">
                  {(academy_name || '?').charAt(0)}
                </span>
              </div>
            )}
            <div>
              <p className="text-xs text-slate-400 mb-1">내 학원</p>
              <p className="text-lg font-bold text-slate-900">{academy_name}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Info Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-indigo-50 flex items-center justify-center">
              <User className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">학생 이름</p>
              <p className="text-base font-semibold text-slate-900">{student_name}</p>
              {student_number && (
                <p className="text-xs text-slate-400 mt-0.5">{student_number}</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center">
              <Users className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">내 반</p>
              <p className="text-base font-semibold text-slate-900">
                {class_name || '미배정'}
              </p>
              {class_code && (
                <p className="text-xs text-slate-400 mt-0.5">{class_code}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 보강 미션 (결석 시 원장님이 발급) */}
      <StudentMakeupMissions />

      {/* 오늘의 학습 + 출석 */}
      <StudentTodayLearning />

      {/* 앱 설치 + 배틀링고 대회 */}
      <div className="grid gap-4 sm:grid-cols-2">
        <AcademyAppInstall
          academyName={academy_name}
          academyCode={academy_code}
          logoUrl={logo_url}
          primaryColor={primary_color || '#2563EB'}
          variant="card"
        />
        <BattlelingoCard
          academyName={academy_name}
          academyCode={academy_code}
          studentName={student_name}
          variant="student"
        />
      </div>
    </div>
  );
}