import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Loader2,
  CheckCircle2,
  XCircle,
  Search,
  Globe,
  Copy,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  Link2,
  ShieldCheck,
  Inbox,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  listFranchiseInquiries,
  approveFranchiseInquiry,
  rejectFranchiseInquiry,
  listDomainRequests,
  setDomainConnected,
  FRANCHISE_STATUS,
  DOMAIN_STATUS,
} from '@/lib/franchise';
import FranchiseApprovalDialog from '@/components/hq/FranchiseApprovalDialog';
import EmailjsSettingsPanel from '@/components/hq/EmailjsSettingsPanel';
import ApprovalMailSection from '@/components/hq/ApprovalMailSection';
import {
  buildApprovalMail,
  mailTargetFromInquiry,
  mailTargetFromResult,
  markInquiryMailStatus,
  sendApprovalMail,
} from '@/lib/approvalMail';
import { normalizeAcademyCode, validateAcademyCode } from '@/server/shared/franchiseSite.ts';
import { copyText, buildPublicUrl } from '@/lib/siteAddress';
import { useLiveRefresh } from '@/lib/useLiveRefresh';

const FILTERS = [
  { key: 'ALL', label: '전체' },
  { key: 'NEW', label: '승인 대기' },
  { key: 'APPROVED', label: '승인 완료' },
  { key: 'REJECTED', label: '반려' },
];

function StatusBadge({ status }) {
  const meta = FRANCHISE_STATUS[status] || FRANCHISE_STATUS.NEW;
  return (
    <Badge variant="outline" className={`text-[10px] ${meta.className}`}>
      {meta.label}
    </Badge>
  );
}

/**
 * FranchiseInquiries — 본사 관리자 '가맹신청 관리'
 *
 * 접수된 가맹 신청을 한 건씩 승인하면, 학원 사이트·임시 주소·원장님 계정이
 * 자동으로 만들어지고 결과 창에서 주소를 바로 복사해 전달할 수 있다.
 */
