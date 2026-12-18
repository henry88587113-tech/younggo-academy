import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, BookOpen, Flame, Gamepad2, GraduationCap, History, IdCard, Loader2, Sparkles, Timer, Trophy, UserRound, Video,
} from 'lucide-react';
import KoreanLevelTest from './KoreanLevelTest.jsx';
import KoreanWebzine from './KoreanWebzine.jsx';
import KoreanWeeklyPanel from './KoreanWeeklyPanel.jsx';
import KoreanStudentCard from './KoreanStudentCard.jsx';
import KoreanHomework from './KoreanHomework.jsx';
import KoreanStepRoadmap from './KoreanStepRoadmap.jsx';
import KoreanHanaTeacher from './KoreanHanaTeacher.jsx';
import { avatarWeek } from '@/lib/koreanAvatar.js';
import KoreanSpeakingVideo from './KoreanSpeakingVideo.jsx';
import KoreanCourse from './KoreanCourse.jsx';
import { KOREAN_LEVELS } from '@/data/koreanWebzine.js';
import { loadKoreanProfile, recentActivity, syncLearnerRemote } from '@/lib/koreanStudy.js';
import { loadRanking } from '@/lib/koreanRanking.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanStudyHub — 코리언클릭 국제교육원 학생 학습 홈 (#/a/koreanclick/korean)
 *
 * 성헌님이 정한 수업 흐름 그대로, 한 화면에 한 가지 행동만 둔다.
 *   ① 오늘의 학습(맞춤 숙제 → 웹진 예습) → ② 게임 → ③ 30초 말하기 → ④ 내 기록 → ⑤ 학생증
 * 주 3회·60분을 못 채우면 맨 위에 🔴 빨간불 배너가 뜬다.
 */
