import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Mail, Link2, CheckCircle2 } from 'lucide-react';

/**
 * LinkAccountDialog
 * StudentProfile / TeacherProfile 에 로그인 계정을 연결하는 공용 Dialog.
 * 기존 student_linkAccount / teacher_linkAccount backend를 그대로 사용한다.
 * academy_id, user_id는 서버에서 결정하며 client에서 전송하지 않는다.
 *
 * Props:
 *   open, onOpenChange
 *   profile: { id, name, linked_email, user_id }
 *   role: 'STUDENT' | 'TEACHER'
 *   onLink: async ({ profile_id, user_email }) => result
 *   onLinked: () => void  (연결 성공 후 목록 새로고침)
 */
export default function LinkAccountDialog({
  open,
  onOpenChange,
  profile,
  role,
  onLink,
  onLinked,
}) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setEmail('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  if (!profile) return null;

  const isLinked = !!profile.user_id;
  const displayName = profile.student_name || profile.teacher_name || '프로필';
  const roleLabel = role === 'STUDENT' ? '학생' : '강사';

  const handleSubmit = async () => {
    if (!email.trim()) {
      setError('이메일을 입력해주세요.');
      return;
    }
    setSubmitting(true);
    setError(null);

    const res = await onLink({
      profile_id: profile.id,
      user_email: email.trim(),
    });

    setSubmitting(false);

    if (res.success) {
      onLinked();
      onOpenChange(false);
    } else {
      setError(res.error_message || '계정 연결에 실패했습니다.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-600" />
            {roleLabel} 계정 연결
          </DialogTitle>
          <DialogDescription>
            {displayName} {roleLabel}에게 로그인 계정을 연결합니다.
          </DialogDescription>
        </DialogHeader>

        {isLinked && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <div className="text-sm">
              <p className="font-medium text-emerald-800">이미 연결됨</p>
              <p className="text-xs text-emerald-600">{profile.linked_email || '이메일 정보 없음'}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label>연결할 계정 이메일</Label>
          <div className="relative">
            <Mail className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
            <Input
              className="pl-8"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="가입된 이메일 주소"
              disabled={submitting}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !submitting) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
          </div>
          <p className="text-xs text-slate-400">
            해당 이메일로 가입된 사용자가 있어야 연결할 수 있습니다.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            취소
          </Button>
          <Button onClick={handleSubmit} disabled={submitting || !email.trim()}>
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : '계정 연결'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}