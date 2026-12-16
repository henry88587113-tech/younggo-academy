import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText, Sparkles, Printer, Copy, QrCode, Loader2, Wand2, RefreshCw, ExternalLink,
  Check, AlertTriangle, BookOpen, Phone, Eye,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import UsageGuideButton from '@/components/help/UsageGuide';
import { parseWorksheetInput, extractKeywords } from '@/lib/worksheetParse';
import { buildWorksheet, buildReviewItems, PASSAGE_TYPES, WORD_TYPES } from '@/lib/worksheetGenerate';
import { generateWithAi, fillMeaningsWithAi } from '@/lib/worksheetLlm';
import { buildQuizLink } from '@/lib/worksheetQuiz';
import { buildWorksheetHtml } from '@/lib/worksheetPrint';
import { qrSvg } from '@/lib/qrEncode';
import { PASSAGE_SAMPLE, WORD_SAMPLE } from '@/lib/worksheetSamples';

/**
 * AcademyWorksheet — 📝 시험지·QR 생성기
 * /academy/worksheet
 *
 * 원장님이 ① 지문·단어를 붙여넣고 ② 유형을 체크하고 ③ 버튼 한 번만 누르면
 *  · A4 인쇄용 시험지(+ 정답·해설지)   ← window.print()/PDF 저장
 *  · 학생이 QR 로 찍어 푸는 복습게임 링크
 * 가 동시에 나온다.
 *
 * 0원 구조: 무료 AI(younggo-voice-api tier:free)로 문항을 만들고, 한도·오프라인이면
 * 내장 생성기가 같은 입력으로 즉시 만든다(화면이 멈추지 않는다).
 */

const COUNTS = [5, 6, 8, 10, 12];
const TABS = [
  { id: 'paper', label: '📄 시험지 미리보기', icon: Eye },
  { id: 'qr', label: '📱 QR 복습게임', icon: QrCode },
  { id: 'answers', label: '✅ 정답·해설', icon: Check },
];

