import React, { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Gamepad2,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Copy,
  Check,
  Loader2,
  PhoneCall,
  Trophy,
  Lock,
} from 'lucide-react';
import GameRunner from '@/components/game/GameRunner';
import PostGameReview from '@/components/student/PostGameReview';
import { gradeTrialSession, buildLevelTrialText } from '@/lib/trialQuiz';
import { gameNumberLabel } from '@/lib/gameMeta';
import { copyText } from '@/lib/parentReport';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';
import { GAME_META } from '@/lib/gameMeta';
import { buildDemoRound, demoGameList, DEMO_QUESTIONS_PER_ROUND } from '@/lib/demoTrial';
import { clearDemoSession, clearRunnerState, readDemoSession, writeDemoSession, writeDemoLast } from '@/lib/demoSession';

/**
 * DemoTrialDialog — 로그인 없는 18종 게임 1판(5문항) 체험.
 *
 * 본사 홈(#/)과 가맹점 공개 페이지(#/a/:slug)가 같은 창을 쓴다.
 * 모든 문제·채점은 로컬(lib/demoTrial)에서만 일어나므로 Firestore 쓰기가 없고,
 * GameSession·랭킹·문제 풀이 이력에 아무 것도 남기지 않는다(비용 0원).
 *
 * academy 를 넘기면 학원 브랜드 색·이름으로 그리고, 결과 화면에 '상담 신청'이 붙는다.
 */
