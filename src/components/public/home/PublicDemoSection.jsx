import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';
import { demoGameList, DEMO_QUESTIONS_PER_ROUND } from '@/lib/demoTrial';
import { gameNumberLabel } from '@/lib/gameMeta';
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
};

/**
 * PublicDemoSection — 본사 홈(#/)의 "로그인 없는 18종 게임 체험" 구간.
 *
 * 게임 카드를 누르면 lib/demoTrial 이 문제 은행에서 5문항을 골라
 * 브라우저 안에서만 1판을 진행한다. Firestore 읽기·쓰기 0회 → 비용 0원,
 * GameSession·QuestionResult·랭킹에는 아무 것도 남지 않는다.
 */
export default function PublicDemoSection({ defaultLevel = '중등' }) {
  const rounds = useMemo(() => demoGameList(), []);
  const [level, setLevel] = useState(defaultLevel);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState({ level: defaultLevel, gameCode: 'GAME-001' });

  function launch(gameCode, nextLevel = level) {
    setPicked({ level: nextLevel, gameCode });
    setOpen(true);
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

        {/* 레벨·교재 선택 */}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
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

        <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {rounds.map((g) => {
            const Icon = GAME_ICON[g.code] || Gamepad2;
            return (
              <button
                key={g.code}
                type="button"
                onClick={() => launch(g.code)}
                data-testid={`public-demo-card-${g.code}`}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${CATEGORY_TONE[g.category] || 'bg-slate-100 text-slate-600'}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">{gameNumberLabel(g.code)}</span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">{g.game_name}</h3>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">{g.description}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
                  <PlayCircle className="h-3.5 w-3.5" />
                  {level} {DEMO_QUESTIONS_PER_ROUND}문항 체험
                </span>
              </button>
            );
          })}
        </div>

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
        academyName="PLAYON"
      />
    </section>
  );
}
