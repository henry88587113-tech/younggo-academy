import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Swords, CheckCircle2, XCircle, Trophy, Users, Send } from 'lucide-react';
import {
  CLASS_BATTLE_POLL_MS, joinClassBattleRoom, getClassBattleRoom, submitClassBattleAnswer,
  finishClassBattlePlayer, rankBattlePlayers, normalizeBattleCode, getBattlePid,
} from '@/lib/classBattle.js';
import { loadLearner } from '@/lib/koreanCourse.js';
import { loadEnrollment, syncLearnerRemote, recordBattleResult } from '@/lib/koreanStudy.js';
import { detectKoreanLang } from '@/lib/koreanI18n.jsx';
import {
  BATTLE_FLAGS, defaultFlag, playerFlag, flagName, saveSavedFlag,
} from '@/lib/battleFlags.js';
import { trackLiveActivity } from '@/lib/liveActivityTracker';

/**
 * ClassBattleJoin — 학생 입장 화면 (#/battle/j/:code)
 *
 * 로그인 없이 이름만 넣고 들어온다. 방 문서 1건을 1.5초마다 읽어
 *  ① 대기실 인원  ② 시작 신호  ③ 내 진행도 를 따라간다.
 * 점수는 방 문서에 쌓이고, 끝나면 이 기기가 자기 학습 이력에 'battle' 기록을 남긴다(한국어 방).
 */
const OPTION_LABELS = ['①', '②', '③', '④'];