export default function DemoTrialDialog({
  open,
  onOpenChange,
  initialLevel = '중등',
  initialGameCode = 'GAME-001',
  academyName = 'PLAYON',
  brandColor = '#4F46E5',
  showConsult = false,
  autoStart = false,
}) {
  const games = useMemo(() => demoGameList(), []);
  const primaryBg = { backgroundColor: brandColor };
  const primaryText = { color: brandColor };

  const [step, setStep] = useState('setup'); // setup | quiz | result | consult | done
  const [level, setLevel] = useState(initialLevel);
  const [gameCode, setGameCode] = useState(initialGameCode);
  const [round, setRound] = useState(null);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState(null);
  const [reviewList, setReviewList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', note: '' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  // 이어하기 저장 키 — 이번 판의 난이도·게임으로 고정한다(새 판은 startRound 에서 지운다).
  const runnerKey = round ? `demo:${round.level}:${round.gameCode}` : '';
  // 창을 닫으면 이어하기 상태도 지운다(사용자가 일부러 닫은 판을 다음에 다시 열지 않게).
  const closeDialog = () => {
    clearDemoSession();
    clearRunnerState(runnerKey);
    onOpenChange?.(false);
  };

  // 이어하기로 창을 다시 열 때는 아래 초기화(선택 화면으로 되돌리기)를 건너뛴다.
  const restoringRef = useRef(false);

  // 창을 열 때마다 항상 선택 화면에서 시작하고, 부모가 지정한 게임을 그대로 받는다.
  useEffect(() => {
    if (!open) return;
    if (restoringRef.current) {
      restoringRef.current = false;
      return;
    }
    setStep('setup');
    setLevel(LEVEL_TAGS.includes(initialLevel) ? initialLevel : '중등');
    setGameCode(games.some((g) => g.code === initialGameCode) ? initialGameCode : 'GAME-001');
    setRound(null);
    setResult(null);
    setReviewList([]);
    setCopied(false);
    setForm({ name: '', phone: '', note: '' });
    setFormError(null);
    setSubmitting(false);
    // 🃏 2026-12-26 gostop1: '▶ 바로 한 판'·게임 카드 클릭 → 선택 화면을 건너뛰고 바로 1판 시작
    if (autoStart) {
      const safeLevel = LEVEL_TAGS.includes(initialLevel) ? initialLevel : '중등';
      const safeGame = games.some((g) => g.code === initialGameCode) ? initialGameCode : 'GAME-001';
      startRound(safeLevel, safeGame);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialLevel, initialGameCode, autoStart]);

  // 새로고침 이어하기 — 저장된 체험 판이 있으면 창을 다시 열고 같은 문제로 이어 간다.
  // (뮤즈 검수 FAIL: 단어 뜻 객관식 Q2/5·20점에서 F5 하면 홈으로 돌아가 진행이 사라졌다)
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current) return;
    resumedRef.current = true;
    if (open) return;
    const saved = readDemoSession();
    if (!saved) return;
    try {
      const built = buildDemoRound({ level: saved.level, gameCode: saved.gameCode, questionIds: saved.ids });
      if (!built.questions.length) {
        clearDemoSession();
        return;
      }
      setLevel(built.level);
      setGameCode(built.gameCode);
      setRound(built);
      setStep('quiz');
      restoringRef.current = true;
      onOpenChange?.(true);
    } catch (e) {
      clearDemoSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 진행 저장 — 창이 열려 있는 동안 고른 게임·문제 목록을 남긴다(결과 화면에선 지운다).
  useEffect(() => {
    if (!open) return;
    if (step !== 'quiz' || !round?.questions?.length) return;
    writeDemoSession({
      level: round.level,
      gameCode: round.gameCode,
      ids: round.questions.map((question) => question.id),
    });
  }, [open, step, round]);

  function startRound(nextLevel = level, nextGame = gameCode) {
    // 새 판은 언제나 처음부터 — 이전 판의 이어하기 상태는 버린다.
    clearDemoSession();
    clearRunnerState(runnerKey);
    const built = buildDemoRound({ level: nextLevel, gameCode: nextGame });
    // 시작하는 판의 키도 지운다 — 예전에는 "이전 판" 키만 지워서, 같은 난이도·게임을 다시 열면
    // 지난 판의 5/5·6/6 이 그대로 열렸다(뮤즈 검수 FAIL).
    clearRunnerState(`demo:${built.level}:${built.gameCode}`);
    // '▶ 바로 한 판' 이 다음에 같은 게임을 바로 열 수 있게 마지막 플레이를 기억한다(이 브라우저에만)
    try { writeDemoLast({ level: built.level, gameCode: built.gameCode }); } catch (_) { /* noop */ }
    setLevel(built.level);
    setGameCode(built.gameCode);
    setRound(built);
    setResult(null);
    setReviewList([]);
    setRunKey((k) => k + 1);
    setStep('quiz');
  }

  function finishRound(summary) {
    // 체험이 끝났으면 이어하기 상태도 지운다(다음에 열면 새 판).
    clearDemoSession();
    clearRunnerState(runnerKey);
    const category = GAME_META[gameCode]?.category;
    setReviewList(summary.results || []);
    setResult(
      gradeTrialSession({
        correct: summary.correct,
        total: summary.total,
        level,
        gameCategory: category === '듣기' ? 'LISTENING'
          : category === '문법' ? 'GRAMMAR'
            : category === '문장' ? 'SENTENCE'
              : category === '시각' ? 'VISUAL' : 'VOCABULARY',
        elapsedSeconds: summary.duration || 0,
      })
    );
    setStep('result');
  }

  async function onCopyResult() {
    const ok = await copyText(buildLevelTrialText({ academyName, result }));
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  }

  async function submitConsult(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('학생 이름을 입력해 주세요.');
      return;
    }
    if (!/^[0-9+\-\s]{8,}$/.test(form.phone.trim())) {
      setFormError('연락 가능한 전화번호를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await base44.entities.ContactInquiry.create({
        academy_name: academyName,
        contact_name: form.name.trim(),
        phone: form.phone.trim(),
        email: '',
        student_count: '1',
        message: `[게임 체험] ${academyName} · ${form.name.trim()} · ${level} · ${GAME_META[gameCode]?.game_name} · 결과 ${result.correct}/${result.total} (${result.levelResult.label} / ${result.style.label})${form.note.trim() ? ` · ${form.note.trim()}` : ''}`,
        status: 'NEW',
      });
      setStep('done');
    } catch (err) {
      setFormError(err?.message || '상담 신청에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedGame = games.find((g) => g.code === gameCode);
  const stepTitle = step === 'setup' ? '18종 게임 체험' : `${selectedGame?.game_name || ''}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          step === 'quiz'
            ? 'max-h-[96vh] overflow-y-auto p-3 sm:max-w-3xl sm:p-4'
            : 'max-h-[94vh] overflow-y-auto p-4 sm:max-w-2xl sm:p-6'
        }
        data-testid="demo-trial-dialog"
      >
        <DialogHeader className={step === 'quiz' ? 'space-y-0.5' : undefined}>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Gamepad2 className="h-4 w-4" style={primaryText} />
            {stepTitle}
            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              <Lock className="h-2.5 w-2.5" />
              로그인 없이 · {DEMO_QUESTIONS_PER_ROUND}문항
            </span>
          </DialogTitle>
          {/* 체험 문제 화면에서는 설명을 접어 보기 C/D와 [다음 문제]가 한 화면에 들어오게 한다.
              (뮤즈 검수 FAIL: 데스크톱에서 보기 C/D·다음 버튼이 잘려 내부 스크롤이 필요했음) */}
          {step !== 'quiz' && (
            <DialogDescription className="text-xs text-slate-500">
              실제 학습 문제로 1판만 맛보는 체험 모드예요. 점수·랭킹은 저장되지 않습니다.
            </DialogDescription>
          )}
        </DialogHeader>

        {step === 'setup' && (
          <div className="space-y-5" data-testid="demo-setup">
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-500">① 교재·레벨 고르기</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {LEVEL_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLevel(tag)}
                    data-testid={`demo-level-${tag}`}
                    className={`rounded-xl border-2 px-2 py-2.5 text-center transition-colors ${
                      level === tag ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-sm font-bold text-slate-900">{tag}</span>
                    <span className="mt-0.5 block text-[10px] text-slate-500">
                      {LEVEL_META[tag]?.desc?.split(' · ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-500">② 게임 고르기 (18종)</p>
              <div className="grid grid-cols-2 gap-2">
                {games.map((g) => (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => setGameCode(g.code)}
                    data-testid={`demo-game-${g.code}`}
                    className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                      gameCode === g.code ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-xs font-bold text-slate-900">{g.game_name}</span>
                    <span className="block text-[10px] font-bold text-slate-400">{gameNumberLabel(g.code)}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button
              className="w-full"
              style={primaryBg}
              onClick={() => startRound()}
              data-testid="demo-start"
            >
              <ArrowRight className="mr-1.5 h-4 w-4" />
              {level} · {selectedGame?.game_name} {DEMO_QUESTIONS_PER_ROUND}문항 체험 시작
            </Button>
            <p className="text-center text-[11px] text-slate-400">
              체험 중 입력한 내용은 어디에도 저장되지 않아요. 학원 등록 후에는 점수·랭킹이 기록됩니다.
            </p>
          </div>
        )}

        {step === 'quiz' && round && (
          <div className="py-2">
            <GameRunner
              key={runKey}
              gameCode={round.gameCode}
              gameName={round.gameName}
              level={round.level}
              questions={round.questions}
              resumeKey={runnerKey}
              onAnswer={(question, submitted) => round.grade(question, submitted)}
              onFinish={finishRound}
              onExit={closeDialog}
              exitLabel="닫기"
              onRestart={() => startRound()}
              compact
            />
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4" data-testid="demo-result">
            <div className="rounded-2xl bg-indigo-50 p-5 text-center">
              <p className="text-xs font-semibold" style={primaryText}>
                체험 결과 · {level} · {selectedGame?.game_name}
              </p>
              <p className="mt-1 text-3xl font-bold text-slate-900" data-testid="demo-correct-count">
                {result.correct}
                <span className="text-base text-slate-400"> / {result.total}</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800">{result.levelResult.label}</p>
              <p className="mt-0.5 text-xs text-slate-500">{result.summary}</p>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">학습 성향</p>
              <p className="text-sm font-bold text-slate-900">{result.style.label}</p>
              <p className="text-xs leading-relaxed text-slate-500">{result.style.desc}</p>
              <p className="border-t border-slate-100 pt-1 text-xs text-slate-600">
                추천: <b>{result.recommend}</b>
              </p>
            </div>

            <PostGameReview reviewList={reviewList} />

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" className="flex-1" onClick={onCopyResult}>
                {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
                {copied ? '복사됨' : '결과 복사'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => startRound()}>
                <RotateCcw className="mr-1.5 h-4 w-4" />
                같은 게임 한 판 더
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => setStep('setup')}>
                <Gamepad2 className="mr-1.5 h-4 w-4" />
                다른 게임 해 보기
              </Button>
              {showConsult && (
                <Button className="flex-1" style={primaryBg} onClick={() => setStep('consult')}>
                  <PhoneCall className="mr-1.5 h-4 w-4" />
                  상담 신청
                </Button>
              )}
            </div>
          </div>
        )}

        {step === 'consult' && result && (
          <form onSubmit={submitConsult} className="space-y-3">
            <p className="text-xs leading-relaxed text-slate-500">
              {academyName}에서 {result.levelResult.label} 수준에 맞춰 상담해 드립니다.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="demo-name">학생 이름 *</Label>
              <Input
                id="demo-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="예) 박주은"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-phone">연락처 *</Label>
              <Input
                id="demo-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="010-0000-0000"
                inputMode="tel"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-note">궁금한 점 (선택)</Label>
              <Input
                id="demo-note"
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="예) 초등 5학년, 문법이 약해요"
              />
            </div>
            {formError && <p className="text-xs text-rose-600">{formError}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep('result')}>
                이전
              </Button>
              <Button type="submit" className="flex-1" style={primaryBg} disabled={submitting}>
                {submitting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                상담 신청 보내기
              </Button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">상담 신청이 접수되었습니다</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {academyName}에서 입력하신 연락처로 안내드립니다.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => onOpenChange(false)}>
              닫기
            </Button>
          </div>
        )}

        {step === 'setup' && (
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Trophy className="h-3 w-3" />
            지금까지 누적 <b className="text-slate-600">1,652문항</b> · 6개 코스 × 18종 게임에서 골라 나옵니다
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
