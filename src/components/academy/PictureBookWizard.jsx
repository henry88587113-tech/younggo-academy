import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Upload, Camera, Image as ImageIcon, FileText, Sparkles, Loader2, Trash2, Save, CheckCircle2,
  AlertTriangle, DoorOpen, Gamepad2, Copy, Link2, RefreshCw, ChevronRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { saveQuestionSet, SET_LEVELS, setLinks } from '@/lib/questionSets';
import {
  PICTURE_COPYRIGHT_NOTICE, PICTURE_MAX_PAGES, PICTURE_SET_BUDGET_CHARS, PICTURE_TYPE_CATALOG,
  PICTURE_TYPE_IDS, fallbackPictureQuestions, labelFromFileName,
  normalizePictureAiItems, normalizePictureTypes, pictureBytesOf, pictureItemProblem,
  pictureTypeMeta, uniquePictureBytes,
} from '@/lib/pictureQuestions';
import { PICTURE_ACCEPT, PICTURE_PDF_MAX_PAGES, preparePictureFiles } from '@/lib/pictureStorage';
import { loadPictureAiKey, requestPictureQuestions } from '@/lib/pictureAi';

/**
 * PictureBookWizard — 🖼️ 그림책·교재 → 그림+문제 만들기 (STEP 1~4)
 *
 * 성헌님 승인(2026-12-16 "이거 좋다 가자")한 설명 영상 흐름 그대로:
 *   STEP 1 교재·그림책 올리기 (사진·PDF 1~3쪽, 저작권 안내)
 *   STEP 2 문제 유형 5종 중 선택
 *   STEP 3 AI 자동 생성 → 선생님이 그림 미리보기 + 문제·정답·보기 수정
 *   STEP 4 저장하면 게임(GAME-007·006·003·004·017) · 방탈출에 그림+문제가 함께 출제
 *
 * AI를 못 부르면(키 없음·한도·오프라인) 지어내지 않고 '적어 주신 낱말' 또는 '빈 틀'로 만든다.
 */

const STEP_LABELS = ['교재 올리기', '유형 선택', 'AI 생성', '게임 출제'];

let pageSeq = 0;
function nextPageId() {
  pageSeq += 1;
  return `pg${Date.now().toString(36)}${pageSeq}`;
}

function bytesLabel(bytes) {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0KB';
  return value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)}MB` : `${Math.round(value / 1024)}KB`;
}

function StepPills({ step }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="picture-step-pills">
      {STEP_LABELS.map((label, i) => {
        const no = i + 1;
        const tone = step === no
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : step > no
            ? 'bg-emerald-50/60 text-emerald-600 ring-emerald-100'
            : 'bg-white text-slate-400 ring-slate-200';
        return (
          <span key={label} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${tone}`}>
            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] ${step >= no ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'}`}>{no}</span>
            {label}
          </span>
        );
      })}
    </div>
  );
}

/** 문제 유형 뱃지 */
function TypeBadge({ type }) {
  const meta = pictureTypeMeta(type);
  if (!meta) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
      {meta.emoji} {meta.label}
    </span>
  );
}

