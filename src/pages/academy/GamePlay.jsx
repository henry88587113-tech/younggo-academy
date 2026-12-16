import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle, FolderOpen, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { question_list } from '@/lib/academyQuestions';
import { LEVEL_GROUPS, LEVEL_META, levelGameCounts } from '@/data/questionBank';
import GameRunner from '@/components/game/GameRunner';
import { GAME_META } from '@/lib/gameMeta';
import { isAnswerAccepted } from '@/lib/answerCheck';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { getQuestionSet, listQuestionSets, setItemCount } from '@/lib/questionSets';
import { buildGameQuestions, gameSupportsSet } from '@/lib/questionSetBuild';

/**
 * GamePlay (원장님 미리보기)
 * 학원 관리자 게임관리에서 18종 게임을 레벨별로 미리 플레이한다.
 * 원장님 계정에는 학습 세션을 만들지 않고, 문제의 정답으로 즉시 채점한다.
 *
 * 2026-12-16: 문제 소스를 고를 수 있다.
 *   · 기본 문제        — 플레이온 문제은행(1,652문항)에서 그 레벨 문항
 *   · 우리 학원 문제   — `#/academy/question-upload` 에서 올린 세트
 *   ?set=<세트 id> 로 들어오면 그 세트로 바로 시작한다. (문제 업로드 화면의 '게임으로 열기')
 */
