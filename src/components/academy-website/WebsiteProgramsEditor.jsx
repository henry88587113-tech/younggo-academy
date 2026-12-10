import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

/**
 * WebsiteProgramsEditor
 * 교육 프로그램 관리 (최대 6개).
 * 추가/수정/삭제/순서 변경(위아래 버튼).
 */
export default function WebsiteProgramsEditor({ programs, onChange }) {
  const list = Array.isArray(programs) ? programs : [];

  const add = () => {
    if (list.length >= 6) return;
    onChange([...list, { title: '', description: '', badge: '' }]);
  };

  const update = (idx, field, value) => {
    onChange(list.map((p, i) => (i === idx ? { ...p, [field]: value } : p)));
  };

  const remove = (idx) => {
    onChange(list.filter((_, i) => i !== idx));
  };

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      {list.map((p, idx) => (
        <div key={idx} className="rounded-lg border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">프로그램 {idx + 1}</span>
            <div className="flex items-center gap-1">
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(idx, -1)} disabled={idx === 0}>
                <ArrowUp className="w-4 h-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(idx, 1)} disabled={idx === list.length - 1}>
                <ArrowDown className="w-4 h-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(idx)}>
                <Trash2 className="w-4 h-4 text-red-500" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>프로그램명</Label>
              <Input value={p.title || ''} onChange={(e) => update(idx, 'title', e.target.value)} placeholder="예: 초등 영어" />
            </div>
            <div className="space-y-1.5">
              <Label>배지 (선택)</Label>
              <Input value={p.badge || ''} onChange={(e) => update(idx, 'badge', e.target.value)} placeholder="예: BEST" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>설명</Label>
            <Textarea value={p.description || ''} onChange={(e) => update(idx, 'description', e.target.value)} placeholder="프로그램 설명" rows={2} />
          </div>
        </div>
      ))}
      {list.length < 6 && (
        <Button type="button" variant="outline" onClick={add} className="w-full">
          <Plus className="w-4 h-4 mr-1.5" />
          프로그램 추가
        </Button>
      )}
      {list.length === 0 && (
        <p className="text-xs text-slate-400 text-center py-4">등록된 프로그램이 없습니다. 프로그램을 추가해보세요.</p>
      )}
    </div>
  );
}