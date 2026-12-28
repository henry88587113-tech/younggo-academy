import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, X, RotateCcw, Trophy, AlertTriangle, Hand, Keyboard } from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import { decodeQuizPayload, rebuildRegenQuiz, fromBase64Url, itemContext } from '@/lib/worksheetQuiz';

/**
 * QuizQrPage — 시험지에 인쇄된 QR을 찍으면 열리는 '복습 게임'.
 * #/quiz-qr?d=<압축문자열>
 *
 * · 로그인·앱 설치·서버 저장 없이 링크 안의 내용만으로 동작한다(교재 유출·개인정보 걱정 없음).
 * · 문제 유형: 4지선다(mc) · 문장 배열(order) · 단어 뜻 연결(match) · 단어 완성(spell)
 */

const OPTION_LABELS = ['①', '②', '③', '④', '⑤'];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,!?;:'"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffleWithSeed(list, seed) {
  const arr = [...list];
  let s = seed || 7;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function ProgressBar({ value, total }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
      <div className="h-full rounded-full bg-slate-900 transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

function MatchGame({ item, onDone }) {
  const pairs = item.pairs || [];
  const right = useMemo(() => shuffleWithSeed(pairs.map((p, i) => ({ ko: p.ko, key: i })), pairs.length + 3), [pairs]);
  const [pickedWord, setPickedWord] = useState(null);
  const [matched, setMatched] = useState([]); // [{enIndex, rightKey}]
  const [wrongKey, setWrongKey] = useState(null);

  const isMatched = (enIndex) => matched.some((m) => m.enIndex === enIndex);
  const rightMatched = (key) => matched.some((m) => m.rightKey === key);

  const tapMeaning = (entry) => {
    if (pickedWord == null || rightMatched(entry.key)) return;
    const ok = pairs[pickedWord].ko === entry.ko;
    if (ok) {
      const next = [...matched, { enIndex: pickedWord, rightKey: entry.key }];
      setMatched(next);
      setPickedWord(null);
      setWrongKey(null);
      if (next.length === pairs.length) setTimeout(() => onDone(true), 420);
    } else {
      setWrongKey(entry.key);
      setTimeout(() => setWrongKey(null), 480);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-[12.5px] text-slate-500">단어를 누른 뒤 알맞은 뜻을 누르세요.</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          {pairs.map((p, i) => (
            <button
              key={`${p.en}-${i}`}
              type="button"
              disabled={isMatched(i)}
              onClick={() => setPickedWord(i)}
              className={[
                'w-full rounded-xl border px-2.5 py-3 text-left text-[13px] font-bold transition-all',
                isMatched(i)
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : pickedWord === i
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300',
              ].join(' ')}
            >
              {p.en}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          {right.map((entry) => (
            <button
              key={`${entry.ko}-${entry.key}`}
              type="button"
              disabled={rightMatched(entry.key)}
              onClick={() => tapMeaning(entry)}
              className={[
                'w-full rounded-xl border px-2.5 py-3 text-left text-[12.5px] font-semibold transition-all',
                rightMatched(entry.key)
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : wrongKey === entry.key
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
              ].join(' ')}
            >
              {entry.ko}
            </button>
          ))}
        </div>
      </div>
      <p className="text-center text-[11.5px] font-semibold text-slate-400">
        {matched.length} / {pairs.length} 연결 완료
      </p>
    </div>
  );
}

function OrderGame({ item, checked, onCheck }) {
  const [picked, setPicked] = useState([]);
  const pool = item.words || [];
  const remaining = pool.map((w, i) => ({ w, i })).filter((x) => !picked.includes(x.i));

  const toggle = (i) => {
    if (checked) return;
    setPicked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
  };

  return (
    <div className="space-y-3">
      <div className="min-h-[56px] rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-2.5">
        {picked.length === 0 ? (
          <p className="py-2 text-center text-[12px] text-slate-400">아래 단어를 순서대로 눌러 문장을 만드세요</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {picked.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => toggle(i)}
                className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[13px] font-semibold text-white"
              >
                {pool[i]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {remaining.map(({ w, i }) => (
          <button
            key={`${w}-${i}`}
            type="button"
            onClick={() => toggle(i)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-semibold text-slate-700 hover:border-slate-400"
          >
            {w}
          </button>
        ))}
      </div>
      {!checked ? (
        <button
          type="button"
          disabled={picked.length !== pool.length}
          onClick={() => onCheck(normalize(picked.map((i) => pool[i]).join(' ')) === normalize(item.answer))}
          className="w-full rounded-xl bg-slate-900 py-3 text-[13px] font-bold text-white disabled:bg-slate-300"
        >
          정답 확인
        </button>
      ) : null}
    </div>
  );
}

function SpellGame({ item, checked, onCheck }) {
  const [value, setValue] = useState('');
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
        <p className={`font-mono font-bold tracking-[2px] text-slate-900 ${(item.hint || '').length > 16 ? 'text-[16px]' : 'text-[22px]'}`}>{item.hint}</p>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
        <Keyboard className="h-4 w-4 text-slate-400" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={checked}
          placeholder="영어 단어를 입력하세요"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="w-full bg-transparent py-3 text-[15px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-300"
        />
      </div>
      {!checked ? (
        <button
          type="button"
          disabled={!value.trim()}
          onClick={() => onCheck(normalize(value) === normalize(item.answer))}
          className="w-full rounded-xl bg-slate-900 py-3 text-[13px] font-bold text-white disabled:bg-slate-300"
        >
          정답 확인
        </button>
      ) : null}
    </div>
  );
}

export default function QuizQrPage() {
  const [params] = useSearchParams();
  // 해시 라우터(#/quiz-qr?d=...)에서 search 가 비어 오는 경우가 있어 hash 에서도 직접 읽는다.
  const payload = useMemo(() => {
    const fromParams = params.get('d');
    if (fromParams) return fromParams;
    if (typeof window === 'undefined') return '';
    const hit = String(window.location.hash || '').match(/[?&]d=([^&]+)/);
    return hit ? decodeURIComponent(hit[1]) : '';
  }, [params]);

  const quiz = useMemo(() => {
    try {
      // 링크의 d= 값은 압축(base64url) 문자열이다 — 먼저 풀고, 그다음 해석한다.
      const plain = payload.startsWith('Q1|') || payload.startsWith('R1|') ? payload : fromBase64Url(payload);
      const data = decodeQuizPayload(plain);
      if (!data) return null;
      if (data.kind === 'items') return { title: data.title, items: data.items };
      const items = rebuildRegenQuiz(data);
      return { title: data.title, items };
    } catch {
      return null;
    }
  }, [payload]);

  const items = quiz?.items || [];
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const item = items[index];

  const submit = (ok) => {
    if (checked) return;
    setChecked(true);
    setCorrect(ok);
    if (ok) setScore((s) => s + 1);
  };

  const next = () => {
    if (index + 1 >= items.length) {
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setChecked(false);
    setCorrect(false);
  };

  const restart = () => {
    setIndex(0);
    setChecked(false);
    setCorrect(false);
    setScore(0);
    setFinished(false);
  };

  if (!payload || !quiz || !items.length) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
          <p className="mt-3 text-[15px] font-bold text-slate-900">퀴즈를 열 수 없어요</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">
            시험지에 인쇄된 QR을 다시 찍어 주세요. 링크가 잘렸거나 오래된 주소일 수 있습니다.
          </p>
          <Link to="/" className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-[12.5px] font-bold text-white">
            <ArrowLeft className="h-4 w-4" /> PLAYON 홈으로
          </Link>
        </div>
      </div>
    );
  }

  const total = items.length;

  return (
    <div className="min-h-screen bg-slate-50 pb-10 text-slate-900 antialiased break-keep">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-bold text-slate-900">{quiz.title || '오늘의 복습 퀴즈'}</p>
            <p className="text-[10.5px] text-slate-400">PLAYON 복습 게임 · 로그인 없이</p>
          </div>
          <div className="flex items-center gap-1.5">
            <BgmToggle size="sm" />
            <div className="flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white">
              <Trophy className="h-3.5 w-3.5" /> {score}
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-xl px-4 pb-2">
          <ProgressBar value={finished ? total : index} total={total} />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        {finished ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-3xl">
              {score === total ? '🏆' : score >= total * 0.7 ? '🎉' : '💪'}
            </div>
            <p className="mt-3 text-[18px] font-extrabold text-slate-900">
              {total}문항 중 {score}개 정답
            </p>
            <p className="mt-1 text-[13px] font-semibold text-slate-500">
              {Math.round((score / total) * 100)}점 · {score === total ? '완벽해요!' : score >= total * 0.7 ? '아주 잘했어요!' : '한 번 더 풀어 볼까요?'}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={restart}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-[13px] font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" /> 다시 풀기
              </button>
              <Link
                to="/"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-3 text-[13px] font-bold text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" /> PLAYON 홈으로
              </Link>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
              점수는 이 화면에만 표시됩니다. 선생님께 보여 드리려면 이 화면을 캡처해 주세요.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-500 ring-1 ring-inset ring-slate-200">
                {item.typeLabel || '문제'}
              </span>
              <span className="text-[11.5px] font-bold text-slate-400">
                {index + 1} / {total}
              </span>
            </div>

            <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              {(() => {
                const full = String(item.passage || '');
                const shown = full && full.length <= 420 ? full : itemContext(item);
                if (!shown) return null;
                return (
                  <div className="mb-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12.5px] leading-relaxed text-slate-600">
                    {shown.replace(/\[\[([^\]:·]{1,6})[:·]([^\]]+)\]\]/g, (_m, label, word) => `${label} ${word}`)}
                  </div>
                );
              })()}
              <p className="whitespace-pre-line text-[14.5px] font-bold leading-relaxed text-slate-900">
                {item.prompt}
              </p>

              {item.kind === 'match' ? (
                <div className="mt-3">
                  <MatchGame
                    key={index}
                    item={item}
                    onDone={() => { submit(true); }}
                  />
                </div>
              ) : null}

              {item.kind === 'order' ? (
                <div className="mt-3">
                  <OrderGame key={index} item={item} checked={checked} onCheck={submit} />
                </div>
              ) : null}

              {item.kind === 'spell' ? (
                <div className="mt-3">
                  <SpellGame key={index} item={item} checked={checked} onCheck={submit} />
                </div>
              ) : null}

              {item.kind === 'mc' ? (
                <div className="mt-3 space-y-1.5">
                  {(item.options || []).map((option, i) => {
                    const isAnswer = i === item.answerIndex;
                    return (
                      <button
                        key={`${option}-${i}`}
                        type="button"
                        disabled={checked}
                        onClick={() => submit(isAnswer)}
                        className={[
                          'flex w-full items-start gap-2 rounded-xl border px-3 py-3 text-left text-[13px] font-semibold transition-colors',
                          checked && isAnswer
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : checked
                              ? 'border-slate-200 bg-slate-50 text-slate-400'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400',
                        ].join(' ')}
                      >
                        <span className="mt-[1px] text-[12px] font-bold text-slate-400">{OPTION_LABELS[i] || i + 1}</span>
                        <span className="min-w-0 flex-1">{option}</span>
                        {checked && isAnswer ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {checked ? (
                <div
                  className={[
                    'mt-3 rounded-xl p-3 text-[12px] leading-relaxed',
                    correct ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800',
                  ].join(' ')}
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    {correct ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                    {correct ? '정답이에요!' : '아쉬워요'}
                  </p>
                  {!correct && item.kind !== 'match' ? (
                    <p className="mt-1 font-semibold">
                      정답: {item.kind === 'order' || item.kind === 'spell' ? item.answer : item.options?.[item.answerIndex]}
                    </p>
                  ) : null}
                  {item.explanation ? <p className="mt-1 text-slate-600">{item.explanation}</p> : null}
                  <button
                    type="button"
                    onClick={next}
                    className="mt-2.5 w-full rounded-lg bg-slate-900 py-2.5 text-[12.5px] font-bold text-white"
                  >
                    {index + 1 >= total ? '결과 보기' : '다음 문제'}
                  </button>
                </div>
              ) : null}

              {item.kind === 'match' ? (
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <Hand className="h-3.5 w-3.5" /> 다 연결하면 자동으로 넘어갑니다
                </p>
              ) : null}
            </div>
          </>
        )}

        <div className="mt-6 flex items-center justify-center gap-1.5 opacity-60">
          <PlayonLogo size={18} compact />
          <span className="text-[10.5px] font-semibold text-slate-400">PLAYON</span>
        </div>
      </main>
    </div>
  );
}
