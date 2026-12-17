import React, { useMemo, useState } from 'react';
import { BarChart3, ClipboardCopy, Printer, CheckCircle2, Users, TrendingUp, Mic, GraduationCap } from 'lucide-react';
import { koreanCurriculum } from '@/data/koreanWebzine.js';
import { cn } from '@/lib/utils';

/**
 * KoreanProofReport — 40명 1년 실증 성과 비교 리포트 (2026-12-18 확정)
 *
 * 왜 만드나
 *  · 국내외 어학당·대학·교육기관에 "플레이온으로 1년 운영하면 이만큼 달라진다"를 숫자로 보여 주기 위한 자료.
 *  · 원장(#/academy/korean) · 본사(#/hq/korean) 화면에서 바로 인쇄/PDF 저장과 요약 복사가 되어야 한다.
 *
 * 값은 서버 집계(data.proof)를 그대로 쓴다 — 화면마다 다시 계산하지 않는다.
 */
function pct(n) {
  return `${Math.round(Number(n) || 0)}%`;
}

export default function KoreanProofReport({ proof, students = [], accent = '#B4232A', title = '1년 실증 성과 리포트', testId = 'korean-proof-report' }) {
  const [copied, setCopied] = useState(false);
  const curriculum = useMemo(() => koreanCurriculum(), []);

  const steps = useMemo(() => {
    const byId = {};
    for (const row of proof?.steps || []) byId[row.id] = row;
    return curriculum.map((step) => {
      const row = byId[step.id] || {};
      return {
        id: step.id,
        step: step.step,
        level: step.level,
        done: Number(row.done) || 0,
        percent: Number(row.percent) || 0,
      };
    });
  }, [curriculum, proof]);

  const target = Number(proof?.target) || 40;
  const total = Number(proof?.students) || 0;
  const tracked = Number(proof?.tracked) || 0;
  const weeklyRate = Number(proof?.weekly?.rate) || 0;
  const avatarRate = Number(proof?.avatar?.rate) || 0;
  const intake = Number(proof?.intake_avg) || 0;
  const now = Number(proof?.game_avg) || 0;
  const delta = Number(proof?.delta) || 0;
  const maxDone = Math.max(1, ...steps.map((s) => s.done));

  const summary = useMemo(() => {
    const lines = [
      `코리언클릭 국제교육원 × PLAYON — ${title}`,
      `· 정원 ${target}명 기준 등록 ${total}명 (학습 추적 ${tracked}명)`,
      `· 주 3회 학습 달성률 ${pct(weeklyRate)} · 아바타 5분(주 1회) 달성률 ${pct(avatarRate)}`,
      `· 입학 진단 평균 ${intake}점 → 게임 최고점 평균 ${now}점 (${delta >= 0 ? '+' : ''}${delta}점)`,
      `· 단계 분포 ${steps.map((s) => `${s.step} ${s.done}명`).join(' / ')}`,
      '· KOREANCLICK AUTO LEARNING SYSTEM 2027 · Learn Korean. Play Korean. Speak Korean.',
    ];
    return lines.join('\n');
  }, [avatarRate, delta, intake, now, steps, target, title, total, tracked, weeklyRate]);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      setCopied(false);
    }
  }

  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white', 'print:border-0')} data-testid={testId} data-students={total}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 print:border-slate-200">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <BarChart3 className="h-4 w-4" style={{ color: accent }} /> 📊 {title}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            정원 {target}명 기준 · 1년 운영 실증 지표 — 어학당·대학·교육기관 제안서에 그대로 쓰는 숫자입니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 print:hidden">
          <button
            type="button"
            onClick={copySummary}
            data-testid={`${testId}-copy`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
          >
            <ClipboardCopy className="h-3.5 w-3.5" /> {copied ? '복사됨!' : '요약 복사'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            data-testid={`${testId}-print`}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            <Printer className="h-3.5 w-3.5" /> 인쇄 · PDF 저장
          </button>
        </div>
      </div>

      <div className="grid gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Users, label: `정원 ${target}명 기준`, value: `${total}명`, sub: `학습 추적 ${tracked}명`, tone: '#0E7490' },
          { icon: CheckCircle2, label: '주 3회 학습 달성', value: pct(weeklyRate), sub: `${proof?.weekly?.met || 0}명 달성`, tone: '#059669' },
          { icon: Mic, label: '아바타 5분 (주 1회)', value: pct(avatarRate), sub: `${proof?.avatar?.done || 0}명 완료`, tone: '#B4232A' },
          { icon: TrendingUp, label: '입학 진단 → 게임 최고점', value: `${delta >= 0 ? '+' : ''}${delta}점`, sub: `${intake}점 → ${now}점`, tone: '#7C3AED' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <p className="flex items-center gap-1 text-[10.5px] font-bold text-slate-500"><card.icon className="h-3.5 w-3.5" style={{ color: card.tone }} /> {card.label}</p>
            <p className="mt-1 text-xl font-black" style={{ color: card.tone }} data-testid={`${testId}-${card.label}`}>{card.value}</p>
            <p className="text-[10.5px] text-slate-400">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="px-4 pb-4">
        <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold text-slate-600">
          <GraduationCap className="h-3.5 w-3.5" style={{ color: accent }} /> 초보 1~5 · 중급 1~5 단계별 완료 인원
        </p>
        <div className="space-y-1">
          {steps.map((step) => (
            <div key={step.id} className="flex items-center gap-2" data-testid={`${testId}-step-${step.id}`} data-done={step.done}>
              <span className={cn('w-12 shrink-0 text-[10px] font-black', step.level === 'intermediate' ? 'text-rose-700' : 'text-cyan-700')}>{step.step}</span>
              <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(step.percent, step.done ? 4 : 0)}%`, backgroundColor: step.level === 'intermediate' ? accent : '#0E7490' }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-[10px] font-bold text-slate-500">{step.done}명 · {pct(step.percent)}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
          * 달성률은 학습 기록이 있는 학생({tracked}명) 기준입니다. 단계별 인원은 그 단계 웹진 이해 확인 3문제를 통과한 학생 수입니다.
          {' '}입학 진단 점수와 게임 최고점은 척도가 달라, 제안서에는 두 값과 차이를 함께 적어 주세요.
        </p>
        <p className="mt-1 text-[10px] font-bold text-slate-400">
          KOREANCLICK AUTO LEARNING SYSTEM 2027 · Learn Korean. Play Korean. Speak Korean. · 코리언클릭 국제교육원 × PLAYON
        </p>
      </div>
    </section>
  );
}
