import React, { useState, useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { question_createGlobal, question_updateGlobal } from '@/lib/hqQuestions';
import { gameCatalog_list } from '@/lib/academyQuestions';

const EMPTY = {
  game_code: '',
  question_type: 'MULTIPLE_CHOICE',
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

export default function HQQuestionFormDialog({ question, onClose, onChanged }) {
  const { toast } = useToast();
  const [games, setGames] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const isEdit = !!question;

  useEffect(() => {
    (async () => {
      const res = await gameCatalog_list();
      if (res.success) setGames(res.data.games);
    })();
  }, []);

  useEffect(() => {
    if (question) {
      setForm({
        game_code: question.game_code || '',
        question_type: question.question_type || 'MULTIPLE_CHOICE',
        question_text: question.question_text || '',
        answer: question.answer || '',
        option_1: question.option_1 || '',
        option_2: question.option_2 || '',
        option_3: question.option_3 || '',
        option_4: question.option_4 || '',
        explanation: question.explanation || '',
        category: question.category || '',
        level: question.level || '',
        image_url: question.image_url || '',
        audio_url: question.audio_url || '',
        extra_data: question.extra_data ? JSON.stringify(question.extra_data, null, 2) : '',
        status: question.status || 'ACTIVE',
        id: question.id,
      });
    }
  }, [question]);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.question_text || !form.answer || !form.game_code) {
      toast({ title: '필수 항목 누락', description: 'game_code, question_text, answer 는 필수입니다.', variant: 'destructive' });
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
    const res = isEdit ? await question_updateGlobal(payload) : await question_createGlobal(payload);
    if (res.success) {
      toast({ title: isEdit ? 'GLOBAL 문제 수정 완료' : 'GLOBAL 문제 생성 완료' });
      onChanged();
      onClose();
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold">{isEdit ? 'GLOBAL 문제 수정' : 'GLOBAL 문제 생성'}</h2>
            <p className="text-xs text-slate-400">본사 공통 문제 · 모든 학원에 노출</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>게임 *</Label>
              <Select value={form.game_code} onValueChange={(v) => {
                const g = games.find((x) => x.game_code === v);
                set('game_code', v);
                if (g) set('question_type', g.question_type);
              }}>
                <SelectTrigger><SelectValue placeholder="게임 선택" /></SelectTrigger>
                <SelectContent>
                  {games.map((g) => (
                    <SelectItem key={g.game_code} value={g.game_code}>
                      {g.game_code} · {g.game_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>문제 타입</Label>
              <Input value={form.question_type} onChange={(e) => set('question_type', e.target.value)} />
            </div>
          </div>
          <div>
            <Label>문제 텍스트 *</Label>
            <Textarea value={form.question_text} onChange={(e) => set('question_text', e.target.value)} rows={2} />
          </div>
          <div>
            <Label>정답 *</Label>
            <Input value={form.answer} onChange={(e) => set('answer', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {['option_1', 'option_2', 'option_3', 'option_4'].map((k) => (
              <div key={k}>
                <Label>{k.replace('_', ' ')}</Label>
                <Input value={form[k]} onChange={(e) => set(k, e.target.value)} />
              </div>
            ))}
          </div>
          <div>
            <Label>해설</Label>
            <Textarea value={form.explanation} onChange={(e) => set('explanation', e.target.value)} rows={2} />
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
          <div>
            <Label>상태</Label>
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200">
          <Button variant="outline" onClick={onClose}>취소</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            저장
          </Button>
        </div>
      </div>
    </div>
  );
}