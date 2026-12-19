import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload, FileSpreadsheet, ClipboardPaste, Plus, Trash2, Save, RefreshCw, Loader2,
  FileDown, Copy, QrCode, DoorOpen, Gamepad2, CheckCircle2, AlertTriangle,
  Pencil, X, ListChecks, Sparkles, Link2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import {
  PASTE_PLACEHOLDER, buildSampleCsv, dedupeItems, itemStats,
  parseCsvText, parsePastedText, tableToItems,
} from '@/lib/questionSetParse';
import { countFilledRows, readXlsxTable } from '@/lib/xlsxLite';
import { buildEscapeSetSource } from '@/lib/questionSetBuild';
import {
  SET_LEVELS, deleteQuestionSet, listQuestionSets, saveQuestionSet, setItemCount, setLinks,
} from '@/lib/questionSets';
import { buildQuizLink } from '@/lib/worksheetQuiz';
import { qrSvg } from '@/lib/qrEncode';
import PictureBookWizard from '@/components/academy/PictureBookWizard';
import UsageGuideButton from '@/components/help/UsageGuide';
import { reviewQuestionSet, reviewSummary } from '@/lib/questionSetReview';
import { trackOfAcademy, TRACK_LABEL } from '@/lib/trackGuard';

/**
 * AcademyQuestionUpload — 📚 문제 업로드 (교사·원장)
 * /academy/question-upload
 *
 * 성헌님 지시(2026-12-16): "교사가 문제를 올리면 학원 학습게임·방탈출·QR 게임에 바로 출제되게."
 *
 * ① 세트 이름·학년/레벨을 정하고
 * ② 엑셀/CSV 파일 · 붙여넣기 · 직접 입력 중 아무 방법으로 문제를 넣고
 * ③ 저장하면 Firestore(학원별 AcademyQuestionSet) + 이 기기 캐시에 남아,
 *    게임(18종) · 미로 방탈출(혼자·1:1) · QR 복습게임에서 '우리 학원 문제'로 바로 나온다.
 *
 * 입력 규칙은 src/lib/questionSetParse.js 한 곳에만 있다 (화면·검사 스크립트 공용).
 */

const SAMPLE_GAMES = [
  { code: 'GAME-006', label: '단어 뜻 객관식' },
  { code: 'GAME-001', label: '영어 단어 타이핑' },
  { code: 'GAME-004', label: '문장 어순 배열' },
  { code: 'GAME-010', label: '시간 제한 퀴즈' },
];

const EMPTY_DRAFT = { id: '', title: '', level_tag: '초등', note: '', source: 'MANUAL' };

function kindLabel(item) {
  return item?.kind === 'vocab' ? '단어' : '4지선다';
}

