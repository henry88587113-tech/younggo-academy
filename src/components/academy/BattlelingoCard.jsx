import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trophy, ExternalLink, Copy, Check, Users, Swords, Medal } from 'lucide-react';
import { copyText } from '@/lib/parentReport';

const BATTLELINGO_TOURNAMENT = 'https://battlelingo.com/tournament';

function buildTournamentUrl({ academyName, academyCode, studentName }) {
  const params = new URLSearchParams();
  params.set('utm_source', 'playon');
  params.set('utm_medium', 'academy_app');
  if (academyName) params.set('academy', academyName);
  if (academyCode) params.set('academy_code', academyCode);
  if (studentName) params.set('student', studentName);
  return `${BATTLELINGO_TOURNAMENT}?${params.toString()}`;
}

/**
 * BattlelingoCard
 * 가맹 학원 ↔ 배틀링고 전국 대항전 연결 카드.
 * 학원명·학생명을 파라미터로 담아 새 창에서 배틀링고 대회 페이지를 연다.
 * (배틀링고 사이트 자체는 수정하지 않는다 — 링크 연결만)
 */
export default function BattlelingoCard({
  academyName,
  academyCode,
  studentName,
  variant = 'dashboard',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = buildTournamentUrl({ academyName, academyCode, studentName });

  async function onCopy() {
    const ok = await copyText(academyCode || academyName || url);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2000);
  }

  if (variant === 'student') {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`w-full text-left rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 shadow-sm hover:shadow-md transition-shadow ${className}`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">🏆 배틀링고 전국 대항전 출전</p>
              <p className="text-xs text-slate-600 mt-0.5">
                {academyName || '우리 학원'} 대표로 전국 랭킹에 도전해 보세요.
              </p>
              <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                참가 확인 <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </div>
        </button>
        <TournamentDialog
          open={open}
          onOpenChange={setOpen}
          url={url}
          academyName={academyName}
          academyCode={academyCode}
          studentName={studentName}
          copied={copied}
          onCopy={onCopy}
        />
      </>
    );
  }

  return (
    <>
      <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-900">🏆 배틀링고 전국 대항전 출전</h3>
              <Badge variant="outline" className="text-[10px] border-amber-200 text-amber-700 bg-amber-50">
                가맹점 연동
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              학원 대표로 배틀링고 전국 대항전에 출전합니다. 학원명·학생명이 자동으로 전달되어
              학원별 랭킹에 함께 집계됩니다.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setOpen(true)}>
                <Swords className="w-3.5 h-3.5 mr-1.5" />
                대회 연동 미리보기
              </Button>
              <Button size="sm" variant="outline" onClick={onCopy}>
                {copied ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                {copied ? '복사됨' : '학원 참가 코드'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <TournamentDialog
        open={open}
        onOpenChange={setOpen}
        url={url}
        academyName={academyName}
        academyCode={academyCode}
        studentName={studentName}
        copied={copied}
        onCopy={onCopy}
      />
    </>
  );
}

function TournamentDialog({ open, onOpenChange, url, academyName, academyCode, studentName, copied, onCopy }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">🏆 배틀링고 전국 대항전 연동</DialogTitle>
        </DialogHeader>

        <div className="rounded-xl bg-slate-900 text-white p-4">
          <div className="flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-400" />
            <p className="text-sm font-semibold">PLAYON 가맹점 대항전</p>
          </div>
          <p className="text-xs text-white/60 mt-1">
            {academyName || '학원'} · {studentName ? `${studentName} 학생` : '학원 대표'}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-white/5 py-2">
              <p className="text-[10px] text-white/50">출전 형식</p>
              <p className="text-xs font-semibold mt-0.5">학원 대항</p>
            </div>
            <div className="rounded-lg bg-white/5 py-2">
              <p className="text-[10px] text-white/50">참가 코드</p>
              <p className="text-xs font-semibold mt-0.5 font-mono">{academyCode || '-'}</p>
            </div>
            <div className="rounded-lg bg-white/5 py-2">
              <p className="text-[10px] text-white/50">집계</p>
              <p className="text-xs font-semibold mt-0.5">전국 랭킹</p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5 text-[12.5px] text-slate-600 leading-relaxed">
          <p className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-slate-400" /> 학생은 학원 코드로 대회에 자동 소속됩니다.</p>
          <p className="flex items-center gap-1.5"><Trophy className="w-3.5 h-3.5 text-slate-400" /> 결과는 학원 랭킹과 전국 랭킹에 함께 반영됩니다.</p>
          <p className="text-[11px] text-slate-400">
            배틀링고 사이트는 새 창에서 열리며, 학원명·학생명이 참가 파라미터로 전달됩니다.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" className="flex-1" onClick={onCopy}>
            {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
            {copied ? '복사됨' : '참가 코드 복사'}
          </Button>
          <Button asChild className="flex-1 bg-amber-500 hover:bg-amber-600">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-1.5" />
              배틀링고 대회 열기
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
