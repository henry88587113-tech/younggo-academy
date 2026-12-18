import React from 'react';
import { Volume2 } from 'lucide-react';
import { HANGUL_VOWELS, jamoTable } from '@/data/koreanWebzine.js';
import { speakKorean } from '@/lib/koreanSpeech.js';
import { cn } from '@/lib/utils';

/**
 * KoreanCards — 참고 이미지 그대로의 파스텔 카드 판 (웹진 본문 조각들)
 *
 * 성헌님이 보내 주신 4장(자연&날씨 20단어 · 쉬운 한국어 51문장 · 한글 자모 결합표 · 일상 장소 20단어)의
 * 디자인을 그대로 옮겼다.
 *   · 둥근 모서리 파스텔 카드 · 왼쪽 위 번호 배지 · 큰 이모지 그림
 *   · 큰 한글 + 작은 로마자 발음 + 색 알약 뜻 태그
 *   · 카드를 누르면 한국어 발음이 즉시 재생
 *
 * 이 파일은 웹진(KoreanWebzine)만 쓴다. 값은 src/data/koreanWebzine.js 의 blocks.
 */

const TONES = {
  mint: { bg: '#F2FBF6', border: '#CBEBD9', badge: '#2F7A5A', pill: '#DCF3E7', pillText: '#1F6B4C' },
  sky: { bg: '#F1F8FF', border: '#CFE4F8', badge: '#2563A8', pill: '#DCEBFA', pillText: '#1D4E80' },
  rose: { bg: '#FFF4F8', border: '#F7D3E1', badge: '#B23A6B', pill: '#FBE0EA', pillText: '#8E2C55' },
  amber: { bg: '#FFFAEE', border: '#F6E3B8', badge: '#9A6A12', pill: '#FBEDD0', pillText: '#7A5310' },
  violet: { bg: '#F7F4FF', border: '#DDD4F7', badge: '#5B44A8', pill: '#E8E1FB', pillText: '#463383' },
  slate: { bg: '#F8FAFC', border: '#E2E8F0', badge: '#475569', pill: '#E9EEF5', pillText: '#334155' },
};

/** 기사 사이에 끼는 카드 판 머리 — 웹진처럼 제목 + 한 줄 안내 */
function BoardHead({ title, desc, accent }) {
  if (!title && !desc) return null;
  return (
    <div className="mb-2">
      {title ? (
        <h2 className="text-base font-bold text-slate-900" data-no-i18n={/^[^A-Za-z]*$/.test(title) ? undefined : undefined}>
          <span className="mr-1.5 inline-block h-3.5 w-1.5 rounded-full align-middle" style={{ backgroundColor: accent }} />
          {title}
        </h2>
      ) : null}
      {desc ? <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{desc}</p> : null}
    </div>
  );
}

function NumberBadge({ no, color }) {
  return (
    <span
      className="absolute left-1 top-1 flex h-[15px] min-w-[15px] items-center justify-center rounded-full px-[3px] text-[9px] font-black leading-none text-white"
      style={{ backgroundColor: color }}
    >
      {no}
    </span>
  );
}

