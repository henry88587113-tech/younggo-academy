import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Lock, Gamepad2, History, Trophy, Swords, Mic, BookOpen, Hexagon, DoorOpen, NotebookPen, Languages } from 'lucide-react';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import { cn } from '@/lib/utils';
import { isKoreanTrack } from '@/lib/koreanCourse';

function battlelingoUrl({ academyName, academyCode, studentName }) {
  const params = new URLSearchParams();
  params.set('utm_source', 'playon');
  params.set('utm_medium', 'student_menu');
  if (academyName) params.set('academy', academyName);
  if (academyCode) params.set('academy_code', academyCode);
  if (studentName) params.set('student', studentName);
  return `https://battlelingo.com/tournament?${params.toString()}`;
}

/**
 * StudentSidebar
 * 학생 Portal 좌측 네비게이션.
 * Academy branding은 StudentPlayContext에서 단일 출처로 사용한다.
 * className: 레이아웃 컨테이너에서 반응형 제어 (hidden lg:flex 등).
 * onNavigate: 모바일 drawer에서 링크 클릭 시 drawer를 닫기 위해 사용.
 */
export default function StudentSidebar({ className, onNavigate }) {
  const { academy_id, academy_name, academy_code, logo_url, primary_color, student_name, class_name } = useStudentPlay();
  // 왕초보 한국어 6단계 — 한국어 트랙 학원에서만 메뉴에 보인다
  const koreanTrack = isKoreanTrack({ academy_code });
  const aiTutorEnabled = useAiTutorSetting(academy_id);
  const battlelingoHref = battlelingoUrl({ academyName: academy_name, academyCode: academy_code, studentName: student_name });

  return (
    <aside className={cn(
      "w-60 shrink-0 border-r border-slate-200 bg-white flex flex-col",
      className
    )}>
      {/* Academy Branding */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          {logo_url ? (
            <img
              src={logo_url}
              alt={academy_name || 'academy'}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: primary_color || '#2563EB' }}
            >
              <span className="text-white font-semibold text-base">
                {(academy_name || '?').charAt(0)}
              </span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {academy_name || '학원'}
            </p>
            <p className="text-xs text-slate-400 truncate">{student_name || '학생'}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        <p className="text-xs font-semibold text-slate-400 px-3 py-2">메인</p>
        <NavLink
          to="/student/home"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <Home className="w-4 h-4" />
          홈
        </NavLink>

        {koreanTrack ? (
          <NavLink
            to="/student/korean"
            onClick={onNavigate}
            data-testid="student-menu-korean"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            <Languages className="w-4 h-4" />
            한국어 6단계
            <span className="ml-auto rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">NEW</span>
          </NavLink>
        ) : null}

        <NavLink
          to={koreanTrack ? "/student/korean-games" : "/student/games"}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <Gamepad2 className="w-4 h-4" />
          {koreanTrack ? '한국어 게임' : '게임'}
        </NavLink>

        <NavLink
          to="/wrong-notebook"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <NotebookPen className="w-4 h-4" />
          오답노트
          <span className="ml-auto rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">NEW</span>
        </NavLink>

        {/* 영어 자료로만 만든 화면 — 한국어 트랙 메뉴에는 띄우지 않는다 */}
        {koreanTrack ? null : (
          <>
        <NavLink
          to="/student/reading"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <BookOpen className="w-4 h-4" />
          읽기 쉐도잉
          <span className="ml-auto rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">NEW</span>
        </NavLink>

        <NavLink
          to="/student/honeycomb"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <Hexagon className="w-4 h-4" />
          벌집 알파벳 대결
          <span className="ml-auto rounded-full bg-fuchsia-100 px-1.5 py-0.5 text-[9px] font-bold text-fuchsia-700">NEW</span>
        </NavLink>

        <NavLink
          to="/student/escape"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <DoorOpen className="w-4 h-4" />
          미로 방탈출
          <span className="ml-auto rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">NEW</span>
        </NavLink>
          </>
        )}

        {aiTutorEnabled && (
          <NavLink
            to="/student/tutor"
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                  : 'text-indigo-700 hover:bg-indigo-50'
              }`
            }
          >
            <Mic className="w-4 h-4" />
            AI 아바타 튜터
              <span className="ml-auto rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
              하루 30회
            </span>
          </NavLink>
        )}

        <NavLink
          to="/student/history"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <History className="w-4 h-4" />
          학습 이력
        </NavLink>

        <NavLink
          to="/student/ranking"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          <Trophy className="w-4 h-4" />
          랭킹
        </NavLink>

        <a
          href={battlelingoHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-amber-800 hover:bg-amber-50 transition-colors"
        >
          <Swords className="w-4 h-4 text-amber-500" />
          배틀링고 대회
        </a>

        <p className="text-xs font-semibold text-slate-400 px-3 py-2 pt-4">추후 제공 예정</p>
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 cursor-not-allowed">
          통계
          <Lock className="w-3 h-3 ml-auto" />
        </div>
      </nav>

      {/* Class Info */}
      {class_name && (
        <div className="p-4 border-t border-slate-200">
          <p className="text-xs text-slate-400 mb-1">내 반</p>
          <p className="text-sm font-semibold text-slate-700">{class_name}</p>
        </div>
      )}
    </aside>
  );
}