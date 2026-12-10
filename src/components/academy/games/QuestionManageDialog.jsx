import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Archive, ArchiveRestore, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { question_list, question_create, question_update, question_archive } from '@/lib/academyQuestions';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';

const CHOICE_TYPES = [
  'MULTIPLE_CHOICE', 'FILL_BLANK', 'CORRECT_SENTENCE', 'IMAGE_WORD',
  'LISTENING_CHOICE', 'MEANING_TO_WORD', 'WORD_TO_MEANING',
  'GRAMMAR_CHOICE', 'PRONUNCIATION_CHOICE',
];

const EMPTY = {
  question_text: '',
  answer: '',
  option_1: '',
  option_2: '',
  option_3: '',
  option_4: '',
  explanation: '',
  category: '',
  level: '',
  image_url: '',
  audio_url: '',
  extra_data: '',
  status: 'ACTIVE',
};

const OWNER_LABELS = {
  GLOBAL: { label: '본사 공통', style: 'bg-indigo-100 text-indigo-700' },
  ACADEMY: { label: '우리 학원', style: 'bg-emerald-100 text-emerald-700' },
  TEST: { label: '테스트', style: 'bg-slate-100 text-slate-600' },
};

export default function QuestionManageDialog({ game, onClose, onChanged }) {
  const { toast } = useToast();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [levelFilter, setLevelFilter] = useState('전체');

  const load = useCallback(async () => {
    if (!game) return;
    setLoading(true);
    const res = await question_list({ game_code: game.game_code, page_size: 500 });
    if (res.success) setQuestions(res.data.questions);
    setLoading(false);
  }, [game]);

  useEffect(() => {
    load();
  }, [load]);

  if (!game) return null;

  const isChoice = CHOICE_TYPES.includes(game.question_type);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const baseQuestions = showArchived ? questions : questions.filter((q) => q.status !== 'ARCHIVED');
  const levelCounts = baseQuestions.reduce((acc, q) => {
    const tag = q.level_tag || '미지정';
    acc[tag] = (acc[tag] || 0) + 1;
    return acc;
  }, {});
  const visibleQuestions = baseQuestions.filter((q) => levelFilter === '전체' || q.level_tag === levelFilter);

  const startNew = () => {
    setForm({ ...EMPTY, question_type: game.question_type, game_code: game.game_code });
    setEditing('new');
  };

  const startEdit = (q) => {
    setForm({
      question_text: q.question_text || '',
      answer: q.answer || '',
      option_1: q.option_1 || '',
      option_2: q.option_2 || '',
      option_3: q.option_3 || '',
      option_4: q.option_4 || '',
      explanation: q.explanation || '',
      category: q.category || '',
      level: q.level || '',
      image_url: q.image_url || '',
      audio_url: q.audio_url || '',
      extra_data: q.extra_data ? JSON.stringify(q.extra_data, null, 2) : '',
      status: q.status || 'ACTIVE',
      question_type: q.question_type,
      game_code: q.game_code,
      id: q.id,
    });
    setEditing(q);
  };

  const handleSave = async () => {
    if (!form.question_text || !form.answer) {
      toast({ title: '필수 항목 누락', description: 'question_text, answer 는 필수입니다.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload = { ...form };
    if (payload.extra_data && payload.extra_data.trim()) {
      try {
        payload.extra_data = JSON.parse(payload.extra_data);
      } catch {
        toast({ title: 'extra_data JSON 형식 오류', variant: 'destructive' });
        setSaving(false);
        return;
      }
    } else {
      delete payload.extra_data;
    }
    const res = editing === 'new' ? await question_create(payload) : await question_update(payload);
    if (res.success) {
      toast({ title: editing === 'new' ? '문제 생성 완료' : '문제 수정 완료' });
      setEditing(null);
      load();
      onChanged();
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleArchive = async (q) => {
    if (!confirm('이 문제를 보관함으로 이동할까요? (ARCHIVED)')) return;
    const res = await question_archive({ id: q.id });
    if (res.success) {
      toast({ title: '보관 완료', description: '문제가 보관함으로 이동했습니다.' });
      load();
      onChanged();
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
  };

  const handleRestore = async (q) => {
    const res = await question_update({ id: q.id, status: 'ACTIVE' });
    if (res.success) {
      toast({ title: '복구 완료', description: '문제가 ACTIVE 상태로 복구되었습니다.' });
      load();
      onChanged();
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold">{game.game_name} · 문제 관리</h2>
            <p className="text-xs text-slate-400 font-mono">
              {game.game_code} · {game.question_type}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {editing ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <div>
              <Label>문제 텍스트 *</Label>
              <Textarea
                value={form.question_text}
                onChange={(e) => set('question_text', e.target.value)}
                rows={2}
                placeholder="예: apple의 뜻은?"
              />
            </div>
            <div>
              <Label>정답 *</Label>
              <Input value={form.answer} onChange={(e) => set('answer', e.target.value)} placeholder="정답" />
            </div>
            {isChoice && (
              <div className="grid grid-cols-2 gap-3">
                {['option_1', 'option_2', 'option_3', 'option_4'].map((k) => (
                  <div key={k}>
                    <Label>{k.replace('_', ' ')}</Label>
                    <Input value={form[k]} onChange={(e) => set(k, e.target.value)} />
                  </div>
                ))}
              </div>
            )}
            <div>
              <Label>해설</Label>
              <Textarea
                value={form.explanation}
                onChange={(e) => set('explanation', e.target.value)}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>카테고리</Label>
                <Input value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="예: VOCABULARY" />
              </div>
              <div>
                <Label>레벨</Label>
                <Input value={form.level} onChange={(e) => set('level', e.target.value)} placeholder="예: 초급" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>이미지 URL</Label>
                <Input value={form.image_url} onChange={(e) => set('image_url', e.target.value)} />
              </div>
              <div>
                <Label>오디오 URL</Label>
                <Input value={form.audio_url} onChange={(e) => set('audio_url', e.target.value)} />
              </div>
            </div>
            <div>
              <Label>extra_data (JSON)</Label>
              <Textarea
                value={form.extra_data}
                onChange={(e) => set('extra_data', e.target.value)}
                rows={3}
                placeholder='예: {"sentence_parts":["I","go","to","school"]}'
                className="font-mono text-xs"
              />
            </div>
            <div>
              <Label>상태</Label>
              <Select value={form.status} onValueChange={(v) => set('status', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                  <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                취소
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                저장
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-3">
              <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
                <Switch checked={showArchived} onCheckedChange={setShowArchived} />
                보관함 포함
              </label>
              <Button size="sm" onClick={startNew}>
                <Plus className="w-4 h-4" /> 문제 추가
              </Button>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setLevelFilter('전체')}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  levelFilter === '전체' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500'
                }`}
              >
                전체 {baseQuestions.length}
              </button>
              {LEVEL_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setLevelFilter(tag)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    levelFilter === tag ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500'
                  }`}
                >
                  {LEVEL_META[tag]?.label || tag} {levelCounts[tag] || 0}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : visibleQuestions.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-8">
                {showArchived ? '문제가 없습니다.' : '문제가 없습니다. (보관함에 숨겨진 문제가 있을 수 있습니다)'}
              </p>
            ) : (
              <div className="space-y-2">
                {visibleQuestions.map((q) => {
                  const owner = OWNER_LABELS[q.owner_type] || { label: q.owner_type, style: 'bg-slate-100 text-slate-600' };
                  const isArchived = q.status === 'ARCHIVED';
                  const isGlobal = q.owner_type === 'GLOBAL';
                  return (
                    <div
                      key={q.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border border-slate-200 ${isArchived ? 'opacity-60' : ''}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className={owner.style}>{owner.label}</Badge>
                          {q.level_tag && (
                            <Badge variant="outline" className="border-slate-200 text-slate-500">{q.level_tag}</Badge>
                          )}
                          {isArchived && <Badge variant="outline">보관됨</Badge>}
                        </div>
                        <p className="text-sm font-medium text-slate-800 truncate">{q.question_text}</p>
                        <p className="text-xs text-slate-500">정답: {q.answer}</p>
                        {q.option_1 && (
                          <p className="text-xs text-slate-400 mt-0.5">
                            {[q.option_1, q.option_2, q.option_3, q.option_4].filter(Boolean).join(' / ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!isGlobal && !isArchived && (
                          <Button size="icon" variant="ghost" onClick={() => startEdit(q)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {!isGlobal && !isArchived && (
                          <Button size="icon" variant="ghost" onClick={() => handleArchive(q)} title="보관">
                            <Archive className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {!isGlobal && isArchived && (
                          <Button size="icon" variant="ghost" onClick={() => handleRestore(q)} title="복구">
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {isGlobal && (
                          <span className="text-xs text-slate-400 px-2">읽기 전용</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}