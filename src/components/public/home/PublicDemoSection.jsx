import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  SpellCheck2,
  TextCursorInput,
  ListOrdered,
  PenLine,
  MousePointerClick,
  Image as ImageIcon,
  Headphones,
  Gamepad2,
  PlayCircle,
  Play,
  Lock,
  Layers,
  Timer,
  Search,
  BookOpen,
  Repeat,
  TrendingUp,
  FileText,
  Mic,
  Zap,
  ChevronDown,
  ChevronUp,
  Star,
} from 'lucide-react';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';
import { GAME_META } from '@/lib/gameMeta';
import { demoGameList, DEMO_QUESTIONS_PER_ROUND } from '@/lib/demoTrial';
import { gameNumberLabel } from '@/lib/gameMeta';
import {
  quickDemoPick,
  onQuickDemoLaunch,
  DEMO_RECOMMENDED_CODES,
  DEMO_RECOMMEND_REASON,
} from '@/lib/demoLaunch';
import DemoTrialDialog from '@/components/public/DemoTrialDialog';

const GAME_ICON = {
  'GAME-001': Keyboard,
  'GAME-002': SpellCheck2,
  'GAME-003': TextCursorInput,
  'GAME-004': ListOrdered,
  'GAME-005': PenLine,
  'GAME-006': MousePointerClick,
  'GAME-007': ImageIcon,
  'GAME-008': Layers,
  'GAME-009': Headphones,
  'GAME-010': Timer,
  'GAME-011': Search,
  'GAME-012': BookOpen,
  'GAME-013': Repeat,
  'GAME-014': ListOrdered,
  'GAME-015': TrendingUp,
  'GAME-016': FileText,
  'GAME-017': Mic,
  'GAME-018': Zap,
};

const CATEGORY_TONE = {
  어휘: 'bg-indigo-50 text-indigo-600',
  문법: 'bg-violet-50 text-violet-600',
  문장: 'bg-sky-50 text-sky-600',
  시각: 'bg-emerald-50 text-emerald-600',
  듣기: 'bg-amber-50 text-amber-600',
  말하기: 'bg-rose-50 text-rose-600',
};

/**
 * PublicDemoSection — 본사 홈(#/)의 "로그인 없는 18종 게임 체험" 구간.
 *
 * 🃏 2026-12-26 gostop1 (뮤즈 총검수 P0):
 *  · 18종 카드가 한꺼번에 쏟아져 선택 마비 → 맨 위에 큰 '▶ 바로 한 판' 하나 +
 *    추천 TOP 3 + '18종 전체 보기' 접기로 1초 만에 고르게 정리(18종 모두 접근 100% 유지).
 *  · '무료로 바로 플레이'(히어로) · 카드 클릭 → 선택 화면 없이 바로 5문항 시작.
 *    '▶ 바로 한 판' 은 마지막으로 한 게임(이 브라우저 기억) → 없으면 추천 첫 게임.
 *
 * 게임 카드를 누르면 lib/demoTrial 이 문제 은행에서 5문항을 골라
 * 브라우저 안에서만 1판을 진행한다. Firestore 읽기·쓰기 0회 → 비용 0원,
 * GameSession·QuestionResult·랭킹에는 아무 것도 남지 않는다.
 */
