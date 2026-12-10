import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { buildPublicUrl, buildConsoleUrl, copyText } from '@/lib/siteAddress';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MonitorSmartphone,
  Link2,
  Info,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ApprovalMailSection from '@/components/hq/ApprovalMailSection';
import { mailTargetFromResult } from '@/lib/approvalMail';

/**
 * FranchiseApprovalDialog
 * 본사가 가맹 신청을 승인한 직후, 자동으로 만들어진 학원 사이트의
 * 공개 주소·원장님 콘솔 주소·계정을 한 번에 복사해 전달하는 창.
 */
export default function FranchiseApprovalDialog({ open, result, onClose, mailState = null, mailPreview = '', onResendMail }) {
  const { toast } = useToast();
  if (!result) return null;

  const { academy, owner, paths, enabled_games: enabledGames } = result;
  const code = academy?.academy_code || '';
  const publicUrl = buildPublicUrl(code);
  const consoleUrl = buildConsoleUrl(code);
  const publicPath = paths?.public_site || `/a/${code}`;
  const consolePath = paths?.owner_console || `/academy/dashboard?academy=${code}`;

  const notice = [
    `[플레이온] ${academy?.academy_name} 가맹 승인 안내`,
    '',
    `${owner?.full_name || '원장님'}, 안녕하세요. 플레이온 가맹점 신청이 승인되어 학원 홈페이지가 만들어졌습니다.`,
    '',
    `· 학원 이름: ${academy?.academy_name}`,
    `· 학원 주소(코드): ${code}  →  ${publicUrl}`,
    `· 원장님 콘솔: ${consoleUrl}`,
    `· 원장님 계정(이메일): ${owner?.email}`,
    '',
    `홈페이지 소개·프로그램은 기본 문구로 채워져 있습니다. [홈페이지 관리]에서 우리 학원 이야기로 바꿔 주세요.`,
    `임시 주소이므로, 같은 화면의 [🌐 사이트 주소 · 도메인 설정]에서 우리 학원에 맞는 영문 주소로 바꾸실 수 있습니다.`,
    `보유하신 개인 도메인(예: ace-english.kr)도 같은 화면에서 접수하시면 본사가 연결을 도와드립니다.`,
    '',
    '※ 로그인: 위 이메일로 [회원가입]에서 비밀번호를 한 번 만들면 원장님 계정에 자동으로 연결됩니다.',
    '※ 승인 안내 메일은 원장님 이메일로 자동 발송됩니다. (실패 시 [Gmail 작성 창으로 바로 보내기])',
  ].join('\n');

  const copy = async (text, label) => {
    const ok = await copyText(text);
    toast({
      title: ok ? `${label} 복사되었습니다.` : '복사에 실패했습니다. 직접 선택해 복사해 주세요.',
      variant: ok ? undefined : 'destructive',
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose && onClose()}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" data-testid="franchise-approve-result">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="w-5 h-5" />
            승인 완료 · 학원 사이트가 만들어졌습니다
          </DialogTitle>
          <DialogDescription>
            {academy?.academy_name} · <span className="font-mono">{code}</span>
            {enabledGames?.length ? ` · 활성 게임 ${enabledGames.length}종` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1 space-y-2">
          <ApprovalMailSection
            target={mailTargetFromResult(result)}
            state={mailState}
            onSend={onResendMail}
            previewText={mailPreview}
          />

          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Globe className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-semibold text-slate-800">학원 공개 홈페이지 (임시 주소)</p>
              <Badge variant="outline" className="ml-auto text-[10px] border-emerald-200 text-emerald-700 bg-emerald-50">
                공개 중
              </Badge>
            </div>
            <p className="font-mono text-[11px] text-slate-500 break-all leading-relaxed">{publicUrl}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => copy(publicUrl, '공개 주소가')}>
                <Copy className="w-3 h-3 mr-1" /> 주소 복사
              </Button>
              <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                <a href={`#${publicPath}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="w-3 h-3 mr-1" /> 공개 사이트 열기
                </a>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center gap-2 mb-1">
              <MonitorSmartphone className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-semibold text-slate-800">원장님 콘솔 접속 링크</p>
            </div>
            <p className="font-mono text-[11px] text-slate-500 break-all leading-relaxed">{consoleUrl}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => copy(consoleUrl, '원장님 콘솔 주소가')}>
                <Copy className="w-3 h-3 mr-1" /> 주소 복사
              </Button>
              <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                <a href={`#${consolePath}`}>
                  <ExternalLink className="w-3 h-3 mr-1" /> 원장님 화면 열기
                </a>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-semibold text-slate-800">원장님 계정</p>
              <Badge variant="outline" className="ml-auto text-[10px]">
                {owner?.account_created ? '신규 발급' : '기존 계정 연결'}
              </Badge>
            </div>
            <p className="font-mono text-[12px] text-slate-700 mt-1">{owner?.email}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              이메일 = 로그인 ID · 처음에는 [회원가입]에서 같은 이메일로 비밀번호를 만들어 주세요.
            </p>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Link2 className="w-4 h-4 text-indigo-600" />
              <p className="text-sm font-semibold text-indigo-800">원장님께 보낼 안내 문구</p>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-7 px-2 text-xs bg-white"
                onClick={() => copy(notice, '안내 문구가')}
              >
                <Copy className="w-3 h-3 mr-1" /> 전체 복사
              </Button>
            </div>
            <pre className="text-[11px] text-slate-600 whitespace-pre-wrap leading-relaxed font-sans max-h-40 overflow-y-auto">
              {notice}
            </pre>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
            <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              지금은 임시 주소입니다. 원장님이 [홈페이지 관리 &gt; 🌐 사이트 주소 · 도메인 설정]에서
              원하는 주소로 바꾸면 <span className="font-mono">#/a/{'{새 주소}'}</span> 로 즉시 열립니다.
              개인 도메인은 접수 후 본사가 연결합니다.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 mt-2">
          <Button asChild variant="outline" className="flex-1">
            <a href={`#${consolePath}`}>원장님 화면으로 열기</a>
          </Button>
          <Button asChild className="flex-1">
            <Link to="/hq/academies">학원관리로 가서 확인</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
