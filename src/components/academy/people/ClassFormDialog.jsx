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
import { DAY_KEYS, DAY_LABEL, normalizeDays, isTimeString } from '@/lib/academyTimetable';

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
        days: normalizeDays(initial?.days),
        start_time: initial?.start_time || '',
        end_time: initial?.end_time || '',
        room: initial?.room || '',
      });
    }
  }, [open, initial]);

  if (!form) return null;
  const isEdit = !!initial;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleDay = (d) => {
    setForm((f) => {
      const has = (f.days || []).includes(d);
      const days = has ? f.days.filter((x) => x !== d) : [...(f.days || []), d];
      return { ...f, days: normalizeDays(days) };
    });
  };

  const timeBad = isTimeString(form.start_time) && isTimeString(form.end_time) && form.start_time >= form.end_time;

  const handleSubmit = () => {
    if (!form.class_name.trim()) return;
    if (timeBad) return;
    onSubmit({
      ...form,
      start_time: isTimeString(form.start_time) ? form.start_time : '',
      end_time: isTimeString(form.end_time) ? form.end_time : '',
      days: normalizeDays(form.days),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? '반 수정' : '반 생성'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>반 이름 *</Label>
            <Input
              value={form.class_name}
              onChange={(e) => set('class_name', e.target.value)}
              placeholder="예: 월수금 초등 기초"
              data-testid="class-form-name"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>반 코드</Label>
              <Input
                value={form.class_code}
                onChange={(e) => set('class_code', e.target.value)}
                placeholder="학원 내부 코드"
              />
            </div>
            <div>
              <Label>교실 (선택)</Label>
              <Input
                value={form.room}
                onChange={(e) => set('room', e.target.value)}
                placeholder="예: 1교실"
              />
            </div>
          </div>

          {/* 수업 요일 — 큰 칩 버튼 */}
          <div>
            <Label>수업 요일</Label>
            <div className="mt-1.5 grid grid-cols-7 gap-1.5">
              {DAY_KEYS.map((d) => {
                const on = (form.days || []).includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    data-testid={`class-day-${d}`}
                    className={`h-10 rounded-xl border text-[15px] font-bold transition-colors ${
                      on
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {DAY_LABEL[d]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>시작 시간</Label>
              <Input
                type="time"
                value={form.start_time}
                onChange={(e) => set('start_time', e.target.value)}
                data-testid="class-form-start"
              />
            </div>
            <div>
              <Label>종료 시간</Label>
              <Input
                type="time"
                value={form.end_time}
                onChange={(e) => set('end_time', e.target.value)}
                data-testid="class-form-end"
              />
            </div>
          </div>
          {timeBad && (
            <p className="text-xs font-semibold text-rose-600">종료 시간은 시작 시간보다 늦어야 합니다.</p>
          )}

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
          <Button onClick={handleSubmit} disabled={timeBad} data-testid="class-form-save">
            {isEdit ? '수정' : '생성'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