/** A4(210mm≈794px) 시험지를 카드 폭에 맞춰 축소해서 보여 준다 — 화면과 인쇄가 같은 HTML */
function PaperPreview({ html, iframeRef }) {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(0.55);
  const [height, setHeight] = useState(1123);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setScale(Math.min(1, (el.clientWidth || 794) / 794));
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const measure = () => {
    const doc = iframeRef.current && iframeRef.current.contentDocument;
    if (!doc) return;
    const h = Math.max(1123, doc.documentElement ? doc.documentElement.scrollHeight : 0);
    setHeight(h);
  };

  return (
    <div
      ref={wrapRef}
      className="overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-slate-100"
      style={{ maxHeight: 620 }}
    >
      <div style={{ height: Math.round(height * scale) }}>
        <iframe
          ref={iframeRef}
          title="시험지 미리보기"
          srcDoc={html}
          onLoad={measure}
          style={{
            width: 794,
            height,
            border: 0,
            background: '#fff',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        />
      </div>
    </div>
  );
}

function todayLabel() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 같은 유형 안에서 AI 문항을 먼저 쓰고, 모자라면 내장 문항으로 채운다 */
function mergeItems(aiItems, builtinItems, types, count) {
  const ai = [...aiItems];
  const builtin = [...builtinItems];
  const out = [];
  const wanted = [];
  let topicUsed = false;
  for (let i = 0; i < count; i += 1) wanted.push(types[i % types.length]);
  for (const type of wanted) {
    // 주제 문항은 같은 지문에 한 번만 (같은 글을 두 번 실으면 시험지가 어색해진다)
    if (type === 'topic' && topicUsed) {
      if (ai.length) out.push(ai.shift());
      else if (builtin.length) out.push(builtin.shift());
      continue;
    }
    let idx = ai.findIndex((it) => it.typeId === type);
    if (idx >= 0) {
      if (type === 'topic') topicUsed = true;
      out.push(ai.splice(idx, 1)[0]);
      continue;
    }
    idx = builtin.findIndex((it) => it.typeId === type);
    if (idx >= 0) {
      out.push(builtin.splice(idx, 1)[0]);
      continue;
    }
    // 그 유형이 없으면 남은 것 아무거나
    if (ai.length) out.push(ai.shift());
    else if (builtin.length) out.push(builtin.shift());
  }
  return out.map((item, i) => ({ ...item, id: `q${i + 1}` }));
}

function TypeChips({ title, hint, types, selected, onToggle, disabled }) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <p className="text-[13px] font-semibold text-slate-800">{title}</p>
        <p className="text-[11px] text-slate-400">{hint}</p>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {types.map((t) => {
          const on = selected.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              disabled={disabled}
              onClick={() => onToggle(t.id)}
              aria-pressed={on}
              className={[
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12.5px] font-semibold transition-colors',
                disabled
                  ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                  : on
                    ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
              ].join(' ')}
            >
              <span className={[
                'flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border',
                on ? 'border-white bg-white text-slate-900' : 'border-slate-300 bg-white',
              ].join(' ')}
              >
                {on ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
              </span>
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function AcademyWorksheet() {
  const { academy_name } = useCurrentAcademy();
  const academyName = academy_name || '플레이온 영어학원';

  const [raw, setRaw] = useState('');
  const [types, setTypes] = useState(['topic', 'blank']);
  const [count, setCount] = useState(8);
  const [paperTitle, setPaperTitle] = useState('영어 변형문제 시험지');
  const [className, setClassName] = useState('');
  const [status, setStatus] = useState('idle'); // idle | working | done
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('paper');
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef(null);

  const parsed = useMemo(() => parseWorksheetInput(raw), [raw]);
  const mode = parsed.mode;
  const availableTypes = mode === 'passage'
    ? [...PASSAGE_TYPES, WORD_TYPES.find((t) => t.id === 'match')]
    : mode === 'words'
      ? WORD_TYPES
      : [];

  const toggleType = (id) => {
    setTypes((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev.filter((t) => availableTypes.some((a) => a.id === t)), id]));
  };

  const applySample = (kind) => {
    setRaw(kind === 'passage' ? PASSAGE_SAMPLE : WORD_SAMPLE);
    setTypes(kind === 'passage' ? ['topic', 'grammar', 'blank', 'order'] : ['match', 'spell', 'meaning', 'arrange']);
    setPaperTitle(kind === 'passage' ? '수능형 변형문제' : '단어 복습 시험지');
    setResult(null);
    setStatus('idle');
  };

  const generate = async () => {
    if (!raw.trim() || !types.length) return;
    const activeTypes = types.filter((t) => availableTypes.some((a) => a.id === t));
    if (!activeTypes.length) return;
    setStatus('working');
    setTab('paper');
    const seed = Math.floor(Date.now() % 1000000) + 1;
    const started = Date.now();

    try {
      let words = parsed.words;
      if (mode === 'words') {
        setProgress('단어 뜻을 확인하고 있어요…');
        const filled = await fillMeaningsWithAi(words);
        words = filled.words;
      }

      setProgress('무료 AI가 문제를 만들고 있어요…');
      const ai = await generateWithAi({
        mode,
        text: parsed.text,
        words,
        types: activeTypes,
        count,
      });

      setProgress('정답·보기를 검증하고 있어요…');
      const builtin = buildWorksheet({
        mode,
        sentences: parsed.sentences,
        words,
        types: activeTypes,
        count,
        seed,
      });

      const items = mergeItems(ai.items || [], builtin.items || [], activeTypes, count);
      if (!items.length) {
        setStatus('idle');
        setResult({ error: '이 입력으로는 문제를 만들지 못했어요. 지문을 조금 더 넣거나 다른 유형을 골라 주세요.' });
        return;
      }

      // QR 복습게임: 지문 시험지는 '핵심 단어 게임'을 먼저 담고, 종이의 빈칸·어법·순서 문항을 이어 담는다.
      let reviewItems = [];
      if (mode === 'passage') {
        const keyWords = extractKeywords(parsed.sentences, 8).map((en) => ({ en, ko: '', koSource: 'none' }));
        let reviewWords = keyWords;
        if (keyWords.length) {
          setProgress('복습게임 단어 뜻을 준비하고 있어요…');
          const filled = await fillMeaningsWithAi(keyWords);
          reviewWords = filled.words.filter((w) => w.ko);
        }
        reviewItems = buildReviewItems({ words: reviewWords, sentences: parsed.sentences, seed, limit: 4 });
      }
      const quizItems = [...reviewItems, ...items].map((it, i) => ({ ...it, id: `qz${i + 1}` }));

      const link = buildQuizLink({
        mode,
        title: paperTitle,
        text: parsed.text,
        words,
        types: activeTypes,
        count: quizItems.length,
        seed,
        items: quizItems,
      });

      const html = buildWorksheetHtml({
        academyName,
        title: paperTitle,
        dateLabel: todayLabel(),
        className,
        items,
        qrUrl: link.url,
        qrCaption: '폰으로 찍으면\n복습 게임',
      });

      setResult({
        items,
        link,
        html,
        warnings: builtin.warnings || [],
        source: ai.ok ? 'ai' : 'builtin',
        aiCount: (ai.items || []).length,
        builtinCount: builtin.items.length,
        ms: Date.now() - started,
        engine: ai.meta?.provider || '',
      });
      setStatus('done');
    } catch (err) {
      setStatus('idle');
      setResult({ error: `문제를 만드는 중 문제가 생겼어요: ${err?.message || err}` });
    } finally {
      setProgress('');
    }
  };

  const print = () => {
    const frame = iframeRef.current;
    if (!frame || !frame.contentWindow) return;
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };

  const copyLink = async () => {
    if (!result?.link?.url) return;
    try {
      await navigator.clipboard.writeText(result.link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <FileText className="h-4 w-4" />
            </span>
            <h1 className="text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
              📝 시험지·QR 생성기
            </h1>
          </div>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            지문이나 단어만 붙여넣으면 <b className="text-slate-700">인쇄용 A4 시험지 + 정답·해설지</b>와
            <b className="text-slate-700"> 학생용 QR 복습게임</b>이 한 번에 나옵니다. 무료 AI → 내장 생성기 순서라 실패하지 않습니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="worksheet-qr" testId="worksheet-usage-guide" />
          <Link
            to="/academy/question-upload"
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
          >
            📚 우리 학원 문제 올리고 게임·방탈출로 출제
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
            <Sparkles className="h-3.5 w-3.5" /> 무료 AI + 내장 생성기
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            로그인 없이 학생 복습
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* ── 입력 카드 */}
        <div className="space-y-4">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-slate-900">① 지문 또는 단어 붙여넣기</p>
                <span className={[
                  'rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ring-inset',
                  mode === 'passage'
                    ? 'bg-indigo-50 text-indigo-700 ring-indigo-100'
                    : mode === 'words'
                      ? 'bg-amber-50 text-amber-700 ring-amber-100'
                      : 'bg-slate-50 text-slate-400 ring-slate-200',
                ].join(' ')}
                >
                  {mode === 'passage' ? '지문 인식됨 · 수능형' : mode === 'words' ? '단어장 인식됨 · 초중등' : '입력 대기'}
                </span>
              </div>

              <textarea
                value={raw}
                onChange={(e) => {
                  setRaw(e.target.value);
                  setResult(null);
                  setStatus('idle');
                }}
                rows={9}
                spellCheck={false}
                placeholder={'영어 지문을 그대로 붙여넣거나,\napple - 사과 처럼 단어와 뜻을 한 줄씩 넣어 주세요.'}
                className="mt-2.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[12.5px] leading-relaxed text-slate-800 outline-none transition focus:border-slate-400 focus:bg-white"
              />

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => applySample('passage')} className="h-8 text-[11.5px]">
                  <BookOpen className="mr-1 h-3.5 w-3.5" /> 수능 지문 샘플
                </Button>
                <Button size="sm" variant="outline" onClick={() => applySample('words')} className="h-8 text-[11.5px]">
                  <Wand2 className="mr-1 h-3.5 w-3.5" /> 초등 단어 샘플
                </Button>
                {raw ? (
                  <button
                    type="button"
                    onClick={() => { setRaw(''); setResult(null); setStatus('idle'); }}
                    className="ml-auto text-[11.5px] font-semibold text-slate-400 hover:text-slate-600"
                  >
                    지우기
                  </button>
                ) : null}
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-slate-400">
                {raw ? (mode === 'passage' ? `문장 ${parsed.sentences.length}개 인식` : mode === 'words' ? `단어 ${parsed.words.length}개 인식 (뜻 ${parsed.words.filter((w) => w.ko).length}개 확인)` : '형식을 확인해 주세요') : '예: 수능·모의고사 지문, 학원 교재 본문, 단어 시험 범위'}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="space-y-3.5 p-4 sm:p-5">
              <p className="text-[13px] font-bold text-slate-900">② 문제 유형 체크</p>
              <TypeChips
                title="수능·고등 (지문)"
                hint="지문이 있어야 만들 수 있어요"
                types={PASSAGE_TYPES}
                selected={types}
                onToggle={toggleType}
                disabled={mode !== 'passage'}
              />
              <TypeChips
                title="단어·초중등"
                hint={mode === 'passage' ? '지문 속 핵심 단어로도 만들 수 있어요' : '단어장이 있어야 만들 수 있어요'}
                types={mode === 'passage' ? WORD_TYPES.filter((t) => t.id === 'match') : WORD_TYPES}
                selected={types}
                onToggle={toggleType}
                disabled={mode !== 'words' && mode !== 'passage'}
              />

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[10.5px] font-semibold text-slate-400">문항 수</span>
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-slate-400"
                  >
                    {COUNTS.map((c) => <option key={c} value={c}>{c}문항</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] font-semibold text-slate-400">시험지 제목</span>
                  <input
                    value={paperTitle}
                    onChange={(e) => setPaperTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-slate-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[10.5px] font-semibold text-slate-400">반 이름 (선택)</span>
                  <input
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="예: 고2 심화반"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-slate-400"
                  />
                </label>
              </div>

              <Button
                onClick={generate}
                disabled={status === 'working' || !raw.trim() || !types.filter((t) => availableTypes.some((a) => a.id === t)).length}
                className="h-11 w-full bg-slate-900 text-[13px] font-bold text-white hover:bg-slate-800 disabled:bg-slate-300"
              >
                {status === 'working' ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {progress || '만드는 중…'}</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4" /> ③ 1초 생성 — 시험지 + QR 만들기</>
                )}
              </Button>
              {result?.error ? (
                <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 p-2.5 text-[11.5px] font-semibold text-rose-700">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {result.error}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* ── 결과 카드 */}
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-3 sm:p-4">
            {status !== 'done' || !result ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-300 shadow-sm ring-1 ring-slate-100">
                  <Printer className="h-5 w-5" />
                </div>
                <p className="text-[13px] font-bold text-slate-500">아직 만든 시험지가 없어요</p>
                <p className="max-w-xs text-[11.5px] leading-relaxed text-slate-400">
                  왼쪽에서 <b>수능 지문 샘플</b>을 누르고 <b>생성</b> 버튼을 눌러 보세요.
                  A4 시험지·정답지·QR 복습게임이 한 번에 나옵니다.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TABS.map((t) => {
                    const Icon = t.icon;
                    const on = tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={[
                          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition-colors',
                          on ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                        ].join(' ')}
                      >
                        <Icon className="h-3.5 w-3.5" /> {t.label}
                      </button>
                    );
                  })}
                  <span className="ml-auto rounded-full bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
                    {result.source === 'ai'
                      ? `무료 AI ${result.engine ? `(${result.engine})` : ''} · ${(result.ms / 1000).toFixed(1)}초`
                      : `내장 생성기 · ${(result.ms / 1000).toFixed(1)}초`}
                  </span>
                </div>

                {tab === 'paper' ? (
                  <div className="mt-2.5">
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      <Button size="sm" onClick={print} className="h-8 bg-slate-900 text-[11.5px] text-white hover:bg-slate-800">
                        <Printer className="mr-1 h-3.5 w-3.5" /> 인쇄 / PDF 저장
                      </Button>
                      <Button size="sm" variant="outline" onClick={copyLink} className="h-8 text-[11.5px]">
                        {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                        {copied ? '복사됨' : '학생 링크 복사'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={generate} className="h-8 text-[11.5px]">
                        <RefreshCw className="mr-1 h-3.5 w-3.5" /> 다시 만들기
                      </Button>
                    </div>
                    <PaperPreview html={result.html} iframeRef={iframeRef} />
                    <p className="mt-1.5 text-[10.5px] text-slate-400">
                      미리보기 그대로 A4로 인쇄됩니다. PDF로 저장하려면 인쇄 창에서 <b>대상: PDF로 저장</b>을 고르세요.
                    </p>
                  </div>
                ) : null}

                {tab === 'qr' ? (
                  <div className="mt-2.5 space-y-3">
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-start">
                      <div
                        className="h-[168px] w-[168px] shrink-0 [&>svg]:h-full [&>svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: qrSvg(result.link.url, { ec: 'M', margin: 1 }) }}
                      />
                      <div className="min-w-0 flex-1 text-center sm:text-left">
                        <p className="text-[13px] font-bold text-slate-900">학생 폰으로 찍으면 바로 복습 퀴즈</p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                          로그인·앱 설치 없이 열립니다. QR에는 <b className="text-slate-700">{result.link.itemCount}문항</b>
                          이 담겼습니다{result.link.truncated ? ' (QR 용량 때문에 핵심 문항만 담았어요)' : ''}.
                        </p>
                        <details className="mt-2">
                          <summary className="cursor-pointer text-[10.5px] font-semibold text-slate-400">주소 보기</summary>
                          <div className="mt-1 max-h-16 overflow-y-auto break-all rounded-lg bg-slate-50 p-2 text-[10px] leading-relaxed text-slate-400">
                            {result.link.url}
                          </div>
                        </details>
                        <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                          <Button size="sm" onClick={copyLink} className="h-8 bg-slate-900 text-[11.5px] text-white hover:bg-slate-800">
                            {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                            {copied ? '복사됨' : '링크 복사'}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => window.open(result.link.url, '_blank', 'noopener')} className="h-8 text-[11.5px]">
                            <ExternalLink className="mr-1 h-3.5 w-3.5" /> 학생 화면 열기
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-[11.5px] leading-relaxed text-sky-900 ring-1 ring-inset ring-sky-100">
                      <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        시험지 <b>오른쪽 위 구석</b>에도 같은 QR이 인쇄됩니다. 종이에 나눠 준 뒤
                        “QR 찍으면 오늘 단어 복습 게임이 열려요”라고 안내해 주세요.
                      </span>
                    </div>
                  </div>
                ) : null}

                {tab === 'answers' ? (
                  <div className="mt-2.5 max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                    {result.source === 'ai' ? (
                      <p className="rounded-lg bg-sky-50 p-2.5 text-[11px] leading-relaxed text-sky-900">
                        무료 AI가 만든 문항입니다. 인쇄 전에 정답·보기를 한 번만 눈으로 확인해 주세요.
                        문항이 어긋나면 <b>내장 생성기</b>가 채운 문항이 섞여 있습니다.
                      </p>
                    ) : null}
                    {result.items.map((item, i) => {
                      const labels = ['①', '②', '③', '④', '⑤'];
                      const ans = item.kind === 'match'
                        ? (item.pairs || []).map((p) => `${p.en}=${p.ko}`).join(', ')
                        : item.kind === 'order' || item.kind === 'spell'
                          ? item.answer
                          : `${labels[item.answerIndex] || ''} ${item.options?.[item.answerIndex] || ''}`;
                      return (
                        <div key={item.id || i} className="rounded-lg border border-slate-100 bg-white p-2.5">
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-900 text-[10.5px] font-bold text-white">{i + 1}</span>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-slate-400">{item.typeLabel}</p>
                              <p className="mt-0.5 line-clamp-2 text-[11.5px] text-slate-600">{item.prompt}</p>
                              <p className="mt-1 text-[12px] font-bold text-emerald-700">{ans}</p>
                              {item.explanation ? (
                                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{item.explanation}</p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {(() => {
                  const shown = (result.warnings || []).filter((w) => !result.items.some((it) => w.includes(it.typeLabel)));
                  if (!shown.length) return null;
                  return (
                    <div className="mt-2.5 rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-800">
                      {shown.map((w) => <p key={w}>· {w}</p>)}
                    </div>
                  );
                })()}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        {[
          { t: '① 붙여넣기', d: '수능 지문·학원 교재 본문·단어표를 그대로' },
          { t: '② 유형 체크', d: '주제·어법·빈칸·순서·삽입 / 뜻 매칭·철자·문장 배열' },
          { t: '③ 생성', d: 'A4 시험지 + 정답지 + QR 복습게임 동시에' },
        ].map((s) => (
          <div key={s.t} className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-[12px] font-bold text-slate-800">{s.t}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{s.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
