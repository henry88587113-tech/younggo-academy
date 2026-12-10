import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Gamepad2,
  Timer,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Copy,
  Check,
  Sparkles,
  Loader2,
  PhoneCall,
  Trophy,
  Star,
} from 'lucide-react';
import { TRIAL_QUESTIONS, TRIAL_SECONDS, gradeTrial, buildTrialResultText } from '@/lib/trialQuiz';
import { copyText } from '@/lib/parentReport';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';

/**
 * AcademyGrowthSection
 * 학원 공개 사이트의 신규 학부모/원생 유입 구간.
 *  - 🎮 2분 무료 영어 레벨·성향 체험 (가입 없이 3문제 → 결과 카드 → 상담 신청)
 *  - 📱 학원 전용 앱 설치 안내
 * 6개 공개 템플릿 공통으로 footer 직전에 삽입된다.
 */
export default function AcademyGrowthSection({ academy }) {
  const [trialOpen, setTrialOpen] = useState(false);
  const academyName = academy?.academy_name || '학원';
  const brandPrimary = academy?.primary_color || '#2563EB';
  const brandSecondary = academy?.secondary_color || '#EFF6FF';
  const primaryBg = { backgroundColor: brandPrimary };
  const primaryText = { color: brandPrimary };
  const secondaryBg = { backgroundColor: brandSecondary };

  return (
    <section className="py-16 sm:py-20 bg-white border-t border-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-9">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{ ...secondaryBg, ...primaryText }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            처음 오셨나요?
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
            우리 아이, 2분이면 수준이 보입니다
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            가입 없이 3문제만 풀면 레벨과 학습 성향을 바로 알려 드려요.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setTrialOpen(true)}
            className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <Gamepad2 className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900">🎮 2분 무료 체험</h3>
                  <Badge variant="outline" className="text-[10px]" style={{ ...primaryText, borderColor: 'currentColor' }}>
                    가입 없이
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  어휘·문법·독해 3문제로 영어 레벨과 학습 성향을 확인하고,
                  우리 아이에게 맞는 반을 추천받으세요.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={primaryText}>
                  체험 시작하기 <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </button>

          <AcademyAppInstall
            academyName={academyName}
            academyCode={academy?.academy_code}
            logoUrl={academy?.logo_url}
            primaryColor={academy?.primary_color || '#2563EB'}
            variant="card"
          />
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">🏆 배틀링고 전국 대항전</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {academyName} 학생들은 학원 대표로 전국 랭킹에 도전합니다.
              </p>
            </div>
          </div>
          <a
            href="https://battlelingo.com/tournament?utm_source=playon&utm_medium=academy_site"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            대회 둘러보기
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <AcademyTrialModal
        open={trialOpen}
        onOpenChange={setTrialOpen}
        academy={academy}
      />
    </section>
  );
}