export default function PublicDemoSection({ defaultLevel = '중등' }) {
  const rounds = useMemo(() => demoGameList(), []);
  const [level, setLevel] = useState(defaultLevel);
  const [open, setOpen] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [picked, setPicked] = useState({ level: defaultLevel, gameCode: 'GAME-006' });
  const [showAll, setShowAll] = useState(false);

  const byCode = useMemo(() => {
    const map = {};
    rounds.forEach((g) => { map[g.code] = g; });
    return map;
  }, [rounds]);

  const recommended = useMemo(
    () => DEMO_RECOMMENDED_CODES.map((code) => byCode[code]).filter(Boolean),
    [byCode],
  );
  const rest = useMemo(
    () => rounds.filter((g) => !DEMO_RECOMMENDED_CODES.includes(g.code)),
    [rounds],
  );

  /** 카드 클릭 · 빠른 시작 → 선택 화면 건너뛰고 바로 1판(5문항) 시작 */
  const launch = useCallback((gameCode, nextLevel = level) => {
    setPicked({ level: nextLevel, gameCode });
    setAutoStart(true);
    setOpen(true);
  }, [level]);

  /** '▶ 바로 한 판' — 마지막 플레이 게임(없으면 추천 첫 게임)을 곧바로 시작 */
  const quickLaunch = useCallback(() => {
    const pick = quickDemoPick(level);
    setPicked({ level: pick.level, gameCode: pick.gameCode });
    setAutoStart(true);
    setOpen(true);
  }, [level]);

  // 🎯 홈 히어로의 '무료로 바로 플레이' → 스크롤 대신 여기서 바로 1판 시작
  useEffect(() => onQuickDemoLaunch(() => quickLaunch()), [quickLaunch]);

  const quick = quickDemoPick(level);
  const quickGame = byCode[quick.gameCode];
  const quickName = quickGame?.game_name || GAME_META[quick.gameCode]?.game_name || quick.gameCode;

  function card(g, featured = false) {
    const Icon = GAME_ICON[g.code] || Gamepad2;
    return (
      <button
        key={g.code}
        type="button"
        onClick={() => launch(g.code)}
        data-testid={`public-demo-card-${g.code}`}
        className={`group flex flex-col rounded-2xl border bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md ${
          featured ? 'border-indigo-200 ring-1 ring-indigo-100' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${CATEGORY_TONE[g.category] || 'bg-slate-100 text-slate-600'}`}>
            <Icon className="h-4 w-4" />
          </span>
          <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">{gameNumberLabel(g.code)}</span>
        </div>
        <h3 className={`mt-3 font-bold text-slate-900 ${featured ? 'text-base' : 'text-sm'}`}>{g.game_name}</h3>
        <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">{g.description}</p>
        {featured && DEMO_RECOMMEND_REASON[g.code] && (
          <p className="mt-1.5 text-[11px] font-semibold text-indigo-600">{DEMO_RECOMMEND_REASON[g.code]}</p>
        )}
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
          <PlayCircle className="h-3.5 w-3.5" />
          누르면 바로 {DEMO_QUESTIONS_PER_ROUND}문항 시작
        </span>
      </button>
    );
  }

  return (
    <section id="public-demo" className="break-keep border-y border-slate-100 bg-slate-50/70 py-14 sm:py-16" data-testid="public-demo-section">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
            <Gamepad2 className="h-3.5 w-3.5" />
            18종 게임 · 로그인 없이 바로
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            게임 하나를 누르면 <span className="text-indigo-600">{DEMO_QUESTIONS_PER_ROUND}문항</span>이 바로 시작됩니다
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
            학원에서 쓰는 교재·레벨을 고르면 그 교재의 실제 문제로 1판을 맛볼 수 있어요.
            가입도, 카드 등록도 필요 없습니다.
          </p>
        </div>

        {/* 🃏 첫 화면 불빛 1개 — '▶ 바로 한 판' 큰 버튼 하나 (고민 없이 누르면 시작) */}
        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={quickLaunch}
            data-testid="public-demo-quick"
            className="flex w-full max-w-xl items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Play className="ml-0.5 h-5 w-5" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-lg font-extrabold leading-tight">바로 한 판</span>
              <span className="mt-0.5 block truncate text-xs font-semibold text-white/85">
                {quick.fromLast ? '지난번 게임: ' : '추천: '}{quickName} · {quick.level} · {DEMO_QUESTIONS_PER_ROUND}문항
              </span>
            </span>
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            눌러서 1초 만에 시작 — {quick.fromLast ? '마지막으로 한 게임을 이어서' : '가장 쉬운 추천 게임으로'} 바로 갑니다
          </p>
        </div>

        {/* 레벨·교재 선택 — 추천 카드·전체 카드·바로 한 판(처음)에 쓰임 */}
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {LEVEL_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setLevel(tag)}
              data-testid={`public-demo-level-${tag}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                level === tag
                  ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {LEVEL_META[tag]?.label || tag}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          {LEVEL_META[level]?.desc || ''} · 고른 교재의 문제만 나옵니다
        </p>

        {/* ⭐ 추천 TOP 3 — 처음이면 이 3개부터 */}
        <div className="mt-8" data-testid="public-demo-recommended">
          <div className="mb-3 flex items-center justify-center gap-1.5 text-sm font-extrabold text-slate-800">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            추천 TOP 3 — 처음이면 이 3개부터
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {recommended.map((g) => card(g, true))}
          </div>
        </div>

        {/* 18종 전체 — 접어 두어 처음 부담만 줄임 (펼치면 나머지 15종 모두 접근) */}
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            data-testid="public-demo-toggle"
            aria-expanded={showAll}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
          >
            {showAll ? (
              <>
                <ChevronUp className="h-4 w-4" />
                18종 전체 접기
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                18종 게임 전체 보기 ({rest.length}개 더)
              </>
            )}
          </button>
        </div>

        {showAll && (
          <div className="mt-5" data-testid="public-demo-all">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {rest.map((g) => card(g))}
            </div>
          </div>
        )}

        <p className="mt-5 flex flex-wrap items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
          <Lock className="h-3 w-3" />
          체험은 내 브라우저 안에서만 돌아갑니다 — 점수·랭킹·학습 이력에 저장되지 않고, 서버 비용도 0원입니다.
        </p>
      </div>

      <DemoTrialDialog
        open={open}
        onOpenChange={setOpen}
        initialLevel={picked.level}
        initialGameCode={picked.gameCode}
        autoStart={autoStart}
        academyName="PLAYON"
      />
    </section>
  );
}
