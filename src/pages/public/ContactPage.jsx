import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Send, CheckCircle2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';

const EMPTY = {
  academy_name: '',
  contact_name: '',
  phone: '',
  email: '',
  student_count: '',
  message: '',
};

export default function ContactPage() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const validate = () => {
    const next = {};
    if (!form.academy_name.trim()) next.academy_name = '학원명을 입력해주세요.';
    if (!form.contact_name.trim()) next.contact_name = '담당자명을 입력해주세요.';
    if (!form.email.trim()) next.email = '이메일을 입력해주세요.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = '올바른 이메일 형식이 아닙니다.';
    if (!form.message.trim()) next.message = '문의 내용을 입력해주세요.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await base44.entities.ContactInquiry.create({
        academy_name: form.academy_name.trim(),
        contact_name: form.contact_name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        student_count: form.student_count.trim(),
        message: form.message.trim(),
        status: 'NEW',
      });
      setDone(true);
    } catch (err) {
      setErrors({ form: err?.message || '문의 접수 중 오류가 발생했습니다.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-emerald-50 flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-600" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">문의가 접수되었습니다</h1>
          <p className="mt-2 text-sm text-slate-500">
            확인 후 플레이온 팀이 입력해주신 연락처로 안내해 드립니다.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/">
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              메인으로
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">도입 문의</h1>
        <p className="mt-2 text-slate-500">아래 정보를 남겨주시면 도입 안내를 드립니다.</p>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <form onSubmit={submit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="academy_name">학원명 *</Label>
                <Input id="academy_name" value={form.academy_name} onChange={(e) => set('academy_name', e.target.value)} />
                {errors.academy_name && <p className="text-xs text-red-600">{errors.academy_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact_name">담당자명 *</Label>
                <Input id="contact_name" value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} />
                {errors.contact_name && <p className="text-xs text-red-600">{errors.contact_name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">연락처</Label>
                <Input id="phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="010-0000-0000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">이메일 *</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
                {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="student_count">예상 학생 수</Label>
                <Input id="student_count" value={form.student_count} onChange={(e) => set('student_count', e.target.value)} placeholder="예) 50" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="message">문의 내용 *</Label>
                <Textarea id="message" rows={5} value={form.message} onChange={(e) => set('message', e.target.value)} />
                {errors.message && <p className="text-xs text-red-600">{errors.message}</p>}
              </div>
            </div>

            {errors.form && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {errors.form}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700">
                <Send className="w-4 h-4 mr-1.5" />
                {submitting ? '접수 중...' : '문의 접수'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}