export default function FranchiseInquiries() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({ ALL: 0, NEW: 0, APPROVED: 0, REJECTED: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [approvingId, setApprovingId] = useState(null);
  const [result, setResult] = useState(null);
  const [conflict, setConflict] = useState(null); // 코드 중복 안내 창
  const [codeInput, setCodeInput] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const [domainRequests, setDomainRequests] = useState([]);
  const [domainBusy, setDomainBusy] = useState(null);

  // 자동 메일(EmailJS) — 설정값과 신청서별 발송 상태
  const [mailSettings, setMailSettings] = useState(null);
  const [mailById, setMailById] = useState({});

  /**
   * 승인 안내 메일 발송 (자동 발송·재발송 공용)
   * 발송이 실패해도 승인 자체는 그대로 두고, 사유와 Gmail 폴백을 화면에 남긴다.
   */
  const runMail = useCallback(
    async (target) => {
      const key = target.inquiry_id || 'unknown';
      setMailById((prev) => ({ ...prev, [key]: { phase: 'sending', to: target.login_email } }));
      const res = await sendApprovalMail(target, mailSettings || undefined);
      setMailById((prev) => ({
        ...prev,
        [key]: {
          phase: res.ok ? 'sent' : 'failed',
          to: res.to,
          message: res.message,
          gmail_url: res.gmail_url,
          sent_at: res.sent_at,
        },
      }));
      const status = res.ok ? 'SENT' : 'FAILED';
      const sent_at = res.sent_at || new Date().toISOString();
      markInquiryMailStatus(target.inquiry_id, { status, message: res.message, to: res.to, sent_at });
      setRows((prev) =>
        prev.map((r) =>
          r.id === target.inquiry_id
            ? {
                ...r,
                approval_email_status: status,
                approval_email_to: res.to || '',
                approval_email_sent_at: sent_at,
                approval_email_error: res.ok ? '' : res.message,
              }
            : r
        )
      );
      if (res.ok) {
        toast({ title: '승인 안내 메일을 보냈습니다.', description: res.to });
      } else {
        toast({
          variant: 'destructive',
          title: '승인 메일을 보내지 못했습니다.',
          description: `${res.message} 아래 [Gmail 작성 창으로 바로 보내기]로 보낼 수 있습니다.`,
        });
      }
      return res;
    },
    [mailSettings, toast]
  );

  const load = useCallback(async (opts = {}) => {
    if (!opts.silent) setLoading(true);
    const res = await listFranchiseInquiries({ status: 'ALL' });
    if (res?.success) {
      setRows(res.data.inquiries || []);
      setCounts(res.data.counts || {});
    } else if (!opts.silent) {
      toast({ variant: 'destructive', title: res?.error_message || '신청 목록을 불러오지 못했습니다.' });
    }
    const domains = await listDomainRequests();
    if (domains?.success) setDomainRequests(domains.data.requests || []);
    if (!opts.silent) setLoading(false);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  // 학부모·원장님이 다른 기기에서 신청하면 새로고침 없이 몇 초 안에 나타난다.
  useLiveRefresh(load, { collections: ['FranchiseInquiry', 'AcademySiteConfig'], intervalMs: 8000 });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== 'ALL' && r.status !== filter) return false;
      if (!q) return true;
      return [r.academy_name, r.owner_name, r.email, r.requested_code, r.assigned_code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, filter, search]);

  const approve = async (inquiry, overrideCode) => {
    setApprovingId(inquiry.id);
    const res = await approveFranchiseInquiry({
      inquiry_id: inquiry.id,
      academy_code: overrideCode || undefined,
    });
    setApprovingId(null);
    if (res?.success) {
      setConflict(null);
      setResult(res.data);
      // 승인이 끝나면 원장님 이메일로 안내 메일을 자동 발송한다. (실패해도 승인은 유지)
      const target = mailTargetFromResult(res.data);
      if (target.login_email && target.academy_code) {
        runMail(target);
      } else {
        setMailById((prev) => ({
          ...prev,
          [target.inquiry_id || 'unknown']: {
            phase: 'failed',
            to: target.login_email,
            message: target.academy_code
              ? '신청서에 원장님 이메일이 없어 안내 메일을 보내지 못했습니다.'
              : '학원 주소(코드)가 없어 안내 메일을 보내지 못했습니다.',
          },
        }));
      }
      await load();
      toast({ title: '학원 사이트가 만들어졌습니다.', description: `${res.data.academy.academy_name} · ${res.data.academy.academy_code}` });
      return;
    }
    if (res?.error_code === 'FRANCHISE-031') {
      setCodeInput(res.data?.suggested_code || '');
      setConflict({ inquiry, ...res.data });
      return;
    }
    toast({ variant: 'destructive', title: res?.error_message || '승인에 실패했습니다.' });
  };

  const reject = async () => {
    if (!rejectTarget) return;
    const res = await rejectFranchiseInquiry({ inquiry_id: rejectTarget.id, reason: rejectReason.trim() });
    if (res?.success) {
      toast({ title: '반려 처리했습니다.' });
      setRejectTarget(null);
      setRejectReason('');
      load();
    } else {
      toast({ variant: 'destructive', title: res?.error_message || '반려 처리에 실패했습니다.' });
    }
  };

  const markDomain = async (request, status) => {
    setDomainBusy(request.config_id);
    const res = await setDomainConnected(request.config_id, status);
    setDomainBusy(null);
    if (res?.success) {
      toast({
        title:
          status === 'CONNECTED'
            ? `${request.domain} 연결 완료로 표시했습니다.`
            : status === 'NONE'
              ? '도메인 접수를 취소했습니다.'
              : '접수 상태로 되돌렸습니다.',
      });
      load();
    } else {
      toast({ variant: 'destructive', title: res?.error_message || '상태 변경에 실패했습니다.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Store className="w-5 h-5 text-indigo-600" />
            가맹신청 관리
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            본사 홈페이지로 들어온 가맹점 신청을 승인하면 <b>학원 사이트·임시 주소·원장님 계정</b>이 자동으로 만들어집니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/hq/academies">학원관리</Link>
          </Button>
        </div>
      </div>

      <EmailjsSettingsPanel
        onSettingsLoaded={(settings) => {
          if (settings) setMailSettings(settings);
        }}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-xl border px-4 py-3 text-left transition-colors ${
              filter === f.key ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <p className={`text-xs ${filter === f.key ? 'text-slate-300' : 'text-slate-500'}`}>{f.label}</p>
            <p className="text-2xl font-semibold mt-0.5">{counts[f.key] ?? 0}</p>
          </button>
        ))}
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="학원명 · 원장님 · 이메일 · 희망 주소 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> 불러오는 중...
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="py-16 text-center text-slate-400">
            <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            조건에 맞는 가맹 신청이 없습니다.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((row) => (
            <Card key={row.id} className="border-slate-200 shadow-sm" data-testid={`franchise-row-${row.status}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{row.academy_name}</CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {row.owner_name} 원장님 · 접수번호 <span className="font-mono">{row.receipt_no}</span>
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono text-xs truncate">{row.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-xs">{row.phone}</span>
                </div>
                <div className="flex items-start gap-2 text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <span className="text-xs leading-snug">{row.address}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-xs">
                    희망 주소:{' '}
                    {row.requested_code ? (
                      <span className="font-mono">#/a/{row.requested_code}</span>
                    ) : (
                      <span className="text-slate-400">미지정 (이메일 앞부분으로 자동 생성)</span>
                    )}
                  </span>
                </div>
                {row.message && (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 leading-relaxed">
                    {row.message}
                  </p>
                )}

                {row.status === 'APPROVED' ? (
                  <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 px-3 py-2 space-y-1.5">
                    <p className="text-xs text-emerald-800 font-medium">
                      학원 사이트 생성 완료 · <span className="font-mono">{row.assigned_code || row.academy_code_linked}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs bg-white"
                        onClick={async () => {
                          const ok = await copyText(buildPublicUrl(row.assigned_code || row.academy_code_linked));
                          toast({ title: ok ? '공개 주소가 복사되었습니다.' : '복사에 실패했습니다.', variant: ok ? undefined : 'destructive' });
                        }}
                      >
                        <Copy className="w-3 h-3 mr-1" /> 주소 복사
                      </Button>
                      <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs bg-white">
                        <a href={`#/a/${row.assigned_code || row.academy_code_linked}`} target="_blank" rel="noreferrer">
                          <Globe className="w-3 h-3 mr-1" /> 홈페이지
                        </a>
                      </Button>
                      {row.academy_id && (
                        <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs bg-white">
                          <Link to={`/hq/academies/${row.academy_id}`}>학원 상세</Link>
                        </Button>
                      )}
                    </div>
                  </div>
                ) : row.status === 'REJECTED' ? (
                  <p className="text-xs text-slate-500">
                    반려 사유: {row.rejection_reason || '기재 없음'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => approve(row)}
                      disabled={approvingId === row.id}
                      data-testid="approve-franchise"
                    >
                      {approvingId === row.id ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      )}
                      ✅ 승인 및 학원 사이트 생성
                    </Button>
                    <Button size="sm" variant="outline" className="text-slate-500" onClick={() => setRejectTarget(row)}>
                      <XCircle className="w-4 h-4 mr-1.5" />
                      반려
                    </Button>
                  </div>
                )}
                {row.status === 'APPROVED' && (
                  <ApprovalMailSection
                    dense
                    target={mailTargetFromInquiry(row)}
                    state={mailById[row.id]}
                    last={{ status: row.approval_email_status, sent_at: row.approval_email_sent_at }}
                    lastError={row.approval_email_error}
                    previewText={buildApprovalMail(mailTargetFromInquiry(row)).message}
                    onSend={runMail}
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 개인 도메인 연결 요청 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="w-4 h-4 text-slate-400" />
            개인 도메인 연결 요청
          </CardTitle>
          <p className="text-xs text-slate-500">
            원장님이 접수한 도메인입니다. 도메인 소유·DNS(CNAME) 확인 후 아래에서 <b>연결 완료</b>로 표시해 주세요.
          </p>
        </CardHeader>
        <CardContent>
          {domainRequests.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">아직 접수된 도메인이 없습니다.</p>
          ) : (
            <div className="space-y-2">
              {domainRequests.map((req) => {
                const meta = DOMAIN_STATUS[req.status] || DOMAIN_STATUS.REQUESTED;
                return (
                  <div key={req.config_id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                    <span className="text-sm font-mono text-slate-800">{req.domain}</span>
                    <Badge variant="outline" className={`text-[10px] ${meta.className}`}>{meta.label}</Badge>
                    <span className="text-xs text-slate-500">
                      {req.academy_name} <span className="font-mono text-slate-400">({req.academy_code})</span>
                    </span>
                    <div className="ml-auto flex gap-2">
                      {req.status !== 'CONNECTED' && (
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => markDomain(req, 'CONNECTED')}
                          disabled={domainBusy === req.config_id}
                        >
                          {domainBusy === req.config_id ? (
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3 h-3 mr-1" />
                          )}
                          연결 완료
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-slate-500"
                        onClick={() => markDomain(req, 'NONE')}
                        disabled={domainBusy === req.config_id}
                      >
                        접수 취소
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 승인 결과 */}
      <FranchiseApprovalDialog
        open={!!result}
        result={result}
        mailState={result ? mailById[result?.inquiry?.id || 'unknown'] : null}
        mailPreview={result ? buildApprovalMail(mailTargetFromResult(result)).message : ''}
        onResendMail={runMail}
        onClose={() => setResult(null)}
      />

      {/* 코드 중복 → 대체 코드 제안 */}
      <Dialog open={!!conflict} onOpenChange={(v) => !v && setConflict(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-700">주소가 이미 사용 중입니다</DialogTitle>
            <DialogDescription>
              {conflict?.inquiry?.academy_name} 학원에 쓸 주소를 확인해 주세요.
            </DialogDescription>
          </DialogHeader>
          {conflict && (
            <div className="space-y-3">
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 leading-relaxed">
                <span className="font-mono">{conflict.conflict_code}</span> 주소는 이미{' '}
                <b>{conflict.taken_by}</b> 학원이 사용하고 있습니다.
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-600">승인할 주소</p>
                <Input
                  className="font-mono"
                  value={codeInput}
                  onChange={(e) => setCodeInput(normalizeAcademyCode(e.target.value))}
                  placeholder="예) gangnam-ace"
                />
                <p className="text-[11px] text-slate-400">
                  {validateAcademyCode(codeInput) || `#/a/${codeInput} 로 공개됩니다.`}
                </p>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setConflict(null)}>취소</Button>
                <Button
                  disabled={!!validateAcademyCode(codeInput)}
                  onClick={() => approve(conflict.inquiry, codeInput)}
                >
                  이 주소로 승인
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 반려 사유 */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>가맹 신청 반려</DialogTitle>
            <DialogDescription>
              {rejectTarget?.academy_name} · {rejectTarget?.owner_name} 원장님
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="반려 사유 (선택). 예) 연락처 확인 불가"
          />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>취소</Button>
            <Button variant="destructive" onClick={reject}>반려 처리</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
