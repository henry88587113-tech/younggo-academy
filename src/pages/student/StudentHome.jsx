import React from 'react';
import { Link } from 'react-router-dom';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { User, Users, BookOpen, ArrowRight, Hexagon, DoorOpen, Gamepad2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import StudentTodayLearning from '@/components/student/StudentTodayLearning';
import StudentMakeupMissions from '@/components/student/StudentMakeupMissions';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import BattlelingoCard from '@/components/academy/BattlelingoCard';
import StudentAiTutorCard from '@/components/student/StudentAiTutorCard';
import { useAcademyManifest } from '@/lib/pwaInstall';
import ShareButton from '@/components/ShareButton';
import { buildPublicUrl } from '@/lib/siteAddress';
import { isKoreanTrack } from '@/lib/koreanCourse';
import { Languages } from 'lucide-react';

/**
 * StudentHome
 * 학생 Portal 홈 페이지.
 * 학원 로고, 학원명, 학생 이름, 반 정보를 표시한다.
 * 게임 영역은 다음 단계에서 연결 예정.
 */
export default function StudentHome() {
  const { academy_name, academy_code, logo_url, primary_color, student_name, student_number, class_name, class_code, level } = useStudentPlay();
  const koreanTrack = isKoreanTrack({ academy_code });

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">안녕하세요, {student_name}님!</h1>
          <p className="text-sm text-slate-500 mt-1">학생 포털에 오신 것을 환영합니다.</p>
        </div>
        {/* 공유하기 — 우리 학원 학습 사이트를 친구에게 알려 주기 (모바일 공유 시트 · PC 링크 복사) */}
        <ShareButton
          url={academy_code ? buildPublicUrl(academy_code) : undefined}
          title={`${academy_name || 'PLAYON'} — 게임으로 배우는 영어`}
          text={`${academy_name || '우리 학원'}의 영어 학습·게임·AI 선생님을 함께 써 봐요 🙂`}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600"
        />
      </div>

      {/* 학원 앱 설치 — 학생이 가장 먼저 보는 위치 (로고·학원명이 앱 이름/아이콘으로 들어감) */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm"
        style={{
          background: `linear-gradient(135deg, ${primary_color || '#2563EB'} 0%, ${primary_color || '#2563EB'}CC 100%)`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {logo_url ? (
              <img src={logo_url} alt={academy_name} className="w-12 h-12 rounded-xl bg-white object-cover shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <span className="text-lg font-bold">{(academy_name || '?').charAt(0)}</span>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold">우리 학원 앱 설치하기</p>
              <p className="text-xs text-white/80 mt-0.5">
                {academy_name} 앱으로 오늘의 학습·보강 미션을 홈 화면에서 바로 엽니다.
              </p>
            </div>
          </div>
          <AcademyAppInstall
            academyName={academy_name}
            academyCode={academy_code}
            logoUrl={logo_url}
            primaryColor={primary_color || '#2563EB'}
            variant="light"
            className="shrink-0"
          />
        </div>
      </div>

      {/* 왕초보 한국어 6단계 — 한국어 트랙(코리언클릭 국제교육원) 학생에게 먼저 보여 준다 */}
      {koreanTrack ? (
        <Link
          to="/student/korean"
          data-testid="student-korean-card"
          className="block overflow-hidden rounded-2xl p-5 text-white shadow-sm transition hover:shadow-md"
          style={{ background: `linear-gradient(135deg, ${primary_color || '#B4232A'} 0%, #1F2937 100%)` }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/70">
                <Languages className="h-3.5 w-3.5" /> KOREAN STARTER · 6 STEPS
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold text-white">NEW</span>
              </p>
              <p className="mt-1 text-base font-bold">왕초보 한국어 6단계 — 카드로 외우고 게임으로 확인</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-white/70">
                한글 → 숫자 → 요일·시간 → 색상 → 기초 단어 → 동사 시제 · 아는 카드는 알아요(통과)로 넘기세요
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15">
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
      ) : null}

      {/* 한국어 게임 — 말문클릭에서 검수해 옮긴 한국어 문제로만 플레이(영어 문항 0건) */}
      {koreanTrack ? (
        <Link
          to="/student/korean-games"
          data-testid="student-korean-games-card"
          className="block overflow-hidden rounded-2xl border border-rose-100 bg-white p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600">
                <Gamepad2 className="h-3.5 w-3.5" /> KOREAN GAMES · 597문항
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">한국어 게임 — 4지선다 · 타이핑 · 어순</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                방탈출·TOPIK에서 검수한 문제 · 한 판 10문제 · 틀린 문제는 오답노트로
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
      ) : null}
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

      {/* 미로 방탈출 영어 퀴즈 (신규) */}
      <Link
        to="/student/escape"
        data-testid="student-escape-card"
        className="block overflow-hidden rounded-2xl p-5 text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(135deg, #120d04 0%, #3a2606 55%, #92400e 100%)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <DoorOpen className="h-3.5 w-3.5" /> MAZE ESCAPE
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white">NEW</span>
            </p>
            <p className="mt-1 text-base font-bold">미로를 걸어 잠긴 문을 영어 문제로 열고 탈출</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/60">
              혼자 연습 · 1:1 대결 · 학원 30명 동시 레이스 · 수능 문제까지
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>

      {/* 벌집 알파벳 1:1 대결 (신규) */}
      <Link
        to="/student/honeycomb"
        data-testid="student-honeycomb-card"
        className="block overflow-hidden rounded-2xl p-5 text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(135deg, #0b1020 0%, #152a5e 55%, #1e3a8a 100%)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
              <Hexagon className="h-3.5 w-3.5" /> HONEYCOMB ALPHABET BATTLE
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white">NEW</span>
            </p>
            <p className="mt-1 text-base font-bold">벌집 판에서 알파벳을 톡톡, 1:1 대결</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/60">
              유치원·초등 알파벳 순서 · 그림 단어 완성 · 학원 친구와 방 코드 대결
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>

      {/* 읽기 쉐도잉 — 가사 싱크형 따라 읽기 (신규) */}
      <Link
        to="/student/reading"
        data-testid="student-reading-card"
        className="block overflow-hidden rounded-2xl bg-[#0b0b16] p-5 text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(135deg, #0b0b16 0%, #1b1240 55%, #2b1a63 100%)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-300">
              <BookOpen className="h-3.5 w-3.5" /> READING SHADOWING
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white">NEW</span>
            </p>
            <p className="mt-1 text-base font-bold">가사처럼 흐르는 문장을 따라 읽어요</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/60">
              지금 줄만 크게 밝게 · 발음 힌트 ON/OFF · 0.75x·1.0x · 마이크 채점까지
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-end gap-1 opacity-70">
          {[38, 22, 46, 30, 52].map((w, i) => (
            <span key={i} className="h-1.5 rounded-full bg-white/40" style={{ width: w }} />
          ))}
        </div>
      </Link>

      {/* AI 아바타 영어 튜터 — 학생이 바로 대화로 들어간다 */}
      <StudentAiTutorCard />

      {/* 보강 미션 (결석 시 원장님이 발급) */}
      <StudentMakeupMissions />

      {/* 오늘의 학습 + 출석 */}
      <StudentTodayLearning />

      {/* 배틀링고 전국 대항전 */}
      <BattlelingoCard
        academyName={academy_name}
        academyCode={academy_code}
        studentName={student_name}
        variant="student"
      />
    </div>
  );
}