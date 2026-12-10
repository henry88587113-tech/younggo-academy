import React, { useEffect, useState } from 'react';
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
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Copy,
  Check,
  Sparkles,
  Loader2,
  PhoneCall,
  Trophy,
} from 'lucide-react';
import { gradeTrialSession, buildLevelTrialText } from '@/lib/trialQuiz';
import { copyText } from '@/lib/parentReport';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import GameRunner from '@/components/game/GameRunner';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';
import { GAME_META, GAME_CODES } from '@/lib/gameMeta';
import { onLaunchTrial } from '@/lib/trialLauncher';
import { academySite_getTrialQuiz, academySite_checkTrialAnswer } from '@/lib/academySite';

/**
 * AcademyGrowthSection
 * 학원 공개 사이트의 신규 학부모/원생 유입 구간.
 *  - 🎮 레벨별 무료 체험: 초등/중등/고등/수능 × 8종 게임 실제 문제 3개 → 결과 카드 → 상담 신청
 *  - 📱 학원 전용 앱 설치 안내
 *  - 🏆 배틀링고 전국 대항전
 * 6개 공개 템플릿 공통으로 footer 직전에 삽입된다.
 */
export default function AcademyGrowthSection({ academy, config }) {
  const [open, setOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [launch, setLaunch] = useState({ level: '중등', gameCode: 'GAME-006' });
  const academyName = academy?.academy_name || '학원';
  const aiTutorEnabled = useAiTutorSetting(academy?.id);
  const brandPrimary = academy?.primary_color || '#2563EB';
  const brandSecondary = academy?.secondary_color || '#EFF6FF';
  const primaryBg = { backgroundColor: brandPrimary };
  const primaryText = { color: brandPrimary };
  const secondaryBg = { backgroundColor: brandSecondary };

  useEffect(() => onLaunchTrial((payload = {}) => {
    setLaunch((prev) => ({
      level: LEVEL_TAGS.includes(payload.level) ? payload.level : prev.level,
      gameCode: GAME_CODES.includes(payload.gameCode) ? payload.gameCode : prev.gameCode,
    }));
    setOpen(true);
  }), []);

  return (
    <section id="level-trial" className="py-16 sm:py-20 bg-white border-t border-slate-100">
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
            우리 아이 수준, 2분이면 확인됩니다
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            초등 · 중등 · 고등 · 수능, 초등 교재용 · 수능시험 교재용 중에서 고르면 실제 게임 문제 3개로 레벨과 학습 성향을 바로 진단해 드려요.
          </p>
        </div>

        {/* 🎙️ AI 아바타 영어 튜터 — 가입 없이 1분 대화 체험 (프리미엄 기능, 원장님 ON/OFF 반영) */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => { if (aiTutorEnabled) setTutorOpen(true); }}
            disabled={!aiTutorEnabled}
            className={`w-full overflow-hidden rounded-2xl p-5 text-left shadow-sm transition ${
              aiTutorEnabled ? 'text-white hover:-translate-y-0.5 hover:shadow-md' : 'cursor-not-allowed bg-slate-100 text-slate-500'
            }`}
            style={aiTutorEnabled ? { background: `linear-gradient(120deg, #1e293b 0%, ${brandPrimary} 62%, #7c3aed 100%)` } : undefined}
            data-testid="public-ai-tutor-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${aiTutorEnabled ? 'bg-white/15' : 'bg-white'}`}>🎙️</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">🎙️ AI 아바타 영어 튜터</h3>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${aiTutorEnabled ? 'bg-white/20' : 'bg-slate-200 text-slate-600'}`}>프리미엄</span>
                    {aiTutorEnabled && (
                      <span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100">가입 없이 체험</span>
                    )}
                  </div>
                  <p className={`mt-1 text-xs leading-relaxed ${aiTutorEnabled ? 'text-white/80' : 'text-slate-500'}`}>
                    {aiTutorEnabled
                      ? '3D 아바타 Ava와 영어로 1분 대화 — 틀린 문장은 바로 교정하고, 발음은 소리로 들려줘요.'
                      : 'AI 아바타 튜터는 원장님이 켜면 이 자리에서 바로 체험할 수 있습니다.'}
                  </p>
                  <p className={`mt-1 flex items-center gap-1 text-[10px] ${aiTutorEnabled ? 'text-white/60' : 'text-slate-400'}`}>
                    실시간 음성 대화 · 자기소개 · 카페 주문 · 학교 생활 · 자유 토픽
                  </p>
                </div>
              </div>
              {aiTutorEnabled && (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold">
                  대화 시작하기 <ArrowRight className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={primaryBg}>
                <Gamepad2 className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900">🎮 레벨별 무료 체험</h3>
                  <Badge variant="outline" className="text-[10px]" style={{ ...primaryText, borderColor: 'currentColor' }}>
                    가입 없이
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  초등·중등·고등·수능 + 초등 교재용·수능시험 교재용 × 8종 게임에서 골라 실제 문제 3개를 풀어 보세요.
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

          <a
            href={`https://battlelingo.com/tournament?utm_source=playon&utm_medium=academy_site&academy=${encodeURIComponent(academyName)}&academy_code=${encodeURIComponent(academy?.academy_code || '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm hover:shadow-md transition-shadow block"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">🏆 배틀링고 전국 대항전</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {academyName} 학생들이 학원 대표로 전국 랭킹에 도전합니다.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                  대회 둘러보기 <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </a>
        </div>
      </div>

      <Dialog open={tutorOpen} onOpenChange={setTutorOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-4 sm:max-w-5xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="text-lg">🎙️</span>
              {academyName} · AI 아바타 영어 튜터 체험
            </DialogTitle>
          </DialogHeader>
          <AiTutorPanel
            variant="guest"
            academyName={academyName}
            academyCode={academy?.academy_code || ''}
            primaryColor={brandPrimary}
          />
        </DialogContent>
      </Dialog>

      <AcademyTrialModal
        open={open}
        onOpenChange={setOpen}
        academy={academy}
        config={config}
        initialLevel={launch.level}
        initialGameCode={launch.gameCode}
      />
    </section>
  );
}

const GAME_LIST = GAME_CODES.map((code) => ({ code, ...GAME_META[code] }));

function AcademyTrialModal({ open, onOpenChange, academy, initialLevel, initialGameCode }) {
  const academyName = academy?.academy_name || '학원';
  const academyCode = academy?.academy_code;
  const brandPrimary = academy?.primary_color || '#2563EB';
  const brandSecondary = academy?.secondary_color || '#EFF6FF';
  const primaryBg = { backgroundColor: brandPrimary };
  const primaryText = { color: brandPrimary };
  const secondaryBg = { backgroundColor: brandSecondary };

  const [step, setStep] = useState('setup'); // setup | quiz | result | consult | done
  const [level, setLevel] = useState(initialLevel || '중등');
  const [gameCode, setGameCode] = useState(initialGameCode || 'GAME-006');
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [result, setResult] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', note: '' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep('setup');
    setLevel(initialLevel || '중등');
    setGameCode(initialGameCode || 'GAME-006');
    setQuestions([]);
    setResult(null);
    setCopied(false);
    setForm({ name: '', phone: '', note: '' });
    setFormError(null);
    setSubmitting(false);
  }, [open, initialLevel, initialGameCode]);

  async function startQuiz() {
    setLoading(true);
    setLoadError(null);
    const res = await academySite_getTrialQuiz({ academy_code: academyCode, level, game_code: gameCode });
    setLoading(false);
    if (!res?.success || !res.data?.questions?.length) {
      setLoadError(res?.error_message || '문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    setQuestions(res.data.questions);
    setStartedAt(Date.now());
    setRunKey((k) => k + 1);
    setStep('quiz');
  }

  async function checkAnswer(question, submitted) {
    const res = await academySite_checkTrialAnswer({ question_id: question.id, submitted_answer: submitted });
    if (!res?.success) {
      return { error: res?.error_message || '채점에 실패했습니다.' };
    }
    return {
      is_correct: res.data.is_correct,
      correct_answer: res.data.correct_answer,
      explanation: res.data.explanation,
    };
  }

  function finishTrial(summary) {
    const secs = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    setElapsed(secs);
    setResult(
      gradeTrialSession({
        correct: summary.correct,
        total: summary.total,
        level,
        gameCategory: GAME_META[gameCode]?.category === '듣기' ? 'LISTENING'
          : GAME_META[gameCode]?.category === '문법' ? 'GRAMMAR'
            : GAME_META[gameCode]?.category === '문장' ? 'SENTENCE'
              : GAME_META[gameCode]?.category === '시각' ? 'VISUAL' : 'VOCABULARY',
        elapsedSeconds: secs,
      })
    );
    setStep('result');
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
        message: `[레벨 체험] ${academyName} · ${form.name.trim()} · ${level} · ${GAME_META[gameCode]?.game_name} · 결과 ${result.correct}/${result.total} (${result.levelResult.label} / ${result.style.label})${form.note.trim() ? ` · ${form.note.trim()}` : ''}`,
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
    const ok = await copyText(buildLevelTrialText({ academyName, result }));
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Gamepad2 className="w-4 h-4" style={primaryText} />
            {academyName} · 레벨별 무료 체험
          </DialogTitle>
        </DialogHeader>

        {step === 'setup' && (
          <div className="space-y-5">
            <div className="rounded-xl p-4" style={secondaryBg}>
              <p className="text-sm font-semibold text-slate-900">3문제 · 2분이면 끝나요</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                레벨·교재와 게임을 고르면 실제 학습 문제로 진단합니다. 가입 없이 바로 시작할 수 있어요.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">① 레벨 선택</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LEVEL_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLevel(tag)}
                    className={`rounded-xl border-2 px-2 py-3 text-center transition-colors ${
                      level === tag ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-sm font-bold text-slate-900">{tag}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{LEVEL_META[tag].desc.split(' · ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">② 게임 선택</p>
              <div className="grid grid-cols-2 gap-2">
                {GAME_LIST.map((g) => (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => setGameCode(g.code)}
                    className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                      gameCode === g.code ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-xs font-bold text-slate-900">{g.game_name}</span>
                    <span className="block text-[10px] text-slate-400 font-mono">{g.code}</span>
                  </button>
                ))}
              </div>
            </div>

            {loadError && <p className="text-xs text-rose-600">{loadError}</p>}

            <Button className="w-full" style={primaryBg} onClick={startQuiz} disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <ArrowRight className="w-4 h-4 mr-1.5" />}
              {level} · {GAME_META[gameCode]?.game_name} 체험 시작
            </Button>
          </div>
        )}

        {step === 'quiz' && (
          <div className="py-2">
            <GameRunner
              key={runKey}
              gameCode={gameCode}
              gameName={GAME_META[gameCode]?.game_name || gameCode}
              level={level}
              questions={questions}
              compact
              onAnswer={checkAnswer}
              onFinish={finishTrial}
              onExit={() => onOpenChange(false)}
              exitLabel="닫기"
              onRestart={startQuiz}
            />
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <div className="rounded-2xl p-5 text-center" style={secondaryBg}>
              <p className="text-xs font-semibold" style={primaryText}>체험 결과 · {level}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {result.correct}<span className="text-base text-slate-400"> / {result.total}</span>
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-1">{result.levelResult.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">{result.summary} · {elapsed}초</p>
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
              <Button variant="outline" className="flex-1" onClick={() => setStep('setup')}>
                <RotateCcw className="w-4 h-4 mr-1.5" />
                다른 레벨 해 보기
              </Button>
              <Button className="flex-1" style={primaryBg} onClick={() => setStep('consult')}>
                <PhoneCall className="w-4 h-4 mr-1.5" />
                상담 신청
              </Button>
            </div>
          </div>
        )}

        {step === 'consult' && result && (
          <form onSubmit={submitConsult} className="space-y-3">
            <p className="text-xs text-slate-500 leading-relaxed">
              {academyName}에서 {result.levelResult.label} 수준에 맞춰 상담해 드립니다.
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
              진단 결과 카드도 함께 전달됩니다.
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
