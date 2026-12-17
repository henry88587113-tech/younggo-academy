import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Swords, Loader2, Copy, Check, Play, Square, Trash2, QrCode, MonitorPlay, Users, ExternalLink, RefreshCw, Sparkles,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { qrSvg } from '@/lib/qrEncode.js';
import {
  battleJoinUrl, battleStageUrl, closeClassBattle, createClassBattleRoom, endClassBattle,
  getClassBattleRoom, listMyAcademyBattleRooms, purgeStaleBattleRooms,
  rankBattlePlayers, startClassBattle, allBattlePlayersFinished,
} from '@/lib/classBattle.js';
import {
  battleKoreanUnits, buildEnglishBattleQuestions, buildKoreanBattleQuestions, BATTLE_LEVELS,
} from '@/lib/classBattleQuestions.js';
import { playerFlag } from '@/lib/battleFlags.js';

/**
 * ClassBattleLauncher — 오늘 배운 단원으로 1클릭 수업 대결방 열기
 *
 * 원장·강사가 단원(한국어) 또는 레벨(영어)을 고르고 버튼 한 번만 누르면
 *   ① 학생 입장 링크 + QR   ② Zoom 화면 공유용 16:9 중계화면 링크
 * 가 함께 뜬다. 방·학생·문제는 학원별로 격리된다(목록은 내 학원 것만 조회).
 *
 * 사용
 *   <ClassBattleLauncher track="korean" />              // #/academy/korean
 *   <ClassBattleLauncher track="english" compact />     // 영어 가맹점(게임관리 등)
 *   <ClassBattleLauncher allowTrackSwitch />            // #/academy/battle
 */

const STATUS_LABEL = {
  waiting: { label: '대기 중', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  playing: { label: '진행 중', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  finished: { label: '종료', className: 'bg-slate-100 text-slate-500 border-slate-200' },
};

const OWNER_CACHE_KEY = 'playon_battle_owner_v1';

function cacheOwner(academy) {
  try {
    localStorage.setItem(OWNER_CACHE_KEY, JSON.stringify(academy));
  } catch (e) {
    /* 저장 실패는 무시 */
  }
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return false;
  }
}

function timeLabel(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return '';
  }
}

