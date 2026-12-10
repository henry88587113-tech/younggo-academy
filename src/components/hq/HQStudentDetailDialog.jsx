import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { StudentStatusBadge, AccountLinkBadge } from '@/components/academy/people/PeopleBadges';

/**
 * HQ 학생 상세 다이얼로그 (읽기 전용).
 * 민감정보 대량 노출 금지 — 기본 프로필 정보만 표시.
 */
export default function HQStudentDetailDialog({ student, open, onOpenChange }) {
  if (!student) return null;

  const fields = [
    { label: '학생명', value: student.student_name || '-' },
    { label: '학생번호', value: student.student_number || '-' },
    { label: '닉네임', value: student.nickname || '-' },
    { label: '학원', value: `${student.academy_name || '-'} (${student.academy_code || '-'})` },
    { label: '레벨', value: student.level || '-' },
    { label: '반', value: student.class_name || '미배정' },
    { label: '상태', value: <StudentStatusBadge value={student.status} /> },
    {
      label: '계정 연결',
      value: <AccountLinkBadge linked={!!student.user_id} email={student.linked_email} />,
    },
    {
      label: '생성일',
      value: student.created_date
        ? new Date(student.created_date).toLocaleString('ko-KR')
        : '-',
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>학생 상세</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {fields.map((f, i) => (
            <div key={i} className="flex items-start justify-between gap-4 text-sm">
              <span className="text-slate-500 shrink-0">{f.label}</span>
              <span className="text-slate-900 font-medium text-right">{f.value}</span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}