export default function GamePlay() {
  const { gameCode } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetSetId = params.get('set') || '';
  const { academy_id } = useCurrentAcademy();

  const [level, setLevel] = useState('');
  const [questions, setQuestions] = useState([]);
  const [sets, setSets] = useState([]);
  const [loadingSets, setLoadingSets] = useState(false);
  const [activeSet, setActiveSet] = useState(null);
  // ?set= 링크로 들어오면 첫 렌더부터 '우리 학원 문제' — 기본 문제 로드가 세트 문제를 덮어쓰지 않게
  const [source, setSource] = useState(presetSetId ? 'set' : 'bank'); // bank | set
  const gameName = GAME_META[gameCode]?.game_name || gameCode;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);
  const supportsSet = gameSupportsSet(gameCode);

  /* 학원이 올린 문제 세트 목록 */
  useEffect(() => {
    if (!academy_id) return;
    let alive = true;
    setLoadingSets(true);
    (async () => {
      const rows = await listQuestionSets(academy_id);
      if (!alive) return;
      setSets(rows);
      setLoadingSets(false);
    })();
    return () => { alive = false; };
  }, [academy_id]);

  const startWithSet = useCallback((set) => {
    const built = buildGameQuestions(set.items || [], gameCode);
    setActiveSet(set);
    setLevel(set.level_tag || '');
    setQuestions(built.questions);
    setError(built.questions.length ? null : built.reason);
  }, [gameCode]);

  /* ?set= 으로 들어오면 그 세트로 바로 시작 */
  useEffect(() => {
    if (!presetSetId) return undefined;
    let alive = true;
    setSource('set');
    (async () => {
      const set = await getQuestionSet(presetSetId, academy_id);
      if (!alive) return;
      if (!set) {
        setError('그 문제 세트를 찾지 못했어요. 문제 업로드 화면에서 다시 열어 주세요.');
        return;
      }
      startWithSet(set);
    })();
    return () => { alive = false; };
  }, [presetSetId, academy_id, startWithSet]);

  const load = useCallback(async () => {
    if (!level) return;
    setLoading(true);
    setError(null);
    const res = await question_list({ game_code: gameCode, status: 'ACTIVE', level_tag: level, page_size: 40 });
    if (!res?.success) {
      setError(res?.error_message || '문제를 불러오지 못했습니다.');
      setLoading(false);
      return;
    }
    // 원장님 미리보기는 정답이 필요하므로 서버가 돌려준 문제를 그대로 사용한다.
    const list = (res.data.questions || []).filter((q) => q.id);
    setQuestions(list.slice(0, 10));
    setLoading(false);
  }, [gameCode, level]);

  useEffect(() => {
    if (source === 'set' || presetSetId) return;
    load();
  }, [load, nonce, source, presetSetId]);

  const onAnswer = useCallback(async (question, answer) => {
    const isCorrect = isAnswerAccepted(answer, {
      answer: question.answer,
      acceptedAnswers: question.extra_data?.accepted_answers || [],
      questionType: question.question_type,
    });
    return { is_correct: isCorrect, correct_answer: question.answer, explanation: question.explanation };
  }, []);

  const backToPick = () => {
    setActiveSet(null);
    setQuestions([]);
    setLevel('');
    setError(null);
    if (presetSetId) navigate(`/academy/games/play/${gameCode}`, { replace: true });
  };

  const setCounts = useMemo(() => sets.map((set) => ({ set, usable: buildGameQuestions(set.items || [], gameCode).usable })), [sets, gameCode]);


  if (!activeSet && !level) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('/academy/games')}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임관리
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">게임 미리보기</h1>
          <p className="text-sm text-slate-500 mt-1">
            <span className="font-mono text-xs">{gameCode}</span> · 문제 소스를 고르면 학생 화면과 같은 게임이 시작됩니다.
          </p>
        </div>

        {/* 문제 소스 */}
        <div className="flex flex-wrap gap-2" data-testid="gameplay-source-tabs">
          <button
            type="button"
            onClick={() => setSource('bank')}
            className={`rounded-xl border-2 px-3.5 py-2 text-sm font-bold ${source === 'bank' ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-600'}`}
          >
            기본 문제
            <span className="ml-1 text-[10px] font-medium text-slate-400">문제은행 1,652문항</span>
          </button>
          <button
            type="button"
            onClick={() => setSource('set')}
            disabled={!supportsSet}
            className={`rounded-xl border-2 px-3.5 py-2 text-sm font-bold ${source === 'set' ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'} ${supportsSet ? '' : 'opacity-40'}`}
            data-testid="gameplay-source-set"
          >
            우리 학원 업로드 문제
            <span className="ml-1 text-[10px] font-medium text-slate-400">{sets.length}세트</span>
          </button>
        </div>

        {source === 'set' ? (
          <div className="space-y-2.5">
            {!supportsSet && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                이 게임은 그림 카드 자료가 필요해 업로드 문제로는 낼 수 없어요. 기본 문제로 진행해 주세요.
              </p>
            )}
            {loadingSets && <p className="text-sm text-slate-400">불러오는 중…</p>}
            {!loadingSets && sets.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <FolderOpen className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">아직 올린 문제 세트가 없어요</p>
                <p className="mt-1 text-xs text-slate-500">‘문제 업로드’에서 학원 문제를 올리면 여기에서 바로 고를 수 있어요.</p>
                <Button className="mt-3" size="sm" onClick={() => navigate('/academy/question-upload')}>문제 업로드로 가기</Button>
              </div>
            )}
            {setCounts.map(({ set, usable }) => (
              <button
                key={set.id}
                type="button"
                onClick={() => startWithSet(set)}
                disabled={!supportsSet || usable === 0}
                className="w-full rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-50"
                data-testid={`gameplay-set-${set.id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-base font-bold text-slate-900">{set.title}</span>
                  <span className="shrink-0 text-[11px] font-semibold text-emerald-700">{usable}문항 출제 가능</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{set.level_tag} · 전체 {setItemCount(set)}문항</p>
              </button>
            ))}
            {sets.length > 0 && (
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <Link2 className="h-3 w-3" /> 세트를 고치면 게임에 바로 반영돼요. (문제 업로드 → 불러오기 → 수정 저장)
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {LEVEL_GROUPS.map((group) => (
              <div key={group.key} className="space-y-2.5">
                <p className="text-xs font-bold text-slate-500">{group.title}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {group.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setLevel(tag)}
                      className="text-left rounded-2xl border-2 border-slate-200 bg-white p-5 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold text-slate-900">{tag}</span>
                        <span className="text-[10px] font-semibold text-indigo-600">
                          {levelGameCounts()[tag]?.[gameCode] || 0}문제
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{LEVEL_META[tag].desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error || questions.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <AlertCircle className="w-12 h-12 mx-auto text-red-400" />
        <h2 className="text-xl font-bold text-slate-900">플레이할 문제가 없습니다</h2>
        <p className="text-sm text-slate-500">{error || `${level} 레벨 문제가 아직 없습니다.`}</p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/academy/games')}>게임관리로</Button>
          <Button onClick={() => (activeSet ? backToPick() : setLevel(''))}>다시 고르기</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/academy/games')}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임관리
        </button>
        <div className="flex items-center gap-2">
          {activeSet && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              우리 학원 문제 · {activeSet.title}
            </span>
          )}
          <button type="button" onClick={() => (activeSet ? backToPick() : setLevel(''))} className="text-xs font-medium text-indigo-600">
            {activeSet ? '다른 세트' : '레벨 변경'}
          </button>
        </div>
      </div>
      <GameRunner
        key={`${activeSet?.id || level}-${nonce}`}
        gameCode={gameCode}
        gameName={gameName}
        level={activeSet?.level_tag || level}
        questions={questions}
        onAnswer={onAnswer}
        onExit={() => navigate('/academy/games')}
        exitLabel="게임관리"
        onRestart={() => setNonce((n) => n + 1)}
      />
    </div>
  );
}