export default function ClassBattleLauncher({ track: initialTrack = 'korean', allowTrackSwitch = false, compact = false }) {
  const { academy_id, academy_code, academy_name, primary_color, academy_role } = useCurrentAcademy();
  const { toast } = useToast();
  const accent = primary_color || '#4F46E5';

  const [track, setTrack] = useState(initialTrack === 'english' ? 'english' : 'korean');
  const [level, setLevel] = useState('beginner');
  const [englishLevel, setEnglishLevel] = useState('중등');
  const [unitId, setUnitId] = useState('');
  const [creating, setCreating] = useState(false);
  const [room, setRoom] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const timerRef = useRef(null);

  const units = useMemo(() => battleKoreanUnits(level), [level]);
  const selectedUnit = units.find((u) => u.id === unitId) || units[0] || null;

  const questionCount = useMemo(() => {
    if (track === 'korean') {
      return selectedUnit ? buildKoreanBattleQuestions(selectedUnit.id, { count: 10, seed: 1 }).length : 0;
    }
    return buildEnglishBattleQuestions(englishLevel, { count: 10, seed: 1 }).length;
  }, [track, selectedUnit, englishLevel]);

  useEffect(() => {
    if (track === 'korean' && units.length && !units.some((u) => u.id === unitId)) {
      setUnitId(units[0].id);
    }
  }, [track, units, unitId]);

  const loadRooms = useCallback(async () => {
    if (!academy_id) return;
    const list = await listMyAcademyBattleRooms(academy_id, 6);
    setRooms(list);
  }, [academy_id]);

  useEffect(() => {
    if (!academy_id) return;
    cacheOwner({ academy_id, academy_code, academy_name });
    loadRooms();
  }, [academy_id, academy_code, academy_name, loadRooms]);

  /* 방이 열려 있으면 2초마다 한 번만 읽어 인원·상태를 새로 고친다(읽기 1건/2초) */
  useEffect(() => {
    if (!room?.code) return undefined;
    let alive = true;
    const tick = async () => {
      const fresh = await getClassBattleRoom(room.code).catch(() => null);
      if (!alive) return;
      if (fresh) setRoom(fresh);
    };
    timerRef.current = setInterval(tick, 2000);
    return () => {
      alive = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [room?.code]);

  async function openRoom() {
    if (creating) return;
    if (!academy_id) {
      toast({ variant: 'destructive', title: '학원 정보를 불러오지 못했습니다.', description: '원장 화면에서 다시 시도해 주세요.' });
      return;
    }
    setCreating(true);
    try {
      await purgeStaleBattleRooms(academy_id);
      const seed = Date.now() % 2147483647;
      const questions = track === 'korean'
        ? buildKoreanBattleQuestions(selectedUnit?.id, { count: 10, seed })
        : buildEnglishBattleQuestions(englishLevel, { count: 10, seed });
      if (questions.length < 3) throw new Error('이 단원에서 문제를 만들지 못했습니다. 다른 단원을 골라 주세요.');
      const created = await createClassBattleRoom({
        academyId: academy_id,
        academyCode: academy_code,
        academyName: academy_name,
        accent,
        track: track === 'english' ? 'english' : 'korean',
        unitId: track === 'korean' ? selectedUnit?.id : `level:${englishLevel}`,
        unitTitle: track === 'korean'
          ? `${selectedUnit?.step || `${selectedUnit?.no || ''}단원`} · ${selectedUnit?.title || '오늘 수업'}`.trim()
          : `${englishLevel} 문제 대결`,
        level: track === 'korean' ? level : englishLevel,
        questions,
        hostName: academy_name ? `${academy_name} 선생님` : '선생님',
      });
      setRoom(created);
      await loadRooms();
      toast({ title: '수업 대결방이 열렸습니다!', description: `방 코드 ${created.code} · 학생에게 입장 링크를 보내세요.` });
      // 방장은 진행자다 — 참가자로 들어가지 않는다(학생 수에 섞이지 않게).
    } catch (e) {
      toast({ variant: 'destructive', title: '방을 열지 못했습니다.', description: e?.message || '잠시 뒤 다시 시도해 주세요.' });
    } finally {
      setCreating(false);
    }
  }

  /* 전원 완주하면 방장이 [게임 끝내기]를 누르지 않아도 우승 화면으로 넘어간다(한 번만) */
  const autoEndedRef = useRef('');
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (!allBattlePlayersFinished(room)) return;
    if (autoEndedRef.current === room.code) return;
    autoEndedRef.current = room.code;
    endClassBattle(room.code)
      .then(() => getClassBattleRoom(room.code))
      .then((fresh) => {
        if (fresh) setRoom(fresh);
        loadRooms();
      })
      .catch(() => {
        /* 자동 종료가 실패해도 방장이 직접 끝낼 수 있다 */
      });
  }, [room, loadRooms]);

  async function onCopy(kind, text) {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(kind);
      setTimeout(() => setCopied(''), 1800);
    } else {
      toast({ variant: 'destructive', title: '복사하지 못했습니다. 링크를 길게 눌러 복사해 주세요.', description: text });
    }
  }

  async function onStart() {
    if (!room || busy) return;
    setBusy(true);
    try {
      await startClassBattle(room.code);
      const fresh = await getClassBattleRoom(room.code);
      setRoom(fresh);
      await loadRooms();
    } finally {
      setBusy(false);
    }
  }

  async function onEnd() {
    if (!room || busy) return;
    setBusy(true);
    try {
      await endClassBattle(room.code);
      const fresh = await getClassBattleRoom(room.code);
      setRoom(fresh);
      await loadRooms();
    } finally {
      setBusy(false);
    }
  }

  async function onClose() {
    if (!room || busy) return;
    setBusy(true);
    try {
      await closeClassBattle(room.code);
      setRoom(null);
      await loadRooms();
      toast({ title: '방을 닫았습니다.', description: '학생 링크와 중계화면 링크도 함께 만료됩니다.' });
    } finally {
      setBusy(false);
    }
  }

  const isTeacher = academy_role === 'TEACHER';
  const players = room ? rankBattlePlayers(room.players) : [];
  const joinUrl = room ? battleJoinUrl(room.code) : '';
  const stageUrl = room ? battleStageUrl(room.code) : '';

  return (
    <Card data-testid="class-battle-launcher">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: `${accent}14`, color: accent }}>
              <Swords className="h-3.5 w-3.5" /> 수업 대결방 · 1클릭
            </p>
            <h2 className="mt-2 text-lg font-bold text-slate-900">오늘 배운 단원으로 바로 대결</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              단원(또는 레벨)을 고르고 버튼 한 번이면 <b className="text-slate-700">학생 입장 링크·QR</b>과{' '}
              <b className="text-slate-700">16:9 실시간 중계화면</b>이 함께 열립니다.
            </p>
          </div>
          {allowTrackSwitch && (
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTrack('korean')}
                className={`rounded-md px-3 py-1.5 ${track === 'korean' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                한국어 단원
              </button>
              <button
                type="button"
                onClick={() => setTrack('english')}
                className={`rounded-md px-3 py-1.5 ${track === 'english' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                영어 레벨
              </button>
            </div>
          )}
        </div>

        {/* 단원/레벨 고르기 */}
        {track === 'korean' ? (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              {[{ id: 'beginner', label: '🌱 초급반 · 초보 1~5' }, { id: 'intermediate', label: '🚀 중급반 · 중급 1~5' }].map((lv) => (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setLevel(lv.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                    level === lv.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {lv.label}
                </button>
              ))}
            </div>
            <select
              value={selectedUnit?.id || ''}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-700"
              data-testid="battle-unit-select"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.step} · {u.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {BATTLE_LEVELS.map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => setEnglishLevel(lv.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                  englishLevel === lv.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-400">
            문제 <b className="text-slate-600">{questionCount}개</b> · 학생은 로그인 없이 이름만 넣고 들어옵니다 · 점수는 학습 이력에 자동 저장
          </p>
          <Button onClick={openRoom} disabled={creating} style={{ backgroundColor: accent }} data-testid="battle-open-button">
            {creating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Swords className="mr-1.5 h-4 w-4" />}
            이 단원으로 수업 대결방 열기
          </Button>
        </div>

        {/* 열린 방 */}
        {room && (
          <div className="rounded-2xl border-2 p-4" style={{ borderColor: `${accent}55`, backgroundColor: `${accent}08` }} data-testid="battle-room-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  {room.unit_title}
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${(STATUS_LABEL[room.status] || STATUS_LABEL.waiting).className}`}>
                    {(STATUS_LABEL[room.status] || STATUS_LABEL.waiting).label}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  방 코드 <b className="font-mono text-sm tracking-widest text-slate-800" data-testid="battle-room-code">{room.code}</b>
                  {' · '}입장 {players.length}명 · 문제 {room.question_count}개
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => onCopy('join', joinUrl)}>
                  {copied === 'join' ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />} 학생 링크
                </Button>
                <Button size="sm" variant="outline" onClick={() => onCopy('stage', stageUrl)}>
                  {copied === 'stage' ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />} 중계 링크
                </Button>
                <a
                  href={stageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MonitorPlay className="h-3.5 w-3.5" /> 중계화면 열기 <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="space-y-2">
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">학생 입장 링크</p>
                  <p className="break-all text-[11px] text-slate-600" data-testid="battle-join-url">{joinUrl}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">16:9 중계화면 (Zoom 화면 공유)</p>
                  <p className="break-all text-[11px] text-slate-600" data-testid="battle-stage-url">{stageUrl}</p>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
                <div
                  className="h-[120px] w-[120px]"
                  data-testid="battle-qr"
                  dangerouslySetInnerHTML={{ __html: qrSvg(joinUrl, { size: 120 }) }}
                />
                <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500"><QrCode className="h-3 w-3" /> 휴대폰으로 스캔</p>
              </div>
            </div>

            {/* 학생 명단·진행 */}
            <div className="mt-3 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2 text-[11px] font-bold text-slate-500">
                <Users className="h-3.5 w-3.5" /> 학생 {players.length}명 · 실시간
                <RefreshCw className="ml-auto h-3 w-3 animate-spin text-slate-300" />
              </div>
              {players.length === 0 ? (
                <p className="px-3 py-4 text-center text-[12px] text-slate-400">
                  아직 들어온 학생이 없습니다. 위 링크나 QR을 학생에게 보내 주세요.
                </p>
              ) : (
                <ul className="divide-y divide-slate-50">
                  {players.slice(0, 8).map((p) => (
                    <li key={p.pid} className="flex items-center gap-2 px-3 py-1.5 text-[12px]">
                      <span className="w-5 text-center font-bold text-slate-400">{p.rank}</span>
                      <span className="flex-1 truncate font-semibold text-slate-700">{playerFlag(p) ? `${playerFlag(p)} ` : ''}{p.name}</span>
                      <span className="text-slate-400">{p.index}/{room.question_count}</span>
                      <span className="w-12 text-right font-bold" style={{ color: accent }}>{p.score}점</span>
                      <span className="w-10 text-right text-[10px] text-slate-400">{p.finished_ms ? '완주' : '진행'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {room.status === 'waiting' && (
                <Button size="sm" onClick={onStart} disabled={busy || players.length < 1} style={{ backgroundColor: accent }}>
                  <Play className="mr-1 h-3.5 w-3.5" /> 대결 시작
                </Button>
              )}
              {room.status === 'playing' && (
                <Button size="sm" onClick={onEnd} disabled={busy}>
                  <Square className="mr-1 h-3.5 w-3.5" /> 게임 끝내기 (우승 화면)
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={onClose} disabled={busy} className="text-rose-600">
                <Trash2 className="mr-1 h-3.5 w-3.5" /> 방 닫기
              </Button>
              {!isTeacher && room.status === 'waiting' && players.length < 1 && (
                <span className="self-center text-[11px] text-slate-400">학생이 1명 이상 들어와야 시작할 수 있어요.</span>
              )}
            </div>
          </div>
        )}

        {/* 최근 방 */}
        {rooms.length > 0 && (
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <p className="text-[11px] font-bold text-slate-500">우리 학원 최근 방 <span className="font-normal text-slate-400">(다른 학원 방은 보이지 않습니다)</span></p>
            <ul className="mt-2 space-y-1.5">
              {rooms.map((r) => (
                <li key={r.code} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-[11px]">
                  <span className="font-mono font-bold tracking-wider text-slate-700">{r.code}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-600">{r.unit_title}</span>
                  <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${(STATUS_LABEL[r.status] || STATUS_LABEL.waiting).className}`}>
                    {(STATUS_LABEL[r.status] || STATUS_LABEL.waiting).label}
                  </span>
                  <span className="text-slate-400">{(r.players || []).filter((p) => !p.left).length}명</span>
                  <span className="text-slate-300">{timeLabel(r.created_ms)}</span>
                  <button
                    type="button"
                    onClick={() => setRoom(r)}
                    className="rounded-md border border-slate-200 px-2 py-0.5 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    열기
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-400">
          <Sparkles className="mr-1 inline h-3 w-3" />
          학생이 문제를 풀면 중계화면의 순위표·진행도가 1초 안에 움직이고, 끝나면 1~3등 팡파레가 울립니다.
          {compact ? '' : ' 점수는 그 학생의 학습 이력(주 3회/60분·게임 기록)에 함께 쌓입니다.'}
          {' '}방 코드를 아는 사람만 들어올 수 있고, 방은 학원별로 격리됩니다.
        </p>
      </CardContent>
    </Card>
  );
}