function AcademyTrialModal({ open, onOpenChange, academy }) {
  const academyName = academy?.academy_name || '학원';
  const brandPrimary = academy?.primary_color || '#2563EB';
  const brandSecondary = academy?.secondary_color || '#EFF6FF';
  const primaryBg = { backgroundColor: brandPrimary };
  const primaryText = { color: brandPrimary };
  const secondaryBg = { backgroundColor: brandSecondary };
  const [step, setStep] = useState('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [secondsLeft, setSecondsLeft] = useState(TRIAL_SECONDS);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', note: '' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setStep('intro');
    setIndex(0);
    setAnswers([]);
    setSecondsLeft(TRIAL_SECONDS);
    setCopied(false);
    setForm({ name: '', phone: '', note: '' });
    setFormError(null);
    setSubmitting(false);
  }, [open]);

  useEffect(() => {
    if (step !== 'quiz') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          setStep('result');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const result = useMemo(
    () => gradeTrial(answers, TRIAL_SECONDS - secondsLeft),
    [answers, secondsLeft]
  );

  function choose(optionIndex) {
    const next = [...answers];
    next[index] = optionIndex;
    setAnswers(next);
    if (index < TRIAL_QUESTIONS.length - 1) {
      setIndex(index + 1);
    } else {
      setStep('result');
    }
  }

  async function submitConsult(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('학생 이름을 입력해 주세요.');
      return;
    }
    if (!/^[0-9+\-\s]{8,}$/.test(form.phone.trim())) {
      setFormError('연락 가능한 전화번호를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await base44.entities.ContactInquiry.create({
        academy_name: academyName,
        contact_name: form.name.trim(),
        phone: form.phone.trim(),
        email: '',
        student_count: '1',
        message: `[2분 무료 체험] ${academyName} · ${form.name.trim()} · 결과 ${result.correct}/${result.total} (${result.level.label} / ${result.style.label})${form.note.trim() ? ` · ${form.note.trim()}` : ''}`,
        status: 'NEW',
      });
      setStep('done');
    } catch (err) {
      setFormError(err?.message || '상담 신청에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onCopyResult() {
    const ok = await copyText(buildTrialResultText({ academyName, studentName: form.name, result }));
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  }

  const q = TRIAL_QUESTIONS[index];
  const mm = String(Math.floor(secondsLeft / 60)).padStart(1, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Gamepad2 className="w-4 h-4" style={primaryText} />
            {academyName} · 2분 무료 영어 체험
          </DialogTitle>
        </DialogHeader>

        {step === 'intro' && (
          <div className="space-y-4">
            <div className="rounded-xl p-5 text-center" style={{ ...secondaryBg }}>
              <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center" style={primaryBg}>
                <Star className="w-7 h-7 text-white" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900">3문제 · 2분이면 끝나요</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                정답 수와 풀이 속도로 영어 레벨과 학습 성향을 분석해 드립니다.
                <br />
                가입 없이 바로 시작할 수 있어요.
              </p>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> 어휘 · 문법 · 독해 각 1문제</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> 결과 카드 + 추천 반 안내</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> 원하면 상담 신청까지 한 번에</li>
            </ul>
            <Button className="w-full" style={primaryBg} onClick={() => setStep('quiz')}>
              체험 시작하기
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        )}

        {step === 'quiz' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span style={primaryText}>{index + 1}</span> / {TRIAL_QUESTIONS.length}
                <Badge variant="outline" className="ml-1 text-[10px]">{q.typeLabel}</Badge>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-mono font-semibold ${secondsLeft <= 20 ? 'text-rose-600' : 'text-slate-500'}`}
              >
                <Timer className="w-3.5 h-3.5" />
                {mm}:{ss}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ ...primaryBg, width: `${((index + 1) / TRIAL_QUESTIONS.length) * 100}%` }}
              />
            </div>

            <p className="text-sm font-semibold text-slate-900 leading-relaxed">{q.prompt}</p>

            <div className="space-y-2">
              {q.options.map((opt, i) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => choose(i)}
                  className="w-full text-left rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 hover:border-slate-400 hover:bg-slate-50 transition-colors"
                >
                  <span className="inline-flex w-5 h-5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500 items-center justify-center mr-2">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {opt}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">시간이 끝나면 지금까지의 답으로 결과를 보여 드려요.</p>
          </div>
        )}

        {step === 'result' && (
          <div className="space-y-4">
            <div className="rounded-2xl p-5 text-center" style={secondaryBg}>
              <p className="text-xs font-semibold" style={primaryText}>체험 결과</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {result.correct}<span className="text-base text-slate-400"> / {result.total}</span>
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{result.level.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">{result.summary}</p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500">학습 성향</p>
              <p className="text-sm font-bold text-slate-900">{result.style.label}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{result.style.desc}</p>
              <p className="text-xs text-slate-600 pt-1 border-t border-slate-100">
                추천: <b>{result.recommend}</b>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" className="flex-1" onClick={onCopyResult}>
                {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copied ? '복사됨' : '결과 복사'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => { setStep('intro'); setIndex(0); setAnswers([]); setSecondsLeft(TRIAL_SECONDS); }}>
                <RotateCcw className="w-4 h-4 mr-1.5" />
                다시 하기
              </Button>
              <Button className="flex-1" style={primaryBg} onClick={() => setStep('consult')}>
                <PhoneCall className="w-4 h-4 mr-1.5" />
                상담 신청
              </Button>
            </div>
          </div>
        )}

        {step === 'consult' && (
          <form onSubmit={submitConsult} className="space-y-3">
            <p className="text-xs text-slate-500 leading-relaxed">
              {academyName}에서 {result.level.label} 수준에 맞춰 상담해 드립니다.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="trial-name">학생 이름 *</Label>
              <Input
                id="trial-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="예) 박주은"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trial-phone">연락처 *</Label>
              <Input
                id="trial-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="010-0000-0000"
                inputMode="tel"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trial-note">궁금한 점 (선택)</Label>
              <Input
                id="trial-note"
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="예) 초등 5학년, 문법이 약해요"
              />
            </div>
            {formError && <p className="text-xs text-rose-600">{formError}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep('result')}>
                이전
              </Button>
              <Button type="submit" className="flex-1" style={primaryBg} disabled={submitting}>
                {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
                상담 신청 보내기
              </Button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="py-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">상담 신청이 접수되었습니다</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {academyName}에서 입력하신 연락처로 안내드립니다.
              <br />
              결과 카드도 함께 전달됩니다.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => onOpenChange(false)}>
              닫기
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
