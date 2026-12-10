import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';

const STATUSES = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

export default function ClassFormDialog({ open, onOpenChange, initial, teachers, onSubmit }) {
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({
        class_name: initial?.class_name || '',
        class_code: initial?.class_code || '',
        teacher_id: initial?.teacher_id || '',
        status: initial?.status || 'ACTIVE',
      });
    }
  }, [open, initial]);

  if (!form) return null;
  const isEdit = !!initial;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.class_name.trim()) return;
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? '반 수정' : '반 생성'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>반 이름 *</Label>
            <Input value={form.class_name} onChange={(e) => set('class_name', e.target.value)} />
          </div>
          <div>
            <Label>반 코드</Label>
            <Input
              value={form.class_code}
              onChange={(e) => set('class_code', e.target.value)}
              placeholder="학원 내부 코드"
            />
          </div>
          <div>
            <Label>담당 강사</Label>
            <Select
              value={form.teacher_id || 'none'}
              onValueChange={(v) => set('teacher_id', v === 'none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="미배정" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">미배정</SelectItem>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.teacher_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>상태</Label>
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button onClick={handleSubmit}>{isEdit ? '수정' : '생성'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}