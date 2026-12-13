import React from 'react';
import { Link } from 'react-router-dom';
import { MicOff, Sparkles, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';

/**
 * StudentAiTutor — 학생 포털의 AI 아바타 영어 튜터 화면.
 * 원장님이 프리미엄 기능을 꺼 두면 안내와 함께 학생 홈으로 돌아가는 길을 보여 준다.
 * 학생 이름·학생 ID·학원 정보를 그대로 넘겨 «예약 전화 배정»과 «통화 리플레이»가
 * 이 학생 한 명 기준으로 동작하게 한다.
 */
export default function StudentAiTutor() {
  const {
    loading, academy_id, academy_name, academy_code, primary_color, student_name, student_id,
  } = useStudentPlay();
  const enabled = useAiTutorSetting(academy_id);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
          <MicOff className="h-6 w-6 text-slate-400" />
        </div>
        <p className="mt-3 text-base font-bold text-slate-900">AI 아바타 튜터가 꺼져 있어요</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          {academy_name || '학원'} 원장님이 프리미엄 기능을 잠시 꺼 두었습니다.
          <br />
          켜 달라고 요청하시면 이 화면에서 바로 대화할 수 있어요.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/student/home">
            학생 홈으로 <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-indigo-500">
        <Sparkles className="h-3 w-3" /> 원장님이 켠 프리미엄 기능을 체험 중입니다
      </div>
      <AiTutorPanel
        variant="page"
        route="/student/tutor"
        academyName={academy_name}
        academyCode={academy_code || ''}
        academyId={academy_id || ''}
        studentId={student_id || ''}
        sourceType="student"
        primaryColor={primary_color || '#2563EB'}
        studentName={student_name}
      />
    </div>
  );
}