export default function KoreanStudyHub({
  academyCode = 'koreanclick',
  academyName = '코리언클릭 국제교육원',
  primaryColor = '#B4232A',
  secondaryColor = '#FFF5F2',
  student = null,
  initialTab = 'prep',
}) {
  const accent = primaryColor || '#B4232A';
  const soft = secondaryColor || '#FFF5F2';
  const { t } = useKLang();
  const [profile, setProfile] = useState(null);
  const hanaFirst = initialTab === 'hana';
  const [tab, setTab] = useState(hanaFirst ? 'prep' : (['prep', 'game', 'speak', 'history', 'card'].includes(initialTab) ? initialTab : 'prep')); // prep | game | speak | history | card
  const [testing, setTesting] = useState(false);
  const [ranking, setRanking] = useState(null);
  const [prepUnit, setPrepUnit] = useState(null);
  const [gameStage, setGameStage] = useState(null);

  const refresh = useCallback(() => {
    setProfile(loadKoreanProfile(academyCode));
  }, [academyCode]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await loadRanking(academyCode);
      if (active) setRanking(res);
    })();
    return () => { active = false; };
  }, [academyCode]);

  const enrollment = profile?.enrollment || null;
  const levelInfo = enrollment ? KOREAN_LEVELS[enrollment.level] : null;
  const weekly = profile?.weekly;
  const activities = useMemo(() => recentActivity(profile?.study, 6), [profile]);

  function goPrep(unitId) {
    setPrepUnit(unitId || null);
    setTab('prep');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goGame(stageId) {
    setGameStage(stageId || null);
    setTab('game');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (!profile) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
  }

  if (testing) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <KoreanLevelTest
          academyCode={academyCode}
          academyName={academyName}
          accent={accent}
          embedded
          onDone={() => { setTesting(false); refresh(); setTab('prep'); }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      {/* 머리 */}
      <header className="overflow-hidden rounded-3xl p-6 text-white shadow-sm sm:p-8" style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent}CC 62%, #1F2937 100%)` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-bold tracking-[0.18em] text-white/70">KOREANCLICK · WEBZINE CLASS</p>
            <h1 className="mt-1.5 text-2xl font-bold leading-tight sm:text-3xl">{t(academyName)}</h1>
            <p className="mt-1.5 text-sm text-white/85">{t('오늘 한 단원만 읽어도 좋아요. 목요일 1시간 게임 수업에서 만납니다.')}</p>
          </div>
          <div className="text-right">
            {student?.student_name || enrollment?.name ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">
                <UserRound className="h-4 w-4" /> {student?.student_name || enrollment?.name}
              </span>
            ) : null}
            {levelInfo ? (
              <p className="mt-2 text-sm font-bold text-white/90" data-testid="korean-hub-level" data-level={enrollment.level}>
                {levelInfo.emoji} {t(levelInfo.label)} · {t(levelInfo.slot)}
              </p>
            ) : (
              <button type="button" onClick={() => setTesting(true)} data-testid="korean-hub-test" className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold" style={{ color: accent }}>
                <Timer className="h-4 w-4" /> {t('3분 입학진단')}
              </button>
            )}
          </div>
        </div>
        {(() => {
          const hw = avatarWeek(profile.study);
          return (
            <div className="mt-3 flex flex-wrap gap-1.5" data-testid="korean-hub-weekly-goals">
              <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', weekly?.red ? 'bg-rose-500/25 text-rose-100' : 'bg-emerald-400/20 text-emerald-100')}>
                📖 {t('웹진 주 3회')} {weekly?.red ? '🔴' : '🟢'} {weekly?.achievedDays || 0}/3
              </span>
              <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', hw.done ? 'bg-emerald-400/20 text-emerald-100' : 'bg-white/10 text-white/80')}>
                🎙️ {t('아바타 5분 주 1회')} {hw.done ? `🟢 ${hw.minutes}${t('분')}` : '⚪ 0/1'}
              </span>
            </div>
          );
        })()}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white/10 py-2.5">
            <p className="text-[11px] text-white/65">{t('예습 완료')}</p>
            <p className="text-xl font-bold" data-testid="korean-hub-prep">{profile.completion.done}/{profile.completion.total}</p>
          </div>
          <div className="rounded-xl bg-white/10 py-2.5">
            <p className="text-[11px] text-white/65">{t('이번 주')}</p>
            <p className={cn('text-xl font-bold', weekly?.red ? 'text-rose-200' : 'text-emerald-200')}>{weekly?.achievedDays || 0}/3 · {t('{n}분', { n: weekly?.totalMinutes || 0 })}</p>
          </div>
          <div className="rounded-xl bg-white/10 py-2.5">
            <p className="text-[11px] text-white/65">{t('내 점수')}</p>
            <p className="text-xl font-bold" data-testid="korean-hub-score">{profile.score}</p>
          </div>
        </div>
      </header>

      {/* 반 배정 전 안내 */}
      {!enrollment ? (
        <section className="rounded-3xl border-2 p-6 shadow-sm" style={{ borderColor: `${accent}44`, backgroundColor: soft }} data-testid="korean-hub-need-test">
          <p className="inline-flex items-center gap-1.5 text-lg font-bold" style={{ color: accent }}><Sparkles className="h-5 w-5" /> {t('먼저 반을 정해요')}</p>
          <p className="mt-1 text-base leading-relaxed text-slate-700">
            {t('3분 진단으로 초급반(목 1교시) 또는 중급반(목 2교시)이 정해집니다. 초급 6문제를 잘하면 중급 문제가 자동으로 이어져요.')}
          </p>
          <button type="button" onClick={() => setTesting(true)} data-testid="korean-hub-start-test" className="mt-3 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white" style={{ backgroundColor: accent }}>
            <Timer className="h-5 w-5" /> {t('3분 입학진단 시작')} <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      ) : null}

      {/* 주간 달성 · 빨간불 — 내 기록 탭에서는 아래 '주간 학습 기록' 카드 하나만 보여 준다(중복 렌더 방지) */}
      {tab !== 'history' ? <KoreanWeeklyPanel weekly={weekly} accent={accent} onStart={() => goPrep(null)} /> : null}

      {/* 3단계 1줄 안내 */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600" data-testid="korean-hub-steps">
        <span className="rounded-full bg-white px-2.5 py-1">{t('1단계 · 오늘의 학습')}</span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="rounded-full bg-white px-2.5 py-1">{t('2단계 · 게임')}</span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="rounded-full bg-white px-2.5 py-1">{t('3단계 · 목요일 수업')}</span>
      </div>

      {/* 탭 */}
      <nav className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1.5 text-[12px] font-bold" data-testid="korean-hub-tabs">
        {[
          ['prep', t('오늘의 학습'), t('학습'), BookOpen],
          ['game', t('게임'), t('게임'), Gamepad2],
          ['speak', t('30초 말하기'), t('말하기'), Video],
          ['history', t('내 기록'), t('기록'), History],
          ['card', t('학생증'), t('학생증'), IdCard],
        ].map(([id, label, short, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            data-testid={`korean-hub-tab-${id}`}
            className={cn('inline-flex items-center justify-center gap-1 rounded-xl py-2.5 transition', tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}
          >
            <Icon className="h-4 w-4" /> <span className="hidden sm:inline">{label}</span><span className="sm:hidden">{short}</span>
          </button>
        ))}
      </nav>

      <div id="korean-prep">
        {tab === 'prep' ? (
          enrollment ? (
            <div className="space-y-5">
              <KoreanHanaTeacher
                academyCode={academyCode}
                profile={profile}
                accent={accent}
                soft={soft}
                onChanged={refresh}
                openInitially={hanaFirst}
              />
              <KoreanHomework
                profile={profile}
                academyCode={academyCode}
                accent={accent}
                onGoGame={goGame}
                onGoPrep={(unitId) => { setPrepUnit(unitId); refresh(); }}
                onChanged={refresh}
              />
              <KoreanWebzine
                academyCode={academyCode}
                profile={profile}
                accent={accent}
                soft={soft}
                onChanged={refresh}
                onGame={() => goGame(null)}
                initialUnitId={prepUnit}
              />
            </div>
          ) : (
            <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
              <GraduationCap className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-lg font-bold text-slate-800">{t('진단을 마치면 내 반의 웹진 교재가 열립니다.')}</p>
              <button type="button" onClick={() => setTesting(true)} className="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white" style={{ backgroundColor: accent }}>
                <Timer className="h-5 w-5" /> {t('3분 입학진단')}
              </button>
            </div>
          )
        ) : null}

        {tab === 'game' ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900"><Gamepad2 className="h-5 w-5" style={{ color: accent }} /> {t('수업 게임')}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {t('외운 카드로 4지선다·듣기 게임을 합니다. 마치면 점수·시간이 내 이력과 학원 랭킹에 자동으로 쌓입니다.')}
              </p>
            </div>
            <KoreanCourse
              academyCode={academyCode}
              academyName={academyName}
              primaryColor={accent}
              secondaryColor={soft}
              student={student}
              embedded
              initialPlayStage={gameStage}
              onGameDone={(stageId, score, minutes, wrongIds) => {
                import('@/lib/koreanStudy.js').then(({ recordGameResult }) => {
                  recordGameResult(academyCode, { stageId, score, minutes, wrongIds });
                  // 게임 점수·시간도 학원(서버)에 남겨 원장 화면의 주간 달성에 함께 잡히게 한다
                  if (enrollment?.learnerId) {
                    syncLearnerRemote({
                      action: 'study',
                      academy_code: academyCode,
                      learner_id: enrollment.learnerId,
                      learner_name: enrollment.name,
                      level: enrollment.level,
                      kind: 'game',
                      stage_id: stageId,
                      minutes,
                      check_score: score,
                    });
                  }
                  refresh();
                });
              }}
            />
          </div>
        ) : null}

        {tab === 'speak' ? (
          enrollment ? (
            <KoreanSpeakingVideo profile={profile} accent={accent} onChanged={refresh} />
          ) : (
            <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
              <Video className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-lg font-bold text-slate-800">{t('이름과 반이 정해지면 30초 영상을 남길 수 있어요.')}</p>
              <button type="button" onClick={() => setTesting(true)} className="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white" style={{ backgroundColor: accent }}>
                <Timer className="h-5 w-5" /> {t('3분 입학진단')}
              </button>
            </div>
          )
        ) : null}

        {tab === 'history' ? (
          <div className="space-y-4">
            <KoreanWeeklyPanel weekly={weekly} accent={accent} title={t('주간 학습 기록')} />
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="korean-hub-roadmap">
              <p className="text-base font-bold text-slate-900">{t('내 단계 진도')} <span className="text-[11px] font-semibold text-slate-400">초보 1~5 · 중급 1~5</span></p>
              <p className="mb-2 mt-0.5 text-[11px] text-slate-500">{t('배정된 반의 단계부터 차례로 열립니다. 잠금은 없어서 다음 단계를 미리 봐도 됩니다.')}</p>
              <KoreanStepRoadmap study={profile.study} level={enrollment?.level || 'beginner'} accent={accent} compact />
            </section>
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900"><History className="h-4 w-4" style={{ color: accent }} /> {t('최근 활동')}</p>
                {activities.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-400">{t('아직 기록이 없습니다. 오늘의 학습에서 단원 하나를 읽어 보세요.')}</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {activities.map((a) => (
                      <li key={`${a.at}-${a.unit_id || a.stage_id || a.kind}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <span className="min-w-0 truncate text-sm font-semibold text-slate-700">{t(a.label)}</span>
                        <span className="shrink-0 text-[11px] text-slate-400">{a.kind === 'game' ? t('{n}점', { n: a.score }) : a.kind === 'test' ? t('{n}점', { n: a.score }) : t('{n}분', { n: a.minutes })} · {new Date(a.at).toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" data-testid="korean-ranking">
                <p className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900"><Trophy className="h-4 w-4" style={{ color: accent }} /> {t('학원 랭킹')}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{t('웹진 이해 확인 + 게임 최고점 합산')}</p>
                {ranking?.rows?.length ? (
                  <ol className="mt-2 space-y-1">
                    {ranking.rows.slice(0, 8).map((row, i) => (
                      <li key={`${row.name}-${i}`} className={cn('flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm', row.me ? 'bg-amber-50 font-bold text-amber-800' : 'bg-slate-50 text-slate-600')}>
                        <span className="min-w-0 truncate">{i + 1}. {row.name}{row.me ? t(' (나)') : ''}</span>
                        <span className="shrink-0 font-bold">{t('{n}점', { n: row.points })}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-slate-400">{t('아직 랭킹이 없습니다. 내 점수 {n}점.', { n: profile.score })}</p>
                )}
              </section>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900"><Flame className="h-4 w-4" style={{ color: accent }} /> {t('게임 최고점')}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Object.entries(profile.study.games || {}).length ? Object.entries(profile.study.games).map(([stageId, row]) => (
                  <div key={stageId} className="rounded-lg bg-slate-50 px-3 py-2">
                    <p className="text-[11px] text-slate-400">{stageId}</p>
                    <p className="text-base font-bold text-slate-800">{t('{n}점', { n: row.best })} <span className="text-[11px] font-normal text-slate-400">{t('{n}회', { n: row.plays })}</span></p>
                  </div>
                )) : <p className="text-sm text-slate-400">{t('게임 기록이 아직 없습니다.')}</p>}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'card' ? (
          <KoreanStudentCard profile={profile} accent={accent} onChanged={refresh} />
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1"><BadgeCheck className="h-4 w-4" /> {t('이력은 이 브라우저에 저장되고, 이름을 넣으면 학원에도 함께 저장됩니다.')}</span>
        <Link to={`/a/${academyCode}/recruit`} className="font-semibold text-slate-600 underline-offset-2 hover:underline">{t('모집공고 보기')}</Link>
      </div>
    </div>
  );
}
