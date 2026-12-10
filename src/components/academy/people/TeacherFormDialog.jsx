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

const STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export default function TeacherFormDialog({ open, onOpenChange, initial, onSubmit }) {
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({
        teacher_name: initial?.teacher_name || '',
        teacher_code: initial?.teacher_code || '',
        status: initial?.status || 'ACTIVE',
      });
    }
  }, [open, initial]);

  if (!form) return null;
  const isEdit = !!initial;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.teacher_name.trim()) return;
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? '강사 수정' : '강사 생성'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>강사 이름 *</Label>
            <Input
              value={form.teacher_name}
              onChange={(e) => set('teacher_name', e.target.value)}
            />
          </div>
          <div>
            <Label>강사 코드</Label>
            <Input
              value={form.teacher_code}
              onChange={(e) => set('teacher_code', e.target.value)}
              placeholder="학원 내부 코드"
            />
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