/** ① 단어 카드 판 — 자연&날씨 / 일상 장소 / 첫 단어 / 숫자 */
export function WordBoard({ block, accent, testId = 'korean-word-card' }) {
  const tone = TONES[block.tone] || TONES.mint;
  const items = block.items || [];
  return (
    <section data-testid={testId} data-count={items.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5" data-testid="korean-word-grid">
        {items.map((item, i) => (
          <button
            key={`${item.ko}-${i}`}
            type="button"
            onClick={() => speakKorean(item.tts || item.ko)}
            title={`${item.ko} — ${item.en || ''}`}
            data-testid={`${testId}-${i + 1}`}
            className="group relative flex min-h-[92px] flex-col items-center justify-center rounded-2xl border px-1.5 pb-2 pt-3.5 text-center shadow-[0_1px_0_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
            style={{ backgroundColor: tone.bg, borderColor: tone.border }}
          >
            <NumberBadge no={item.no || i + 1} color={tone.badge} />
            <span className="text-[24px] leading-none" aria-hidden>{item.emoji || '🟢'}</span>
            <span className="mt-1 text-[15px] font-extrabold leading-tight text-slate-900" data-no-i18n>{item.ko}</span>
            <span className="text-[10px] font-semibold leading-tight text-slate-500">{item.rom}</span>
            <span
              className="mt-1 max-w-full truncate rounded-full px-1.5 py-[1px] text-[9.5px] font-bold"
              style={{ backgroundColor: tone.pill, color: tone.pillText }}
            >
              {item.tag}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** ② 문장 카드 판 — 쉬운 한국어 51문장 / 의견 표현 / 실전 표현 */
export function SentenceBoard({ block, accent, testId = 'korean-sentence-card' }) {
  const items = block.items || [];
  const tones = ['rose', 'amber', 'sky', 'mint', 'violet', 'slate'];
  return (
    <section data-testid={testId} data-count={items.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item, i) => {
          const tone = TONES[tones[i % tones.length]];
          return (
            <button
              key={`${item.ko}-${i}`}
              type="button"
              onClick={() => speakKorean(item.ko)}
              className="flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition hover:shadow-sm active:scale-[0.995]"
              style={{ backgroundColor: tone.bg, borderColor: tone.border }}
              data-testid={`${testId}-${i + 1}`}
            >
              <span
                className="flex h-[17px] min-w-[17px] shrink-0 items-center justify-center rounded-full px-1 text-[9.5px] font-black text-white"
                style={{ backgroundColor: tone.badge }}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-extrabold leading-tight text-slate-900" data-no-i18n>{item.ko}</span>
                <span className="block truncate text-[10px] font-semibold leading-tight text-slate-500">{item.rom}</span>
                <span className="block truncate text-[10px] leading-tight text-slate-500">{item.en}</span>
              </span>
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** ③ 동사 카드 판 — 기본형 + 현재·과거·미래 */
export function VerbBoard({ block, accent, testId = 'korean-verb-card' }) {
  const tone = TONES.violet;
  const items = block.items || [];
  return (
    <section data-testid={testId} data-count={items.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
        {items.map((item, i) => (
          <div
            key={item.ko}
            className="relative rounded-2xl border p-2.5 pl-3"
            style={{ backgroundColor: tone.bg, borderColor: tone.border }}
            data-testid={`${testId}-${i + 1}`}
          >
            <NumberBadge no={i + 1} color={tone.badge} />
            <button type="button" onClick={() => speakKorean(item.ko)} className="ml-3 flex items-baseline gap-1.5 text-left">
              <span className="text-[15.5px] font-extrabold text-slate-900" data-no-i18n>{item.ko}</span>
              <span className="text-[10px] font-semibold text-slate-500">{item.rom}</span>
              <Volume2 className="h-3 w-3 text-slate-400" />
            </button>
            <p className="mt-0.5 ml-3 text-[10.5px] text-slate-500">{item.en}</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1">
              {[
                ['현재', item.forms?.present],
                ['과거', item.forms?.past],
                ['미래', item.forms?.future],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white/80 px-1 py-1 text-center">
                  <p className="text-[8.5px] font-bold tracking-wider text-slate-400">{label}</p>
                  <p className="truncate text-[11px] font-bold text-slate-700" data-no-i18n>{value}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** ④ 시제 비교표 — 기본형 / 현재 / 과거 / 미래 */
export function TenseBoard({ block, accent, testId = 'korean-tense-board' }) {
  const items = block.items || [];
  return (
    <section data-testid={testId} data-count={items.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="grid grid-cols-4 bg-slate-50 text-[10.5px] font-bold text-slate-500">
          <div className="px-2 py-1.5">기본형</div>
          <div className="px-2 py-1.5 text-center text-sky-700">현재</div>
          <div className="px-2 py-1.5 text-center text-amber-700">과거</div>
          <div className="px-2 py-1.5 text-center text-emerald-700">미래</div>
        </div>
        {items.map((row, i) => (
          <div key={row.base} className={cn('grid grid-cols-4 items-center text-[12px]', i % 2 ? 'bg-white' : 'bg-slate-50/60')} data-testid={`${testId}-row-${i + 1}`}>
            <button type="button" onClick={() => speakKorean(row.base)} className="flex items-baseline gap-1 px-2 py-1.5 text-left">
              <span className="font-extrabold text-slate-800" data-no-i18n>{row.base}</span>
              <span className="text-[9px] text-slate-400">{row.en}</span>
            </button>
            <button type="button" onClick={() => speakKorean(row.present)} className="truncate px-1 py-1.5 text-center font-bold text-sky-800" style={{ backgroundColor: '#F1F8FF' }} data-no-i18n>{row.present}</button>
            <button type="button" onClick={() => speakKorean(row.past)} className="truncate px-1 py-1.5 text-center font-bold text-amber-800" style={{ backgroundColor: '#FFFAEE' }} data-no-i18n>{row.past}</button>
            <button type="button" onClick={() => speakKorean(row.future)} className="truncate px-1 py-1.5 text-center font-bold text-emerald-800" style={{ backgroundColor: '#F2FBF6' }} data-no-i18n>{row.future}</button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 단독 모음 낱자의 소리 — 화면에는 ㅏ·ㅑ 처럼 쓰고, 누르면 "아·야"로 읽어 준다 */
const VOWEL_SOUND = {
  'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이',
};

/** ⑤ 자모 결합표 — 모음·자음 카드 + 가갸거겨 표 (참고 이미지 3번) */
export function JamoBoard({ block, accent, testId = 'korean-jamo-board' }) {
  const rows = jamoTable();
  const showCards = block.vowels || block.consonants;
  return (
    <section className="space-y-3" data-testid={testId}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      {showCards ? (
        <div className="grid gap-2 md:grid-cols-[1fr_1.4fr]">
          <div className="rounded-2xl border p-2" style={{ backgroundColor: TONES.rose.bg, borderColor: TONES.rose.border }}>
            <p className="px-1 pb-1 text-[10px] font-black tracking-[0.14em] text-rose-500">VOWELS · 모음 10</p>
            <div className="grid grid-cols-5 gap-1.5">
              {HANGUL_VOWELS.map((v, i) => (
                <button
                  key={v.ko}
                  type="button"
                  onClick={() => speakKorean(VOWEL_SOUND[v.ko] || v.ko)}
                  className="flex flex-col items-center rounded-xl bg-white/85 py-1.5 shadow-sm transition hover:-translate-y-0.5"
                  data-testid={`${testId}-vowel-${i + 1}`}
                >
                  <span className="text-[18px] font-extrabold leading-none text-slate-900" data-no-i18n>{v.ko}</span>
                  <span className="text-[9px] font-semibold text-slate-500">{v.rom}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border p-2" style={{ backgroundColor: TONES.sky.bg, borderColor: TONES.sky.border }}>
            <p className="px-1 pb-1 text-[10px] font-black tracking-[0.14em] text-sky-600">CONSONANTS · 자음 14</p>
            <div className="grid grid-cols-7 gap-1.5">
              {rows.map((row) => (
                <button
                  key={row.ko}
                  type="button"
                  onClick={() => speakKorean(row.name)}
                  className="flex flex-col items-center rounded-xl bg-white/85 py-1 shadow-sm transition hover:-translate-y-0.5"
                  data-testid={`${testId}-consonant-${row.ko}`}
                >
                  <span className="text-[17px] font-extrabold leading-none text-slate-900" data-no-i18n>{row.ko}</span>
                  <span className="text-[8.5px] font-semibold text-slate-500">{row.sound}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {block.table ? (
        <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: TONES.mint.border, backgroundColor: TONES.mint.bg }}>
          <table className="w-full min-w-[520px] border-collapse text-center" data-testid={`${testId}-table`}>
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white/70 px-1 py-1 text-[9px] font-black text-slate-400">자음</th>
                {HANGUL_VOWELS.map((v) => (
                  <th key={`v-${v.ko}`} className="px-0.5 py-1 text-[13px] font-black text-slate-700" data-no-i18n>{v.ko}</th>
                ))}
              </tr>
              <tr>
                <th className="sticky left-0 z-10 bg-white/70 px-1 pb-1 text-[8px] font-bold text-slate-400">소리</th>
                {HANGUL_VOWELS.map((v) => (
                  <th key={`r-${v.ko}`} className="px-0.5 pb-1 text-[8.5px] font-semibold text-slate-400">
                    {v.rom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.ko} className="border-t border-white/70">
                  <th className="sticky left-0 z-10 bg-white/80 px-1 py-0.5 text-[12px] font-black text-slate-700" data-no-i18n>{row.ko}</th>
                  {row.cells.map((cell) => (
                    <td key={`${row.ko}-${cell.vowel}`} className="p-0.5">
                      <button
                        type="button"
                        onClick={() => speakKorean(cell.ko)}
                        className="w-full rounded-md bg-white/70 py-1 transition hover:bg-white"
                        data-testid={`${testId}-cell-${cell.ko}`}
                      >
                        <span className="block text-[13px] font-extrabold leading-none text-slate-800" data-no-i18n>{cell.ko}</span>
                        <span className="block text-[8px] leading-tight text-slate-400">{cell.rom.replace(/^[^a-z]*/, '')}</span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {block.table ? (
        <p className="px-1 text-[10px] font-semibold text-slate-400">← 옆으로 넘기면 모음 10개를 모두 볼 수 있어요 · swipe to see all 10 vowels</p>
      ) : null}
    </section>
  );
}

/** ⑥ 표 — 연결어미 · 부정문 · 말투 · 높임말 */
export function TableBoard({ block, accent, testId = 'korean-table' }) {
  const head = block.head || [];
  const rows = block.rows || [];
  return (
    <section data-testid={testId} data-count={rows.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[420px] text-left text-[12.5px]">
          <thead>
            <tr className="bg-slate-50 text-[10.5px] font-bold text-slate-500">
              {head.map((h) => <th key={h} className="px-2.5 py-2">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`${row[0]}-${i}`} className={cn('border-t border-slate-100', i % 2 ? 'bg-white' : 'bg-slate-50/50')} data-testid={`${testId}-row-${i + 1}`}>
                {row.map((cell, j) => (
                  <td key={`${j}-${cell}`} className={cn('px-2.5 py-1.5 align-top', j === 0 ? 'font-bold text-slate-900' : 'text-slate-600')} data-no-i18n={j === 0 ? undefined : undefined}>
                    {j === 0 ? (
                      <button type="button" onClick={() => speakKorean(cell)} className="text-left font-bold text-slate-900 hover:underline" data-no-i18n>{cell}</button>
                    ) : (
                      <span data-no-i18n>{cell}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** ⑦ 대화 — 카페·직장·병원·친구 (말풍선) */
export function DialogueBoard({ block, accent, testId = 'korean-dialogue' }) {
  const turns = block.turns || [];
  const tones = [TONES.sky, TONES.mint];
  const speakers = [...new Set(turns.map((t) => t.who))];
  return (
    <section data-testid={testId} data-count={turns.length}>
      <BoardHead title={block.h} desc={block.where ? `${block.where} · 눌러서 듣고 따라 말해 보세요` : block.p} accent={accent} />
      <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5">
        {turns.map((turn, i) => {
          const mine = speakers.indexOf(turn.who) === 1;
          const tone = tones[speakers.indexOf(turn.who) % tones.length];
          return (
            <div key={`${turn.who}-${i}`} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <button
                type="button"
                onClick={() => speakKorean(turn.ko)}
                className={cn('max-w-[86%] rounded-2xl border px-2.5 py-1.5 text-left shadow-sm transition hover:shadow', mine ? 'rounded-br-md' : 'rounded-bl-md')}
                style={{ backgroundColor: tone.bg, borderColor: tone.border }}
                data-testid={`${testId}-turn-${i + 1}`}
              >
                <span className="block text-[9px] font-black tracking-wide" style={{ color: tone.badge }}>{turn.who}</span>
                <span className="block text-[14px] font-extrabold leading-snug text-slate-900" data-no-i18n>{turn.ko}</span>
                <span className="block text-[10px] leading-tight text-slate-500">{turn.rom}</span>
                <span className="block text-[10px] leading-tight text-slate-500">{turn.en}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** ⑧ 뉘앙스 비교 — 같은 뜻, 다른 느낌 */
export function CompareBoard({ block, accent, testId = 'korean-compare' }) {
  const items = block.items || [];
  return (
    <section data-testid={testId} data-count={items.length}>
      <BoardHead title={block.h} desc={block.p} accent={accent} />
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={`${item.ko}-${i}`} className="rounded-2xl border p-2.5" style={{ backgroundColor: TONES.amber.bg, borderColor: TONES.amber.border }} data-testid={`${testId}-row-${i + 1}`}>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => speakKorean(item.ko)} className="rounded-lg bg-white/85 px-2 py-1 text-[13px] font-extrabold text-slate-800" data-no-i18n>{item.ko}</button>
              <span className="text-slate-400">→</span>
              <button type="button" onClick={() => speakKorean(item.alt)} className="rounded-lg bg-white px-2 py-1 text-[13px] font-extrabold text-emerald-800 ring-1 ring-emerald-200" data-no-i18n>{item.alt}</button>
              <span className="ml-auto rounded-full px-1.5 py-[1px] text-[9.5px] font-bold" style={{ backgroundColor: TONES.amber.pill, color: TONES.amber.pillText }}>{item.en}</span>
            </div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-600">{item.why}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** ⑨ 읽기 글 — 뉴스·문화 (제목 + 문단 + 단어 풀이) */
export function ReadingBoard({ block, accent, testId = 'korean-reading' }) {
  const lines = block.lines || [];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" data-testid={testId}>
      <BoardHead title={block.h} desc={block.title} accent={accent} />
      <div className="space-y-1.5">
        {lines.map((line, i) => (
          <button
            key={`${line.slice(0, 8)}-${i}`}
            type="button"
            onClick={() => speakKorean(line)}
            className="flex w-full items-start gap-1.5 rounded-xl bg-slate-50 px-2 py-1.5 text-left transition hover:bg-slate-100"
          >
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[9px] font-black text-slate-400">{i + 1}</span>
            <span className="text-[13.5px] leading-relaxed text-slate-800" data-no-i18n>{line}</span>
          </button>
        ))}
      </div>
      {block.en ? <p className="mt-2 rounded-xl bg-amber-50/70 px-2 py-1.5 text-[10.5px] leading-relaxed text-amber-900">{block.en}</p> : null}
      {block.gloss?.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {block.gloss.map((g) => (
            <button
              key={g.ko}
              type="button"
              onClick={() => speakKorean(g.ko)}
              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200"
            >
              <span data-no-i18n>{g.ko}</span> · {g.en}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** 조각 하나를 화면으로 — 웹진 본문이 순서대로 부른다 */
export function WebzineBoard({ block, accent }) {
  if (!block) return null;
  switch (block.type) {
    case 'cards': return <WordBoard block={block} accent={accent} />;
    case 'sentences': return <SentenceBoard block={block} accent={accent} />;
    case 'verbs': return <VerbBoard block={block} accent={accent} />;
    case 'tense':
    case 'tenses': return <TenseBoard block={block} accent={accent} />;
    case 'jamo': return <JamoBoard block={block} accent={accent} />;
    case 'table': return <TableBoard block={block} accent={accent} />;
    case 'dialogue': return <DialogueBoard block={block} accent={accent} />;
    case 'compare': return <CompareBoard block={block} accent={accent} />;
    case 'reading': return <ReadingBoard block={block} accent={accent} />;
    default: return null;
  }
}

export { TONES };
