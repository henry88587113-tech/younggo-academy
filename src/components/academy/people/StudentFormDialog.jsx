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

const STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED'];

export default function StudentFormDialog({ open, onOpenChange, initial, classes, onSubmit }) {
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({
        student_number: initial?.student_number || '',
        student_name: initial?.student_name || '',
        nickname: initial?.nickname || '',
        class_id: initial?.class_id || '',
        level: initial?.level || '',
        status: initial?.status || 'ACTIVE',
        checkin_pin: initial?.checkin_pin || '',
      });
    }
  }, [open, initial]);

  if (!form) return null;
  const isEdit = !!initial;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.student_name.trim()) return;
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? '학생 수정' : '학생 생성'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>학생 이름 *</Label>
            <Input
              value={form.student_name}
              onChange={(e) => set('student_name', e.target.value)}
            />
          </div>
          <div>
            <Label>학생 번호</Label>
            <Input
              value={form.student_number}
              onChange={(e) => set('student_number', e.target.value)}
              placeholder="학원 내부 번호"
            />
          </div>
          <div>
            <Label>닉네임</Label>
            <Input value={form.nickname} onChange={(e) => set('nickname', e.target.value)} />
          </div>
          <div>
            <Label>반</Label>
            <Select
              value={form.class_id || 'none'}
              onValueChange={(v) => set('class_id', v === 'none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="미배정" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">미배정</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.class_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>레벨</Label>
            <Input value={form.level} onChange={(e) => set('level', e.target.value)} />
          </div>
          <div>
            <Label>등하원 PIN (4자리 · 선택)</Label>
            <Input
              value={form.checkin_pin}
              inputMode="numeric"
              maxLength={4}
              onChange={(e) => set('checkin_pin', e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="비우면 학생 번호 끝 4자리 자동"
              className="font-mono tracking-widest"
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