export default function ClassBattleJoin() {
  const { code: rawCode } = useParams();
  const code = normalizeBattleCode(rawCode);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState('');
  const [flag, setFlag] = useState('');
  const [moreFlags, setMoreFlags] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [saved, setSaved] = useState(false);
  const pidRef = useRef(getBattlePid());
  const learnerRef = useRef({ id: '', name: '' });
  const answeredRef = useRef(-1);

  const me = useMemo(() => (room?.players || []).find((p) => p.pid === pidRef.current) || null, [room]);

  useEffect(() => {
    const learner = loadLearner();
    learnerRef.current = learner;
    const enrollment = learner.name ? null : loadEnrollment('koreanclick');
    setName(learner.name || enrollment?.name || '');
    // 국적 국기 — 이 기기에서 마지막에 고른 국기 → 지금 화면 언어의 국기
    setFlag(defaultFlag(detectKoreanLang()));
  }, []);

  const refresh = useCallback(async () => {
    const fresh = await getClassBattleRoom(code).catch(() => null);
    if (!fresh) {
      setNotFound(true);
      setRoom(null);
    } else {
      setNotFound(false);
      setRoom(fresh);
    }
    setLoading(false);
    return fresh;
  }, [code]);

  useEffect(() => {
    if (!code) {
      setNotFound(true);
      setLoading(false);
      return undefined;
    }
    refresh();
    const timer = setInterval(refresh, CLASS_BATTLE_POLL_MS);
    return () => clearInterval(timer);
  }, [code, refresh]);

  async function onJoin(e) {
    e?.preventDefault?.();
    const clean = name.trim();
    if (!clean) {
      setError('이름을 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await joinClassBattleRoom(code, { name: clean, learnerId: learnerRef.current.id, flag });
      if (res?.error === 'not_found') setError('방을 찾을 수 없습니다. 링크를 다시 확인해 주세요.');
      else if (res?.error === 'already_started') setError('이미 시작한 대결입니다. 선생님께 다시 링크를 받아 주세요.');
      else if (res?.error === 'full') setError('방이 가득 찼습니다(40명).');
      else {
        setJoined(true);
        if (flag) saveSavedFlag(flag);
        if (res?.room) setRoom(res.room);
      }
    } catch (err) {
      setError(err?.message || '입장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  const currentIndex = me ? Math.min(Number(me.index) || 0, (room?.questions || []).length - 1) : 0;
  const question = room?.questions?.[currentIndex] || null;
  const total = room?.questions?.length || room?.question_count || 0;
  const finished = !!me?.finished_ms;
  const isPlaying = room?.status === 'playing';
  const isFinished = room?.status === 'finished';

  // 👥 관제탑 「실제 사람 실시간 활동」 — 반 대결이 끝나고 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
  useEffect(() => {
    if (isFinished) { try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ } }
  }, [isFinished]);

  // 문제가 바뀌면 내 선택을 비운다
  useEffect(() => {
    if (answeredRef.current !== currentIndex) {
      setPicked(null);
      setFeedback(null);
    }
  }, [currentIndex]);

  async function pickOption(optionText) {
    if (busy || !question || !me || picked) return;
    const correct = optionText === question.answer;
    const nextScore = (Number(me.score) || 0) + (correct ? (Number(room.score_per_answer) || 100) : 0);
    const nextCorrect = (Number(me.correct) || 0) + (correct ? 1 : 0);
    const nextIndex = Math.min(Number(me.index) + 1, total);
    setPicked(optionText);
    setFeedback(correct ? 'correct' : 'wrong');
    answeredRef.current = currentIndex;
    setBusy(true);
    try {
      await submitClassBattleAnswer(code, me.pid, {
        qIndex: currentIndex,
        correct: nextCorrect,
        score: nextScore,
        choice: optionText,
        lastCorrect: correct,
      });
      if (nextIndex >= total) {
        await finishClassBattlePlayer(code, me.pid);
        answeredRef.current = -2; // 완주 화면으로
      }
      const fresh = await getClassBattleRoom(code);
      if (fresh) setRoom(fresh);
    } catch (e) {
      setError('답을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  /* 완주 — 내 학습 이력에 남긴다(한국어 방만, 하루 1문서에 합산된다) */
  useEffect(() => {
    if (!finished || saved || !room || !me) return;
    setSaved(true);
    if (room.track !== 'korean' || !room.academy_code) return;
    const percent = total ? Math.round(((Number(me.correct) || 0) / total) * 100) : 0;
    // 이 기기의 내 기록(성장·랭킹 카드)에도 바로 반영한다.
    recordBattleResult(room.academy_code, { unitId: room.unit_id, score: percent });
    syncLearnerRemote({
      action: 'study',
      academy_code: room.academy_code,
      learner_id: learnerRef.current.id,
      learner_name: me.name || learnerRef.current.name,
      level: room.level,
      kind: 'battle',
      unit_id: room.unit_id,
      minutes: 3,
      check_score: percent,
    });
  }, [finished, saved, room, me, total]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center text-white">
        <Swords className="h-8 w-8 text-slate-500" />
        <h1 className="text-xl font-bold">방을 찾을 수 없습니다</h1>
        <p className="text-sm text-slate-400">링크가 만료되었거나 방이 닫혔어요. 선생님께 새 링크를 받아 주세요.</p>
      </div>
    );
  }

  const accent = room.accent || '#4F46E5';
  const ranked = rankBattlePlayers(room.players);
  const myRank = ranked.find((p) => p.pid === me?.pid)?.rank || 0;

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white">
      <div className="mx-auto max-w-md">
        <header className="mb-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: accent }}>{room.academy_name}</p>
          <h1 className="mt-1 text-lg font-bold">{room.unit_title}</h1>
          <p className="mt-0.5 text-[11px] text-slate-400">방 코드 {room.code} · 문제 {total}개 · 로그인 없이 참여</p>
        </header>

        {/* 아직 입장 전 */}
        {!joined && !me && (
          <form onSubmit={onJoin} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            {room.status !== 'waiting' ? (
              <p className="text-center text-sm text-slate-300">
                이미 시작한 대결입니다.<br />선생님께 새 방 링크를 받아 주세요.
              </p>
            ) : (
              <>
                <label className="text-xs font-bold text-slate-300" htmlFor="battle-name">내 이름</label>
                <input
                  id="battle-name"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 16))}
                  placeholder="예) 리나"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base text-white outline-none focus:border-indigo-400"
                  data-testid="battle-name-input"
                />
                <p className="mt-1 text-[11px] text-slate-500">선생님이 이름을 알아볼 수 있게 적어 주세요. 개인정보는 받지 않습니다.</p>

                {/* 국적 국기 — 중계화면·순위표에 이름 앞에 함께 보인다 */}
                <p className="mt-3 text-xs font-bold text-slate-300">내 국기 <span className="font-normal text-slate-500">(중계화면에 이름 앞에 표시 · 선택)</span></p>
                <div className="mt-1.5 grid grid-cols-6 gap-1" data-testid="battle-flag-picker">
                  {BATTLE_FLAGS.slice(0, moreFlags ? BATTLE_FLAGS.length : 12).map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setFlag(item.flag)}
                      title={item.name}
                      aria-pressed={flag === item.flag}
                      data-testid={`battle-flag-${item.code}`}
                      className={`flex h-9 items-center justify-center rounded-lg border text-lg transition ${
                        flag === item.flag
                          ? 'border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-300'
                          : 'border-slate-700 bg-slate-950 hover:border-slate-500'
                      }`}
                    >
                      {item.flag}
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <p className="text-[10.5px] text-slate-500" data-testid="battle-flag-selected">{flag ? `${flag} ${BATTLE_FLAGS.find((f) => f.flag === flag)?.name || ''}` : '국기를 고르지 않으면 이름만 보입니다'}</p>
                  <button type="button" onClick={() => setMoreFlags((v) => !v)} className="text-[10.5px] font-bold text-slate-400 underline underline-offset-2">
                    {moreFlags ? '접기' : `다른 나라 (${BATTLE_FLAGS.length - 12})`}
                  </button>
                </div>
                {error && <p className="mt-2 text-[12px] font-semibold text-rose-400">{error}</p>}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-base font-bold text-white disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                  data-testid="battle-join-button"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} 들어가기
                </button>
                <p className="mt-2 text-center text-[11px] text-slate-500">
                  <Users className="mr-1 inline h-3 w-3" /> 지금 {ranked.length}명 입장
                </p>
              </>
            )}
          </form>
        )}

        {/* 대기실 */}
        {me && room.status === 'waiting' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center" data-testid="battle-waiting">
            <Loader2 className="mx-auto h-6 w-6 animate-spin" style={{ color: accent }} />
            <p className="mt-2 text-base font-bold">선생님이 시작하기를 기다리는 중…</p>
            <p className="mt-1 text-[12px] text-slate-400">{flagName(me)}님 입장 완료 · 지금 {ranked.length}명</p>
            <ul className="mt-3 space-y-1 text-left text-[12px] text-slate-300">
              {ranked.map((p) => (
                <li key={p.pid} className="flex items-center gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-500">{p.rank}</span>
                  <span className="flex-1 truncate"><span data-testid={`battle-wait-flag-${p.pid}`}>{playerFlag(p)}</span> {p.name}</span>
                  {p.pid === me.pid && <span className="text-[10px] font-bold" style={{ color: accent }}>나</span>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-slate-500">화면을 닫지 마세요. 시작하면 바로 문제가 나옵니다.</p>
          </div>
        )}

        {/* 문제 풀이 */}
        {me && isPlaying && !finished && question && (
          <div className="space-y-3" data-testid="battle-question">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>문제 <b className="text-white">{currentIndex + 1}</b> / {total}</span>
              <span>{me.score}점 · {myRank}위</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full transition-all" style={{ width: `${Math.round(((currentIndex) / Math.max(1, total)) * 100)}%`, backgroundColor: accent }} />
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-lg font-bold leading-snug">{question.q}</p>
              <div className="mt-4 space-y-2">
                {question.options.map((opt, i) => {
                  const isPicked = picked === opt;
                  const isAnswer = picked && opt === question.answer;
                  const wrongPick = isPicked && opt !== question.answer;
                  return (
                    <button
                      key={`${question.id}-${i}`}
                      type="button"
                      onClick={() => pickOption(opt)}
                      disabled={!!picked}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-base font-semibold transition-colors ${
                        isAnswer
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : wrongPick
                            ? 'border-rose-400 bg-rose-500/15 text-rose-200'
                            : 'border-slate-700 bg-slate-950 text-slate-100 hover:border-slate-500'
                      }`}
                      data-testid={`battle-option-${i}`}
                    >
                      <span className="text-slate-400">{OPTION_LABELS[i] || i + 1}</span>
                      <span className="flex-1">{opt}</span>
                      {isAnswer ? <CheckCircle2 className="h-4 w-4" /> : wrongPick ? <XCircle className="h-4 w-4" /> : null}
                    </button>
                  );
                })}
              </div>
              {feedback === 'correct' && <p className="mt-3 text-sm font-bold text-emerald-300">정답! +{room.score_per_answer || 100}점</p>}
              {feedback === 'wrong' && <p className="mt-3 text-sm font-bold text-rose-300">아쉬워요 — 정답: {question.answer}</p>}
            </div>
            <p className="text-center text-[11px] text-slate-500">답을 고르면 바로 다음 문제가 나옵니다.</p>
          </div>
        )}

        {/* 완주 */}
        {me && finished && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center" data-testid="battle-finished">
            <Trophy className="mx-auto h-8 w-8" style={{ color: accent }} />
            <p className="mt-2 text-lg font-bold">완주! {me.score}점</p>
            <p className="mt-1 text-[12px] text-slate-400">{me.correct}문제 정답 · 현재 {myRank}위</p>
            {isFinished ? (
              <>
                <p className="mt-3 text-sm font-bold text-amber-300">최종 결과</p>
                <ul className="mt-2 space-y-1 text-left text-[12px]">
                  {ranked.slice(0, 5).map((p) => (
                    <li key={p.pid} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${p.pid === me.pid ? 'bg-slate-800' : 'bg-slate-950/60'}`}>
                      <span className="w-5 text-center font-bold" style={{ color: p.rank <= 3 ? accent : '#64748B' }}>
                        {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : p.rank}
                      </span>
                      <span className="flex-1 truncate">{playerFlag(p)} {p.name}</span>
                      <span className="font-bold">{p.score}점</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-3 text-[12px] text-slate-400">친구들이 끝낼 때까지 기다려 주세요. 결과는 중계화면에 나옵니다.</p>
            )}
            <p className="mt-3 text-[11px]" style={{ color: `${accent}CC` }}>
              {room.track === 'korean' ? '이 점수는 내 학습 이력(주 3회/60분·게임 기록)에 저장됩니다.' : '이 점수는 방 기록에 남습니다.'}
            </p>
          </div>
        )}

        {/* 방장이 끝낸 뒤 */}
        {me && isFinished && !finished && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
            <p className="text-sm font-bold">대결이 끝났습니다.</p>
            <p className="mt-1 text-[12px] text-slate-400">수고했어요! 결과는 선생님 화면에 있습니다.</p>
          </div>
        )}

        <p className="mt-6 text-center text-[10px] text-slate-600">PLAYON · 수업 대결방</p>
      </div>
    </div>
  );
}