function downloadCsv(name, content) {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AcademyQuestionUpload() {
  const { academy, academy_id, academy_code, academy_name, academy_role } = useCurrentAcademy();
  const { toast } = useToast();
  // 이 학원의 언어 트랙 — 한국어 학원이면 한국어 세트만, 영어 학원이면 영어 세트만 저장되게 검수한다.
  const track = trackOfAcademy({ academy_code, track: academy?.track });

  const [sets, setSets] = useState([]);
  const [loadingSets, setLoadingSets] = useState(true);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [items, setItems] = useState([]);
  const [pasteText, setPasteText] = useState('');
  const [parseInfo, setParseInfo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyFile, setBusyFile] = useState(false);
  const [editing, setEditing] = useState(null); // { index, prompt, answer, ko, options:[3] }
  const [manual, setManual] = useState({ prompt: '', answer: '', o1: '', o2: '', o3: '' });
  const [quizLink, setQuizLink] = useState(null);
  // 저장 전 2중 검수 결과 (비어 있으면 아직 안 돌린 것) — 오류가 있으면 저장을 막는다
  const [review, setReview] = useState(null);
  // 입력 방식 — 📄 엑셀·CSV / 🖼️ 그림책·교재 (2026-12-16 성헌님 승인 흐름)
  const [tab, setTab] = useState('sheet');
  const fileRef = useRef(null);

  const loadSets = useCallback(async () => {
    if (!academy_id) return;
    setLoadingSets(true);
    const rows = await listQuestionSets(academy_id);
    setSets(rows);
    setLoadingSets(false);
  }, [academy_id]);

  useEffect(() => { loadSets(); }, [loadSets]);

  const stats = useMemo(() => itemStats(items), [items]);
  const escapeSource = useMemo(() => buildEscapeSetSource(items), [items]);

  // items 최신값을 동기로 읽기 위한 ref — React 18 업데이터(prev => …)는 나중에 실행되므로
  // 업데이터 안에서 계산한 added 는 반환 시점에 0이 된다. (2026-12-20 "새로 추가 0개" 버그)
  const itemsRef = useRef([]);
  useEffect(() => { itemsRef.current = items; }, [items]);

  const addItems = useCallback((incoming, origin) => {
    if (!incoming || !incoming.length) return 0;
    const prev = itemsRef.current;
    const merged = dedupeItems([...prev, ...incoming]);
    const added = merged.length - prev.length;
    itemsRef.current = merged;
    setItems(merged);
    setDraft((prevDraft) => ({ ...prevDraft, source: origin || prevDraft.source }));
    return added;
  }, []);

  const handleFile = async (file) => {
    if (!file) return;
    setBusyFile(true);
    setParseInfo(null);
    try {
      let table;
      if (/\.xlsx$/i.test(file.name)) {
        const { table: sheet } = await readXlsxTable(await file.arrayBuffer());
        table = sheet;
        if (!countFilledRows(table)) throw new Error('엑셀 첫 시트가 비어 있어요.');
      } else if (/\.csv$/i.test(file.name)) {
        table = parseCsvText(await file.text());
      } else {
        table = parsePastedText(await file.text());
      }
      const { items: parsed, errors, headerFound } = tableToItems(table);
      const added = addItems(parsed, /\.xlsx$/i.test(file.name) ? 'XLSX' : 'CSV');
      setParseInfo({ fileName: file.name, added, errors, headerFound, read: parsed.length });
      toast({
        title: added ? `${added}문항을 읽었어요` : '새로 넣을 문항이 없습니다',
        description: added
          ? `${file.name} 파일에서 ${parsed.length}문항을 읽었고, 겹치는 문항은 건너뛰었습니다.`
          : parsed.length ? '이미 들어 있는 문항과 같아요.' : '읽을 수 있는 문항이 없어요. 아래 오류를 확인해 주세요.',
      });
    } catch (e) {
      setParseInfo({ fileName: file.name, added: 0, errors: [{ line: 0, message: e?.message || '파일을 읽지 못했어요.' }], headerFound: false, read: 0 });
      toast({ title: '파일을 읽지 못했어요', description: e?.message || 'CSV로 저장해서 다시 올려 주세요.', variant: 'destructive' });
    }
    setBusyFile(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const applyPaste = () => {
    const text = pasteText.trim();
    if (!text) {
      toast({ title: '붙여넣은 내용이 없어요', description: '문제와 정답을 한 줄에 하나씩 붙여넣어 주세요.' });
      return;
    }
    const table = parsePastedText(text);
    const { items: parsed, errors, headerFound } = tableToItems(table);
    const added = addItems(parsed, 'PASTE');
    setParseInfo({ fileName: '', added, errors, headerFound, read: parsed.length });
    if (added) setPasteText('');
  };

  const addManual = () => {
    const prompt = manual.prompt.trim();
    const answer = manual.answer.trim();
    if (!prompt || !answer) {
      toast({ title: '문제와 정답을 채워 주세요', variant: 'destructive' });
      return;
    }
    const options = [manual.o1, manual.o2, manual.o3].map((v) => v.trim()).filter(Boolean);
    let item;
    if (!options.length && /[가-힣]/.test(prompt) && /[A-Za-z]/.test(answer)) {
      item = { kind: 'vocab', prompt, answer, en: answer, ko: prompt, options: [], explanation: '' };
    } else {
      item = { kind: 'mc', prompt, answer, options: [answer, ...options], en: '', ko: '', explanation: '' };
    }
    addItems([item], 'MANUAL');
    setManual({ prompt: '', answer: '', o1: '', o2: '', o3: '' });
  };

  const startEdit = (index) => {
    const item = items[index];
    setEditing({
      index,
      kind: item.kind,
      prompt: item.prompt,
      answer: item.answer,
      options: [item.options?.[1] || '', item.options?.[2] || '', item.options?.[3] || ''],
    });
  };

  const saveEdit = () => {
    if (!editing) return;
    const e = editing;
    const prompt = e.prompt.trim();
    const answer = e.answer.trim();
    if (!prompt || !answer) {
      toast({ title: '문제와 정답을 채워 주세요', variant: 'destructive' });
      return;
    }
    setItems((prev) => prev.map((item, i) => {
      if (i !== e.index) return item;
      if (e.kind === 'vocab') {
        return { ...item, kind: 'vocab', prompt, answer, en: answer, ko: prompt };
      }
      const options = [answer, ...e.options.map((v) => v.trim()).filter(Boolean)];
      return { ...item, kind: 'mc', prompt, answer, options };
    }));
    setEditing(null);
  };

  const removeItem = (index) => setItems((prev) => prev.filter((_, i) => i !== index));

  const loadSet = (set) => {
    setDraft({
      id: set.id,
      title: set.title || '',
      level_tag: set.level_tag || '초등',
      note: set.note || '',
      source: set.source || 'MANUAL',
    });
    setItems(Array.isArray(set.items) ? set.items : []);
    setQuizLink(null);
    setParseInfo(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetDraft = () => {
    setDraft(EMPTY_DRAFT);
    setItems([]);
    setQuizLink(null);
    setParseInfo(null);
  };

  const saveNow = async () => {
    if (!academy_id) {
      toast({ title: '학원 정보를 확인할 수 없어요', description: '원장·교사 계정으로 다시 로그인해 주세요.', variant: 'destructive' });
      return;
    }
    if (!draft.title.trim()) {
      toast({ title: '세트 이름을 넣어 주세요', description: '예: 12월 3주차 초등 단어 30개', variant: 'destructive' });
      return;
    }
    if (!items.length) {
      toast({ title: '문제가 아직 없어요', description: '파일·붙여넣기·직접 입력 중 하나로 문제를 먼저 넣어 주세요.', variant: 'destructive' });
      return;
    }
    // ── 저장 전 자동 2중 검수 (구조 → 언어·오타·복수정답 의심) ──
    const checked = reviewQuestionSet(items, { track, duplicateLevel: 'error' });
    setReview(checked);
    if (!checked.ok) {
      toast({
        title: `저장 전 검수에서 ${checked.errors.length}군데를 고쳐야 해요`,
        description: checked.errors.slice(0, 2).map((e) => `${e.where}: ${e.message}`).join(' / '),
        variant: 'destructive',
      });
      return;
    }
    setSaving(true);
    try {
      const saved = await saveQuestionSet({
        id: draft.id || undefined,
        academy_id,
        academy_code: academy_code || '',
        academy_name: academy_name || '',
        title: draft.title,
        level_tag: draft.level_tag,
        note: draft.note,
        items: items.map((item) => ({ ...item, track })),
        source: draft.source,
        track,
      });
      setDraft((prev) => ({ ...prev, id: saved.id }));
      await loadSets();
      toast({
        title: draft.id ? '세트를 고쳤어요' : '세트를 저장했어요',
        description: `${saved.item_count || items.length}문항 · ${saved.level_tag} · ${TRACK_LABEL[track]} · 2중 검수 통과${checked.warnings.length ? ` (알림 ${checked.warnings.length}건)` : ''}`,
      });
    } catch (e) {
      toast({ title: '저장하지 못했어요', description: e?.message || '잠시 뒤 다시 시도해 주세요.', variant: 'destructive' });
    }
    setSaving(false);
  };

  const removeSet = async (set) => {
    if (!window.confirm(`‘${set.title}’ 세트를 지울까요? 게임에서도 바로 빠집니다.`)) return;
    try {
      await deleteQuestionSet(set.id, academy_id);
      if (draft.id === set.id) resetDraft();
      await loadSets();
      toast({ title: '세트를 지웠어요' });
    } catch (e) {
      toast({ title: '지우지 못했어요', description: e?.message || '', variant: 'destructive' });
    }
  };

  const makeQuizLink = () => {
    const usable = items.map((item) => {
      if (item.kind === 'vocab') {
        return {
          kind: 'spell',
          typeLabel: '철자',
          prompt: `‘${item.ko}’를 영어로 쓰세요.`,
          hint: item.en.slice(0, 1),
          answer: item.en,
          explanation: item.explanation || '',
        };
      }
      const options = (item.options || []).filter(Boolean);
      if (options.length < 2) return null;
      return {
        kind: 'mc',
        typeLabel: '4지선다',
        prompt: item.prompt,
        options,
        answerIndex: options.findIndex((o) => o === item.answer),
        explanation: item.explanation || '',
      };
    }).filter((item) => item && (item.kind !== 'mc' || item.answerIndex >= 0));
    if (!usable.length) {
      toast({ title: 'QR로 낼 수 있는 문항이 없어요', description: '4지선다는 보기 2개 이상, 단어는 영어·뜻 짝이어야 해요.', variant: 'destructive' });
      return;
    }
    const link = buildQuizLink({ mode: 'words', title: draft.title || '우리 학원 문제', items: usable, count: usable.length, seed: 1 });
    setQuizLink(link);
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} 링크를 복사했어요`, description: text });
    } catch (e) {
      toast({ title: '복사하지 못했어요', description: '주소를 길게 눌러 복사해 주세요.', variant: 'destructive' });
    }
  };

  const links = setLinks(draft.id);
  const roleLabel = academy_role === 'TEACHER' ? '선생님' : '원장님';

  return (
    <div className="space-y-5" data-testid="question-upload-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            📚 문제 업로드
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">교사·원장</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            학원에서 쓰는 문제(엑셀·CSV·붙여넣기)와 <b className="text-slate-700">그림책·교재 사진</b>을 올리면{' '}
            <b className="text-slate-700">18종 학습게임</b>과 <b className="text-slate-700">미로 방탈출</b>,{' '}
            <b className="text-slate-700">QR 복습게임</b>에서 ‘우리 학원 업로드 문제’로 바로 출제됩니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="question-upload" testId="question-upload-usage-guide" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
            <Sparkles className="h-3.5 w-3.5" /> 저장 즉시 출제
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            {academy_name || '우리 학원'} · {roleLabel}
          </span>
        </div>
      </div>

      {/* 입력 방식 — 문제 파일 / 그림책·교재 (2026-12-16) */}
      <div className="flex flex-wrap gap-1.5" data-testid="question-upload-tabs">
        <button
          type="button"
          onClick={() => setTab('sheet')}
          className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-[12.5px] font-bold transition-colors ${tab === 'sheet' ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
          data-testid="question-tab-sheet"
        >
          <FileSpreadsheet className="h-4 w-4" /> 문제 파일 (엑셀·CSV·붙여넣기)
        </button>
        <button
          type="button"
          onClick={() => setTab('picture')}
          className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-[12.5px] font-bold transition-colors ${tab === 'picture' ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
          data-testid="question-tab-picture"
        >
          🖼️ 그림책·교재 (그림+문제)
        </button>
        <UsageGuideButton guideId="picture-book" testId="picture-usage-guide" label="그림책 사용법" />
      </div>

      {tab === 'sheet' ? (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* ─────────── 왼쪽: 만들기 ─────────── */}
        <div className="space-y-4">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="space-y-3 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-slate-900">① 세트 정보</p>
                {draft.id ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-700">고치는 중</span>
                ) : (
                  <button type="button" onClick={resetDraft} className="text-[11px] font-semibold text-slate-400 hover:text-slate-700">
                    새로 쓰기
                  </button>
                )}
              </div>
              <label className="block">
                <span className="text-[11.5px] font-semibold text-slate-600">세트 이름</span>
                <Input
                  value={draft.title}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="예: 12월 3주차 초등 필수 단어 30개"
                  className="mt-1"
                  data-testid="question-set-title"
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11.5px] font-semibold text-slate-600">학년·레벨</span>
                  <select
                    value={draft.level_tag}
                    onChange={(e) => setDraft((prev) => ({ ...prev, level_tag: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                    data-testid="question-set-level"
                  >
                    {SET_LEVELS.map((tag) => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11.5px] font-semibold text-slate-600">메모 (선택)</span>
                  <Input
                    value={draft.note}
                    onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="예: 중간고사 대비"
                    className="mt-1"
                  />
                </label>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="space-y-3.5 p-4 sm:p-5">
              <p className="text-[13px] font-bold text-slate-900">② 문제 넣기</p>

              {/* 파일 */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-slate-900 text-white hover:bg-slate-800"
                    onClick={() => fileRef.current?.click()}
                    disabled={busyFile}
                    data-testid="question-upload-file-button"
                  >
                    {busyFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                    엑셀·CSV 파일 올리기
                  </Button>
                  <span className="text-[11px] text-slate-500">.xlsx · .csv · .txt (첫 시트만 읽어요)</span>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.txt,.tsv,text/csv"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                  data-testid="question-upload-file-input"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadCsv('플레이온_문제양식_4지선다.csv', buildSampleCsv('mc'))}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                  >
                    <FileDown className="h-3.5 w-3.5" /> 샘플 양식 · 4지선다
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadCsv('플레이온_문제양식_단어장.csv', buildSampleCsv('words'))}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                  >
                    <FileDown className="h-3.5 w-3.5" /> 샘플 양식 · 영어|뜻
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  4지선다 양식: <span className="font-mono text-slate-500">문제,정답,오답1,오답2,오답3</span> · 단어장 양식:{' '}
                  <span className="font-mono text-slate-500">영어,뜻</span>
                </p>
              </div>

              {/* 붙여넣기 */}
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
                  <ClipboardPaste className="h-3.5 w-3.5 text-indigo-500" /> 붙여넣기로 한꺼번에
                </p>
                <Textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={PASTE_PLACEHOLDER}
                  rows={5}
                  className="mt-1.5 font-mono text-[12px]"
                  data-testid="question-paste-textarea"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-[10.5px] leading-snug text-slate-400">
                    탭·|·쉼표·두 칸 공백 모두 됩니다. 머리글(문제·정답·뜻·영어)이 있으면 이름으로 찾아 읽어요.
                  </p>
                  <Button type="button" size="sm" variant="outline" onClick={applyPaste} data-testid="question-paste-add">
                    붙여넣은 문제 추가
                  </Button>
                </div>
              </div>

              {/* 직접 추가 */}
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
                  <Plus className="h-3.5 w-3.5 text-emerald-600" /> 직접 한 문제씩
                </p>
                <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                  <Input
                    value={manual.prompt}
                    onChange={(e) => setManual((prev) => ({ ...prev, prompt: e.target.value }))}
                    placeholder="문제 (예: 사과)"
                    data-testid="question-manual-prompt"
                  />
                  <Input
                    value={manual.answer}
                    onChange={(e) => setManual((prev) => ({ ...prev, answer: e.target.value }))}
                    placeholder="정답 (예: apple)"
                    data-testid="question-manual-answer"
                  />
                  <Input value={manual.o1} onChange={(e) => setManual((prev) => ({ ...prev, o1: e.target.value }))} placeholder="오답1 (선택)" />
                  <Input value={manual.o2} onChange={(e) => setManual((prev) => ({ ...prev, o2: e.target.value }))} placeholder="오답2 (선택)" />
                </div>
                <div className="mt-1.5 flex justify-end">
                  <Button type="button" size="sm" onClick={addManual} className="gap-1" data-testid="question-manual-add">
                    <Plus className="h-3.5 w-3.5" /> 추가
                  </Button>
                </div>
              </div>

              {parseInfo && (
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-[11.5px]">
                  <p className="font-semibold text-slate-700">
                    {parseInfo.fileName ? `${parseInfo.fileName} · ` : ''}읽은 문항 {parseInfo.read}개 · 새로 추가 {parseInfo.added}개
                    {parseInfo.headerFound ? ' · 머리글 인식' : ''}
                  </p>
                  {parseInfo.errors?.length > 0 && (
                    <ul className="mt-1 max-h-24 space-y-0.5 overflow-y-auto text-rose-600">
                      {parseInfo.errors.slice(0, 8).map((err, i) => (
                        <li key={`${err.line}-${i}`}>{err.line ? `${err.line}행: ` : ''}{err.message}</li>
                      ))}
                      {parseInfo.errors.length > 8 && <li>… 그 밖에 {parseInfo.errors.length - 8}건</li>}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="space-y-2.5 p-4 sm:p-5">
              <p className="text-[13px] font-bold text-slate-900">③ 저장하고 게임에 내보내기</p>
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-600">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold">
                  <ListChecks className="h-3.5 w-3.5" /> {stats.total}문항
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-inset ring-slate-200">4지선다 {stats.mc}</span>
                <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-inset ring-slate-200">단어 {stats.vocab}</span>
                <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-inset ring-slate-200">방탈출 낼 수 있는 문제 {escapeSource.total}</span>
              </div>
              {items.length > 0 && (
                <p className="text-[11px] leading-relaxed text-slate-400">
                  방탈출에는 4지선다 {escapeSource.choice.length} · 타이핑 {escapeSource.typing.length} · 문장 나열 {escapeSource.order.length} 문항으로 들어갑니다.
                </p>
              )}
              {/* 저장 전 자동 2중 검수 결과 — 오류가 있으면 저장 버튼을 눌러도 저장되지 않는다 */}
              <button
                type="button"
                onClick={() => setReview(reviewQuestionSet(items, { track, duplicateLevel: 'error' }))}
                disabled={!items.length}
                data-testid="question-review-run"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700 disabled:opacity-50"
              >
                <ListChecks className="h-3.5 w-3.5" /> 지금 검수하기 ({TRACK_LABEL[track]})
              </button>
              {review ? (
                <div
                  className={`space-y-1 rounded-xl border p-2.5 text-[11px] ${review.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}
                  data-testid="question-review-result"
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    {review.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                    저장 전 2중 검수 — {reviewSummary(review)}
                  </p>
                  {review.errors.slice(0, 5).map((e, i) => (
                    <p key={`e${i}`} className="pl-5">· {e.where}: {e.message}</p>
                  ))}
                  {review.errors.length > 5 ? <p className="pl-5">· … 외 {review.errors.length - 5}건</p> : null}
                  {review.warnings.slice(0, 3).map((w, i) => (
                    <p key={`w${i}`} className="pl-5 text-amber-700">⚠️ {w.where}: {w.message}</p>
                  ))}
                  {review.warnings.length > 3 ? <p className="pl-5 text-amber-700">⚠️ … 외 {review.warnings.length - 3}건 (저장은 됩니다)</p> : null}
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={saveNow} disabled={saving} className="gap-1.5" data-testid="question-save">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {draft.id ? '수정 저장' : '세트 저장'}
                </Button>
                <Button type="button" variant="outline" onClick={resetDraft} className="gap-1.5">
                  <X className="h-4 w-4" /> 비우기
                </Button>
              </div>
              {draft.id && (
                <div className="space-y-2 rounded-xl bg-indigo-50/50 p-3 ring-1 ring-inset ring-indigo-100">
                  <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-indigo-800">
                    <Link2 className="h-3.5 w-3.5" /> 저장된 세트로 바로 열기
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      href={links.escape}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                      data-testid="question-open-escape"
                    >
                      <DoorOpen className="h-3.5 w-3.5" /> 미로 방탈출
                    </a>
                    {SAMPLE_GAMES.map((game) => (
                      <a
                        key={game.code}
                        href={links.game(game.code)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                      >
                        <Gamepad2 className="h-3.5 w-3.5" /> {game.label}
                      </a>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(links.escape, '방탈출')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
                  >
                    <Copy className="h-3.5 w-3.5" /> 학생에게 줄 방탈출 링크 복사
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─────────── 오른쪽: 문항 목록 + 저장된 세트 ─────────── */}
        <div className="space-y-4">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-slate-900">넣은 문제 <span className="text-slate-400">{items.length}</span></p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={makeQuizLink}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                    data-testid="question-make-qr"
                  >
                    <QrCode className="h-3.5 w-3.5" /> QR 복습게임
                  </button>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { if (window.confirm('넣은 문제를 모두 지울까요? (저장 전이면 서버는 그대로예요)')) setItems([]); }}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 ring-1 ring-inset ring-rose-100 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> 전체 지우기
                    </button>
                  )}
                </div>
              </div>

              {quizLink && (
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-900 p-2.5 text-white" data-testid="question-qr-result">
                  <div className="h-16 w-16 shrink-0 rounded bg-white p-0.5" dangerouslySetInnerHTML={{ __html: qrSvg(quizLink.url, { ec: 'M', margin: 1 }) }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold">QR 복습게임 · {quizLink.itemCount}문항</p>
                    <p className="truncate text-[10px] text-white/60">{quizLink.url}</p>
                    <button type="button" onClick={() => copyText(quizLink.url, 'QR 복습게임')} className="mt-1 inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold">
                      <Copy className="h-3 w-3" /> 링크 복사
                    </button>
                  </div>
                </div>
              )}

              {items.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
                  <Upload className="mx-auto h-6 w-6 text-slate-300" />
                  <p className="mt-1.5 text-[12px] font-semibold text-slate-600">아직 문제가 없어요</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">왼쪽에서 엑셀·CSV를 올리거나, 붙여넣기·직접 입력으로 넣어 주세요.</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-1 text-[10px] text-slate-500">
                    <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-inset ring-slate-200">문제 | 정답 | 오답1 | 오답2 | 오답3</span>
                    <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-inset ring-slate-200">영어 | 뜻</span>
                  </div>
                </div>
              ) : (
                <div className="mt-2 max-h-[460px] space-y-1.5 overflow-y-auto pr-0.5" data-testid="question-item-list">
                  {items.map((item, index) => {
                    const isEditing = editing?.index === index;
                    return (
                      <div key={`${item.id || 'row'}-${index}`} className="rounded-lg border border-slate-200 bg-white p-2" data-testid={`question-row-${index}`}>
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <Input
                              value={editing.kind === 'vocab' ? editing.answer : editing.prompt}
                              onChange={(e) => setEditing((prev) => (prev.kind === 'vocab' ? { ...prev, answer: e.target.value } : { ...prev, prompt: e.target.value }))}
                              placeholder={editing.kind === 'vocab' ? '영어' : '문제'}
                              className="h-8 text-[12px]"
                            />
                            <Input
                              value={editing.kind === 'vocab' ? editing.prompt : editing.answer}
                              onChange={(e) => setEditing((prev) => (prev.kind === 'vocab' ? { ...prev, prompt: e.target.value } : { ...prev, answer: e.target.value }))}
                              placeholder={editing.kind === 'vocab' ? '뜻' : '정답'}
                              className="h-8 text-[12px]"
                            />
                            {editing.kind !== 'vocab' && (
                              <div className="grid grid-cols-3 gap-1">
                                {editing.options.map((opt, oi) => (
                                  <Input
                                    key={oi}
                                    value={opt}
                                    onChange={(e) => setEditing((prev) => {
                                      const next = [...prev.options];
                                      next[oi] = e.target.value;
                                      return { ...prev, options: next };
                                    })}
                                    placeholder={`오답${oi + 1}`}
                                    className="h-8 text-[12px]"
                                  />
                                ))}
                              </div>
                            )}
                            <div className="flex justify-end gap-1">
                              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)} className="h-7 px-2 text-[11px]">취소</Button>
                              <Button type="button" size="sm" onClick={saveEdit} className="h-7 px-2 text-[11px]">저장</Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 w-5 shrink-0 text-right text-[10.5px] font-bold text-slate-400">{index + 1}</span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12px] font-semibold text-slate-800">{item.prompt}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                <b className="text-emerald-600">{item.answer}</b>
                                {item.kind === 'vocab' ? ' · 단어' : ` · 보기 ${(item.options || []).filter(Boolean).length}개`}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-0.5">
                              <button type="button" onClick={() => startEdit(index)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="문항 고치기">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => removeItem(index)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="문항 지우기">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-slate-900">저장된 세트 <span className="text-slate-400">{sets.length}</span></p>
                <button type="button" onClick={loadSets} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
                  {loadingSets ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} 새로고침
                </button>
              </div>
              {loadingSets && !sets.length ? (
                <p className="mt-3 text-[11.5px] text-slate-400">불러오는 중…</p>
              ) : sets.length === 0 ? (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] text-slate-500">아직 올린 세트가 없어요. 위에서 첫 세트를 만들어 보세요.</p>
              ) : (
                <ul className="mt-2 space-y-1.5" data-testid="question-set-list">
                  {sets.map((set) => (
                    <li key={set.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-bold text-slate-800">{set.title}</p>
                          <p className="text-[10.5px] text-slate-500">
                            {set.level_tag} · {setItemCount(set)}문항
                            {set.updated_date ? ` · ${String(set.updated_date).slice(0, 10)}` : ''}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold text-slate-500">{set.source || 'MANUAL'}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <button type="button" onClick={() => loadSet(set)} className="rounded bg-slate-900 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-slate-800">
                          불러오기
                        </button>
                        <a
                          href={setLinks(set.id).escape}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                        >
                          <DoorOpen className="h-3 w-3" /> 방탈출
                        </a>
                        <button type="button" onClick={() => copyText(setLinks(set.id).escape, '방탈출')} className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                          <Copy className="h-3 w-3" /> 링크
                        </button>
                        <button type="button" onClick={() => removeSet(set)} className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-rose-600 ring-1 ring-inset ring-rose-100 hover:bg-rose-50">
                          <Trash2 className="h-3 w-3" /> 삭제
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-slate-50/70 shadow-sm">
            <CardContent className="p-4 text-[11.5px] leading-relaxed text-slate-600 sm:p-5">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 게임별로 이렇게 출제돼요
              </p>
              <ul className="mt-1.5 space-y-1">
                <li>· <b>4지선다 계열</b> (단어 뜻·시간 제한·모의고사 등): 문제·정답·보기 그대로, 보기가 모자라면 다른 문제의 뜻으로 채워요.</li>
                <li>· <b>타이핑·스펠링</b>: 뜻을 보고 영어 단어를 직접 씁니다.</li>
                <li>· <b>문장 어순·영작</b>: 정답이 두 단어 이상인 문장이면 단어 카드·직접 입력으로 나와요.</li>
                <li>· <b>미로 방탈출</b>: 일반 문은 4지선다·타이핑·문장 나열, 마지막 보스 문은 3~5문제 연속 맞추기.</li>
                <li>· <b>그림 보고 단어 고르기(GAME-007)</b>: ‘그림책·교재’ 탭에서 그림을 올려 만든 세트면 교재 그림이 카드로 나와요.</li>
                <li>· <b>카드 뒤집기(GAME-008)</b>는 짝 카드 구성이 따로 필요해 기본 문제로 진행돼요.</li>
              </ul>
              <p className="mt-2 flex items-start gap-1 text-[10.5px] text-slate-400">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                업로드 문제로 게임을 하면 학생 학습 이력(서버 세션)에는 저장되지 않아요. 숙제·통계 반영이 필요한 판은 기본 문제로 진행해 주세요.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      ) : (
        <div className="space-y-4">
          <PictureBookWizard
            academyId={academy_id}
            academyCode={academy_code}
            academyName={academy_name}
            onSaved={loadSets}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <PictureSavedSets
              sets={sets}
              loading={loadingSets}
              onRefresh={loadSets}
              onRemove={removeSet}
              onCopy={copyText}
            />
            <Card className="border-slate-200 bg-slate-50/70 shadow-sm">
              <CardContent className="space-y-1.5 p-4 text-[11.5px] leading-relaxed text-slate-600 sm:p-5">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-slate-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 그림책·교재 문제는 이렇게 나가요
                </p>
                <p>· <b>그림 보고 단어 고르기</b>·4지선다·빈칸·어순·따라 말하기 — 고른 유형마다 그림 한 장에서 문항 하나씩.</p>
                <p>· 학생 화면은 <b>PC 왼쪽 그림 / 오른쪽 문제</b>, <b>폰 위 그림 / 아래 문제</b>로 나옵니다.</p>
                <p>· 미로 방탈출 잠긴 문에서도 그림+문제가 나오고, 정답이면 <b>+100점</b>이 바로 올라갑니다.</p>
                <p className="flex items-start gap-1 pt-1 text-[10.5px] text-amber-700">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  올린 교재는 수업용으로만 사용되며, 저작권은 원저작자에게 있습니다.
                </p>
                <p className="text-[10.5px] text-slate-400">
                  그림은 올릴 때 브라우저에서 최대 800px·WebP로 줄여 저장해요. 세트 하나에 그림 3장까지예요.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

/** 그림책·교재로 만든 세트 목록 — 저장 직후 방탈출·그림 게임 링크를 바로 준다 */
function PictureSavedSets({ sets = [], loading = false, onRefresh, onRemove, onCopy }) {
  const pictureSets = (sets || []).filter((set) => (set.source || '') === 'PICTURE' || (set.items || []).some((item) => item?.imageUrl));
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-slate-900">저장된 그림 문제 세트 <span className="text-slate-400">{pictureSets.length}</span></p>
          <button type="button" onClick={onRefresh} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} 새로고침
          </button>
        </div>
        {loading && !pictureSets.length ? (
          <p className="mt-3 text-[11.5px] text-slate-400">불러오는 중…</p>
        ) : pictureSets.length === 0 ? (
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] text-slate-500">아직 그림으로 만든 세트가 없어요. 위에서 교재 그림을 올려 첫 세트를 만들어 보세요.</p>
        ) : (
          <ul className="mt-2 space-y-1.5" data-testid="picture-set-list">
            {pictureSets.map((set) => (
              <li key={set.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold text-slate-800">{set.title}</p>
                    <p className="text-[10.5px] text-slate-500">
                      {set.level_tag} · {setItemCount(set)}문항 · 그림 {(set.items || []).filter((item) => item?.imageUrl).length}장
                      {set.updated_date ? ` · ${String(set.updated_date).slice(0, 10)}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700">{set.source || 'PICTURE'}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <a
                    href={setLinks(set.id).escape}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                  >
                    <DoorOpen className="h-3 w-3" /> 방탈출
                  </a>
                  <a
                    href={setLinks(set.id).game('GAME-007')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                  >
                    <Gamepad2 className="h-3 w-3" /> 그림 게임
                  </a>
                  <button type="button" onClick={() => onCopy(setLinks(set.id).escape, '방탈출')} className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                    <Copy className="h-3 w-3" /> 링크
                  </button>
                  <button type="button" onClick={() => onRemove(set)} className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-1 text-[10.5px] font-semibold text-rose-600 ring-1 ring-inset ring-rose-100 hover:bg-rose-50">
                    <Trash2 className="h-3 w-3" /> 삭제
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