export default function PictureBookWizard({ academyId, academyCode, academyName, onSaved }) {
  const { toast } = useToast();
  const [pages, setPages] = useState([]);
  const [types, setTypes] = useState(PICTURE_TYPE_IDS);
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('초등');
  const [reading, setReading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState('');
  const [aiInfo, setAiInfo] = useState(null); // { mode: 'ai' | 'fallback', message }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);

  const step = useMemo(() => {
    if (saved) return 4;
    if (items.length) return 3;
    if (pages.length) return 2;
    return 1;
  }, [pages.length, items.length, saved]);

  // 문서 크기 판단은 '서로 다른 그림' 기준 — 같은 그림은 세트에 한 번만 저장된다
  const totalChars = useMemo(() => uniquePictureBytes(items) || pictureBytesOf(pages.map((p) => ({ imageUrl: p.imageUrl }))), [items, pages]);
  const overBudget = totalChars > PICTURE_SET_BUDGET_CHARS;
  const invalidItems = useMemo(
    () => items.map((item, index) => ({ index, problem: pictureItemProblem(item) })).filter((row) => !!row.problem),
    [items]
  );

  /* ───────── STEP 1 · 올리기 ───────── */
  const onFiles = useCallback(async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const room = PICTURE_MAX_PAGES - pages.length;
    if (room <= 0) {
      toast({
        title: `그림은 ${PICTURE_MAX_PAGES}장까지 담을 수 있어요`,
        description: '세트를 나눠서 올리면 게임에서도 세트별로 고를 수 있어요.',
        variant: 'destructive',
      });
      return;
    }
    setReading(true);
    setProgress('그림을 줄이고 있어요…');
    try {
      const { pictures, errors } = await preparePictureFiles(incoming, { maxPages: PICTURE_PDF_MAX_PAGES });
      const accepted = pictures.slice(0, room);
      if (pictures.length > room) {
        errors.push(`그림은 ${PICTURE_MAX_PAGES}장까지라 ${pictures.length - room}장은 담지 않았어요.`);
      }
      setPages((prev) => [
        ...prev,
        ...accepted.map((pic) => ({
          id: nextPageId(),
          imageUrl: pic.imageUrl,
          bytes: pic.bytes,
          name: pic.name,
          source: pic.source,
          pageNo: pic.pageNo || 0,
          label: labelFromFileName(pic.name),
        })),
      ]);
      if (accepted.length) {
        setSaved(null);
        toast({
          title: `그림 ${accepted.length}장을 담았어요`,
          description: '다음은 만들 문제 유형을 골라 주세요. (그림 속 낱말을 적으면 문제가 더 정확해져요)',
        });
      }
      if (errors.length) {
        toast({ title: errors.length > 1 ? `담지 못한 파일 ${errors.length}건` : '담지 못한 파일', description: errors.slice(0, 2).join(' / '), variant: 'destructive' });
      }
    } catch (e) {
      toast({ title: '그림을 읽지 못했어요', description: e?.message || 'JPG·PNG 사진으로 다시 올려 주세요.', variant: 'destructive' });
    } finally {
      setReading(false);
      setProgress('');
      if (fileRef.current) fileRef.current.value = '';
      if (cameraRef.current) cameraRef.current.value = '';
    }
  }, [pages.length, toast]);

  const removePage = (id) => {
    setPages((prev) => prev.filter((page) => page.id !== id));
    setItems((prev) => prev.filter((item) => item.pageId !== id));
    setSaved(null);
  };

  const setPageLabel = (id, label) => {
    setPages((prev) => prev.map((page) => (page.id === id ? { ...page, label } : page)));
    setItems((prev) => prev.map((item) => (item.pageId === id ? { ...item, imageLabel: label, caption: label } : item)));
  };

  /* ───────── STEP 2 · 유형 ───────── */
  const toggleType = (id) => {
    setTypes((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  };

  /* ───────── STEP 3 · 생성 ───────── */
  const generate = useCallback(async () => {
    const wanted = normalizePictureTypes(types);
    if (!pages.length) {
      toast({ title: '먼저 교재 그림을 올려 주세요', variant: 'destructive' });
      return;
    }
    if (!wanted.length) {
      toast({ title: '문제 유형을 하나 이상 골라 주세요', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    setSaved(null);
    const pool = pages.map((page) => String(page.label || '').trim()).filter((v) => /[A-Za-z]/.test(v));
    let apiKey = '';
    let model = '';
    try {
      const keyInfo = await loadPictureAiKey();
      apiKey = keyInfo.apiKey;
      model = keyInfo.model;
    } catch (e) { /* 키를 못 읽으면 폴백 */ }

    const collected = [];
    const notes = [];
    let usedAi = false;
    let aiFailure = '';
    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      setProgress(`그림 ${i + 1}/${pages.length} · ${apiKey ? 'AI가 그림을 읽고 있어요' : '문제 틀을 만들고 있어요'}…`);
      if (apiKey) {
        const res = await requestPictureQuestions({
          imageUrl: page.imageUrl,
          types: wanted,
          level,
          caption: page.label,
          pageLabel: page.label,
          apiKey,
          model,
        });
        if (res.ok) {
          const normalized = normalizePictureAiItems(res.items, {
            types: wanted,
            imageUrl: page.imageUrl,
            imageLabel: page.label,
            pool,
            source: 'AI',
          });
          if (normalized.items.length) {
            usedAi = true;
            normalized.items.forEach((item) => {
              collected.push({ ...item, pageId: page.id });
              notes.push(...normalized.notes.map((n) => `${page.label || '그림'}: ${n}`));
            });
            continue;
          }
          aiFailure = 'AI가 만든 문제를 저장할 모양으로 다듬지 못했어요.';
        } else {
          aiFailure = res.message || '그림 AI를 부르지 못했어요.';
        }
      }
      const fb = fallbackPictureQuestions({
        types: wanted,
        caption: page.label,
        pool,
        pageLabel: page.label,
        imageUrl: page.imageUrl,
      });
      fb.items.forEach((item) => collected.push({ ...item, pageId: page.id }));
      notes.push(...fb.notes.map((n) => `${page.label || '그림'}: ${n}`));
    }

    setItems(collected);
    setAiInfo({
      mode: usedAi ? 'ai' : 'fallback',
      message: usedAi
        ? `${collected.length}문항을 AI가 만들었어요. 그림·문제·정답을 확인하고 고쳐 주세요.`
        : `${aiFailure || 'AI 키가 설정되어 있지 않아요'} ${notes[0] || '적어 주신 낱말로 문제를 만들었어요.'}`,
    });
    setGenerating(false);
    setProgress('');
    if (!collected.length) {
      toast({ title: '문제를 만들지 못했어요', description: '그림 속 낱말을 적고 다시 시도해 주세요.', variant: 'destructive' });
    } else if (!title.trim()) {
      setTitle(`${pages[0].label || '그림책'} 그림 문제`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages, types, level, title, toast]);

  /* ───────── 문항 편집 ───────── */
  const patchItem = (index, patch) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const changeAnswer = (index, value) => {
    setItems((prev) => prev.map((item, i) => {
      if (i !== index) return item;
      const options = Array.isArray(item.options) ? [...item.options] : [];
      if (options.length) options[0] = value;
      else if (value) options.push(value);
      const tokens = item.type === 'order' ? value.split(' ').filter(Boolean) : item.tokens;
      return {
        ...item,
        answer: value,
        options,
        tokens,
        en: /[A-Za-z]/.test(value) ? value : item.en,
        needsFill: false,
      };
    }));
  };

  const changeOption = (index, optionIndex, value) => {
    setItems((prev) => prev.map((item, i) => {
      if (i !== index) return item;
      const options = Array.isArray(item.options) ? [...item.options] : [];
      while (options.length <= optionIndex) options.push('');
      options[optionIndex] = value;
      return { ...item, options };
    }));
  };

  const addOption = (index) => {
    setItems((prev) => prev.map((item, i) => {
      if (i !== index) return item;
      const options = Array.isArray(item.options) ? [...item.options] : [];
      if (options.length >= 4) return item;
      options.push('');
      return { ...item, options };
    }));
  };

  const removeItem = (index) => setItems((prev) => prev.filter((_, i) => i !== index));

  /* ───────── STEP 3 · 저장 ───────── */
  const save = useCallback(async () => {
    if (!academyId) {
      toast({ title: '학원 정보를 확인할 수 없어요', description: '원장·교사 계정으로 다시 로그인해 주세요.', variant: 'destructive' });
      return;
    }
    if (!pages.length) {
      toast({ title: '먼저 교재 그림을 올려 주세요', variant: 'destructive' });
      return;
    }
    if (!items.length) {
      toast({ title: '문제가 아직 없어요', description: '유형을 고르고 [선택한 유형으로 문제 만들기]를 눌러 주세요.', variant: 'destructive' });
      return;
    }
    if (!title.trim()) {
      toast({ title: '세트 이름을 넣어 주세요', description: '예: The Rainy Day 그림책 12쪽', variant: 'destructive' });
      return;
    }
    if (invalidItems.length) {
      toast({
        title: `${invalidItems.length}문항이 아직 비어 있어요`,
        description: `${invalidItems[0].index + 1}번: ${invalidItems[0].problem}`,
        variant: 'destructive',
      });
      return;
    }
    if (overBudget) {
      toast({
        title: '그림이 너무 커요',
        description: `그림 ${bytesLabel(totalChars)} · 세트 하나에는 ${bytesLabel(PICTURE_SET_BUDGET_CHARS)}까지 담을 수 있어요. 그림 수를 줄여 주세요.`,
        variant: 'destructive',
      });
      return;
    }
    const pageBytes = new Map(pages.map((page) => [page.id, page]));
    const cleanItems = items.map((item) => {
      const options = (Array.isArray(item.options) ? item.options : []).map((v) => String(v || '').trim()).filter(Boolean);
      const answer = String(item.answer || '').trim();
      return {
        kind: 'picture',
        type: item.type,
        prompt: String(item.prompt || '').trim(),
        answer,
        options: options.length ? options : [answer],
        tokens: item.type === 'order' ? answer.split(' ').filter(Boolean) : [],
        en: item.en || '',
        ko: item.ko || '',
        explanation: item.explanation || '',
        imageUrl: item.imageUrl || pageBytes.get(item.pageId)?.imageUrl || '',
        imageLabel: item.imageLabel || pageBytes.get(item.pageId)?.label || '',
        source: item.source || 'AI',
      };
    });
    setSaving(true);
    try {
      const result = await saveQuestionSet({
        academy_id: academyId,
        academy_code: academyCode || '',
        academy_name: academyName || '',
        title: title.trim(),
        level_tag: level,
        note: `그림책·교재 ${pages.length}장에서 만든 문제`,
        items: cleanItems,
        source: 'PICTURE',
      });
      setSaved(result);
      if (onSaved) await onSaved();
      toast({
        title: '그림 문제 세트를 저장했어요',
        description: `${cleanItems.length}문항 · 이제 아래 버튼으로 게임·방탈출에 바로 출제됩니다.`,
      });
    } catch (e) {
      toast({ title: '저장하지 못했어요', description: e?.message || '잠시 뒤 다시 시도해 주세요.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }, [academyId, academyCode, academyName, pages, items, title, level, invalidItems, overBudget, totalChars, onSaved, toast]);

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} 링크를 복사했어요`, description: text });
    } catch (e) {
      toast({ title: '복사하지 못했어요', description: '주소를 길게 눌러 복사해 주세요.', variant: 'destructive' });
    }
  };

  const savedLinks = saved ? setLinks(saved.id) : null;
  const usedGames = useMemo(() => {
    const seen = new Set();
    const out = [];
    items.forEach((item) => {
      const meta = pictureTypeMeta(item.type);
      if (!meta || seen.has(meta.game)) return;
      seen.add(meta.game);
      out.push(meta);
    });
    return out;
  }, [items]);

  return (
    <div className="space-y-4" data-testid="picture-wizard">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StepPills step={step} />
        <span className="text-[11px] font-semibold text-slate-400">
          그림 {pages.length}/{PICTURE_MAX_PAGES}장 · 문제 {items.length}문항 · {bytesLabel(totalChars)}
        </span>
      </div>

      {/* ─── STEP 1 ─── */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white">1</span>
              교재·그림책 올리기
            </p>
            {reading && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {progress || '읽는 중…'}
              </span>
            )}
          </div>

          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              onFiles(e.dataTransfer?.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${drag ? 'border-emerald-400 bg-emerald-50/60' : 'border-slate-300 bg-slate-50/60'}`}
            data-testid="picture-dropzone"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                className="gap-1.5 bg-slate-900 text-white hover:bg-slate-800"
                onClick={() => fileRef.current?.click()}
                disabled={reading}
                data-testid="picture-upload-button"
              >
                {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                그림책·교재 사진 올리기
              </Button>
              {/* 종이 교과서를 폰으로 바로 찍어 올리는 길 (성헌님 요청 2026-12-16) */}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                onClick={() => cameraRef.current?.click()}
                disabled={reading}
                data-testid="picture-camera-button"
              >
                <Camera className="h-4 w-4" /> 📷 카메라로 바로 찍기
              </Button>
              <span className="text-[11px] text-slate-500">JPG · PNG · WebP · PDF(앞 {PICTURE_PDF_MAX_PAGES}쪽)</span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={PICTURE_ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => onFiles(e.target.files)}
              data-testid="picture-file-input"
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => onFiles(e.target.files)}
              data-testid="picture-camera-input"
            />
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              교과서·그림책을 폰으로 찍어 바로 올리거나, 이미 찍어 둔 사진을 골라도 됩니다.
              올리면 자동으로 줄이고(최대 800px) 압축해 저장해요.
            </p>
            <p className="mt-1.5 flex items-start justify-center gap-1 text-[10.5px] leading-relaxed text-amber-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {PICTURE_COPYRIGHT_NOTICE}
            </p>
          </div>

          {pages.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2" data-testid="picture-page-list">
              {pages.map((page, index) => (
                <div key={page.id} className="flex gap-2 rounded-xl border border-slate-200 bg-white p-2">
                  <img
                    src={page.imageUrl}
                    alt={page.label || '교재 그림'}
                    className="h-20 w-20 shrink-0 rounded-lg border border-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-500">
                        {page.source === 'PDF' ? <FileText className="h-2.5 w-2.5" /> : <ImageIcon className="h-2.5 w-2.5" />}
                        {page.source === 'PDF' ? `${page.pageNo}쪽` : `${index + 1}장`}
                      </span>
                      <span className="text-[9.5px] font-semibold text-slate-400">{bytesLabel(page.bytes)}</span>
                      <button
                        type="button"
                        onClick={() => removePage(page.id)}
                        className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="이 그림 빼기"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Input
                      value={page.label}
                      onChange={(e) => setPageLabel(page.id, e.target.value)}
                      placeholder="그림 속 낱말 (예: umbrella)"
                      className="mt-1 h-7 text-[11.5px]"
                      data-testid={`picture-label-${index}`}
                    />
                    <p className="mt-0.5 truncate text-[9.5px] text-slate-400">{page.name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── STEP 2 ─── */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white">2</span>
            만들 문제 유형
            <span className="text-[11px] font-medium text-slate-400">여러 개 고르면 그림 한 장에서 유형별로 하나씩 만들어요</span>
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2" data-testid="picture-type-list">
            {PICTURE_TYPE_CATALOG.map((type) => {
              const on = types.includes(type.id);
              return (
                <label
                  key={type.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-xl border-2 p-2.5 transition-colors ${on ? 'border-emerald-400 bg-emerald-50/50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                  data-testid={`picture-type-${type.id}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleType(type.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                  />
                  <span className="min-w-0">
                    <span className="block text-[12px] font-bold text-slate-800">{type.emoji} {type.label}</span>
                    <span className="mt-0.5 block text-[10.5px] leading-snug text-slate-500">{type.hint}</span>
                    <span className="mt-0.5 block text-[9.5px] font-semibold text-indigo-500">{type.gameName} → {type.game}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={generate}
              disabled={generating || reading || !pages.length || !types.length}
              className="gap-1.5"
              data-testid="picture-generate"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              선택한 유형으로 문제 만들기
            </Button>
            {items.length > 0 && !generating && (
              <Button type="button" variant="outline" size="sm" onClick={generate} className="gap-1">
                <RefreshCw className="h-3.5 w-3.5" /> 다시 만들기
              </Button>
            )}
            {progress && <span className="text-[11px] font-semibold text-indigo-600">{progress}</span>}
          </div>
        </CardContent>
      </Card>

      {/* ─── STEP 3 ─── */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white">3</span>
              AI가 만든 문제 · 선생님 검토
              <span className="text-[11px] font-medium text-slate-400">{items.length}문항</span>
            </p>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => { if (window.confirm('만든 문제를 모두 지울까요? (저장 전이면 서버는 그대로예요)')) setItems([]); }}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 ring-1 ring-inset ring-rose-100 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> 전체 지우기
              </button>
            )}
          </div>

          {aiInfo && (
            <div
              className={`rounded-xl px-3 py-2 text-[11.5px] font-semibold ${aiInfo.mode === 'ai' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}
              data-testid="picture-ai-info"
            >
              {aiInfo.mode === 'ai' ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> : <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}
              {aiInfo.message}
            </div>
          )}

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-1.5 text-[12px] font-semibold text-slate-600">아직 만든 문제가 없어요</p>
              <p className="mt-0.5 text-[11px] text-slate-400">그림을 올리고 유형을 고른 뒤 [선택한 유형으로 문제 만들기]를 눌러 주세요.</p>
            </div>
          ) : (
            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-0.5" data-testid="picture-item-list">
              {items.map((item, index) => {
                const problem = pictureItemProblem(item);
                const hasOptions = item.type === 'picture_word' || item.type === 'choice' || item.type === 'blank';
                return (
                  <div
                    key={`${item.pageId || 'page'}-${item.type}-${index}`}
                    className={`rounded-xl border bg-white p-2.5 ${problem ? 'border-amber-300' : 'border-slate-200'}`}
                    data-testid={`picture-item-${index}`}
                  >
                    <div className="flex gap-2">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.imageLabel || '교재 그림'}
                          className="h-16 w-16 shrink-0 rounded-lg border border-slate-100 object-cover"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1">
                          <TypeBadge type={item.type} />
                          <span className="text-[9.5px] font-bold text-slate-400">{index + 1}번</span>
                          {item.source === 'FALLBACK' && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">AI 없이 만든 틀</span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="문항 지우기"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <Input
                          value={item.prompt}
                          onChange={(e) => patchItem(index, { prompt: e.target.value })}
                          placeholder={item.type === 'order' || item.type === 'speak' ? '우리말 뜻 / 문제' : '문제'}
                          className="h-8 text-[12px]"
                          data-testid={`picture-prompt-${index}`}
                        />
                        <div className="flex gap-1">
                          <Input
                            value={item.answer}
                            onChange={(e) => changeAnswer(index, e.target.value)}
                            placeholder={item.type === 'order' || item.type === 'speak' ? '영어 문장 (정답)' : '정답'}
                            className="h-8 text-[12px] font-semibold"
                            data-testid={`picture-answer-${index}`}
                          />
                          {item.type === 'speak' && <span className="self-center text-[9.5px] text-slate-400">듣고 따라 말할 문장</span>}
                        </div>
                        {hasOptions && (
                          <div className="grid grid-cols-2 gap-1">
                            {(item.options && item.options.length ? item.options : ['']).map((option, oi) => (
                              <Input
                                key={`opt-${oi}`}
                                value={option}
                                onChange={(e) => (oi === 0 ? changeAnswer(index, e.target.value) : changeOption(index, oi, e.target.value))}
                                placeholder={oi === 0 ? '정답(보기 1)' : `오답 ${oi}`}
                                className={`h-7 text-[11.5px] ${oi === 0 ? 'font-semibold text-emerald-700' : ''}`}
                                data-testid={`picture-option-${index}-${oi}`}
                              />
                            ))}
                            {(item.options?.length || 0) < 4 && (
                              <button
                                type="button"
                                onClick={() => addOption(index)}
                                className="inline-flex items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 text-[10.5px] font-semibold text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
                              >
                                + 보기 추가
                              </button>
                            )}
                          </div>
                        )}
                        {item.type === 'order' && (
                          <p className="text-[9.5px] text-slate-400">단어 카드 {item.answer.split(' ').filter(Boolean).length}장으로 나옵니다.</p>
                        )}
                        {problem && <p className="text-[10.5px] font-semibold text-amber-700">{problem}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11.5px] font-semibold text-slate-600">세트 이름</span>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: The Rainy Day 그림책 12쪽"
                className="mt-1"
                data-testid="picture-set-title"
              />
            </label>
            <label className="block">
              <span className="text-[11.5px] font-semibold text-slate-600">학년·레벨</span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                data-testid="picture-set-level"
              >
                {SET_LEVELS.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={save}
              disabled={saving || !items.length || !!invalidItems.length || overBudget}
              className="gap-1.5"
              data-testid="picture-save"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              그림 문제 세트 저장
            </Button>
            {invalidItems.length > 0 && (
              <span className="text-[11px] font-semibold text-amber-700">
                {invalidItems.length}문항의 정답·보기를 채워야 저장돼요.
              </span>
            )}
            {overBudget && (
              <span className="text-[11px] font-semibold text-rose-600">
                그림이 너무 커요 ({bytesLabel(totalChars)}) — 그림 수를 줄여 주세요.
              </span>
            )}
            {!!saved && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700" data-testid="picture-saved-badge">
                <CheckCircle2 className="h-3.5 w-3.5" /> 저장됨 · {saved.title}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ─── STEP 4 ─── */}
      <Card className={`shadow-sm ${saved ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'}`}>
        <CardContent className="space-y-2.5 p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white ${saved ? 'bg-emerald-500' : 'bg-slate-300'}`}>4</span>
            게임·방탈출에 그림과 문제 함께 출제
          </p>
          {saved ? (
            <>
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                저장한 세트로 학생 화면에서 <b>왼쪽(폰은 위)에 그림</b>, <b>오른쪽(아래)에 문제</b>가 함께 나오고,
                정답이면 점수가 바로 올라갑니다. 아래 버튼을 학생에게 그대로 보내 주세요.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <a
                  href={savedLinks.escape}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                  data-testid="picture-open-escape"
                >
                  <DoorOpen className="h-3.5 w-3.5" /> 미로 방탈출로 열기
                </a>
                {usedGames.map((game) => (
                  <a
                    key={game.game}
                    href={savedLinks.game(game.game)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:text-indigo-700"
                    data-testid={`picture-open-${game.game}`}
                  >
                    <Gamepad2 className="h-3.5 w-3.5" /> {game.gameName}
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={() => copyText(savedLinks.escape, '방탈출')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
              >
                <Copy className="h-3.5 w-3.5" /> 학생에게 줄 방탈출 링크 복사
              </button>
            </>
          ) : (
            <div className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-500">
              <p className="flex items-start gap-1"><ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" /> 저장하면 <b className="text-slate-700">그림 보고 단어 고르기</b> 게임에 그림 카드 대신 교재 그림이 나옵니다.</p>
              <p className="flex items-start gap-1"><ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" /> 4지선다·빈칸·어순·따라 말하기 게임에서도 같은 그림이 함께 보입니다.</p>
              <p className="flex items-start gap-1"><ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" /> 미로 방탈출 잠긴 문에도 그림+문제가 나오고, 정답이면 <b className="text-slate-700">100점</b>이 바로 올라갑니다.</p>
              <p className="mt-1 flex items-center gap-1 text-[10.5px] text-slate-400">
                <Link2 className="h-3 w-3" /> 세트를 고치면 게임에도 바로 반영돼요.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
