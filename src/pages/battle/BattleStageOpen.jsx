import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, MonitorPlay, Search, ShieldCheck, Swords, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CLASS_BATTLE_CODE_LENGTH, getClassBattleRoom, normalizeBattleCode } from '@/lib/classBattle.js';

/**
 * BattleStageOpen — 방 코드로 수업 대결방 중계화면·학생 입장 화면을 바로 여는 입구 (#/battle)
 *
 * 2026-12-17 성헌님 요청([#37354]) — 본사(#/hq, #/hq/korean)·원장 화면 어디서든
 * [⚔️ 수업 대결방 / 중계화면]에 한 번에 들어갈 수 있게 한다.
 *
 *  · 원장·강사는 자기 학원 방을 #/academy/battle 에서 연다(학원별 격리).
 *  · 본사·강사·줌 공유 담당자는 이미 열린 방의 6자리 코드만 넣으면
 *    같은 16:9 챔피언십 골드 중계화면(#/battle/s/코드)을 바로 띄운다.
 *  · 코드 형식만 확인하고 방의 학원 정보는 열지 않는다(중계화면이 격리를 다시 확인한다).
 */
export default function BattleStageOpen() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState('');
  const [message, setMessage] = useState('');

  const clean = normalizeBattleCode(code);
  const ready = clean.length === CLASS_BATTLE_CODE_LENGTH;

  const findRoom = async () => {
    if (!ready || checking) return null;
    setChecking('중계화면을 여는 중…');
    setMessage('');
    const room = await getClassBattleRoom(clean).catch(() => null);
    if (!room) {
      setChecking('');
      setMessage('그 코드의 방이 없습니다. 방이 닫혔거나 코드가 다릅니다. 원장 화면에서 방 코드를 다시 확인해 주세요.');
      return null;
    }
    return room;
  };

  const openStage = async () => {
    const room = await findRoom();
    if (!room) return;
    navigate(`/battle/s/${clean}`);
  };

  const openJoin = async () => {
    const room = await findRoom();
    if (!room) return;
    navigate(`/battle/j/${clean}`);
  };

  return (
    <div className="po-navy relative min-h-screen overflow-hidden px-5 py-10 text-slate-100">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_50%_-10%,rgba(246,222,148,0.16),transparent_66%)]" />
      <div className="pointer-events-none absolute inset-0 po-grid opacity-40" />

      <div className="relative mx-auto max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-200/70 hover:text-amber-100">
          ← PLAYON 홈
        </Link>

        <div className="po-gold mt-4 p-6 sm:p-8">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.32em] po-gold-text">
            <Swords className="h-3.5 w-3.5" /> PLAYON CHAMPIONSHIP
          </p>
          <h1 className="mt-2 text-[26px] font-black leading-tight text-white sm:text-[32px]">
            수업 대결방 · 16:9 중계화면
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
            방 코드 6자리를 넣으면 배틀링고 챔피언십 골드 16:9 중계화면이 바로 열립니다.
            줌에서는 이 화면을 열고 <b className="text-amber-100">[화면 공유]</b>만 하면 됩니다.
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Input
              value={code}
              onChange={(e) => {
                setCode(normalizeBattleCode(e.target.value));
                setMessage('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') openStage();
              }}
              placeholder="방 코드 (예: QGEJBB)"
              maxLength={CLASS_BATTLE_CODE_LENGTH}
              className="h-12 flex-1 border-amber-200/30 bg-black/40 font-mono text-lg font-black uppercase tracking-[0.3em] text-amber-100 placeholder:tracking-normal placeholder:text-slate-500"
              data-testid="battle-open-code"
              aria-label="방 코드"
            />
            <Button
              type="button"
              onClick={openStage}
              disabled={!ready || !!checking}
              className="h-12 bg-gradient-to-r from-amber-300 to-amber-500 px-5 text-[14px] font-black text-[#231803] hover:from-amber-200 hover:to-amber-400"
              data-testid="battle-open-stage"
            >
              {checking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <MonitorPlay className="mr-1.5 h-4 w-4" />}
              중계화면 열기
            </Button>
          </div>

          {message && (
            <p className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-200" data-testid="battle-open-message">
              {message}
            </p>
          )}

          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={openJoin}
              disabled={!ready || !!checking}
              className="po-gold-soft flex items-center justify-between px-3.5 py-3 text-left transition hover:border-amber-200/45 disabled:opacity-45"
            >
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4 text-amber-200" />
                <span>
                  <span className="block text-[12.5px] font-bold text-white">학생 입장 화면 열기</span>
                  <span className="block text-[10.5px] text-slate-400">이름만 넣고 들어가는 화면을 미리 볼 때</span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-amber-200/60" />
            </button>
            <Link
              to="/academy/battle"
              className="po-gold-soft flex items-center justify-between px-3.5 py-3 text-left transition hover:border-amber-200/45"
            >
              <span className="flex items-center gap-2">
                <Search className="h-4 w-4 text-amber-200" />
                <span>
                  <span className="block text-[12.5px] font-bold text-white">새 수업 대결방 열기</span>
                  <span className="block text-[10.5px] text-slate-400">원장·강사 화면에서 오늘 단원으로 1클릭</span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-amber-200/60" />
            </Link>
          </div>

          <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
            방·학생·문제는 학원별로 격리됩니다. 다른 학원 원장 화면을 쓰는 브라우저에서는 그 학원 방의 중계화면이 열리지 않습니다.
          </p>
        </div>
      </div>
    </div>
  );
}
