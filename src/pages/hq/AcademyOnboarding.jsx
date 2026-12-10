import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Link2,
  Upload,
  FileText,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
  getOnboardingStatus,
  linkAdmin,
  DERIVED_STATUS_LABELS,
  DERIVED_STATUS_STYLES,
} from '@/lib/academyOnboarding';

function StatusBadge({ status }) {
  const style = DERIVED_STATUS_STYLES[status] || DERIVED_STATUS_STYLES.DRAFT;
  const label = DERIVED_STATUS_LABELS[status] || status;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${style}`}>
      {label}
    </span>
  );
}

function ChecklistItem({ item }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-slate-100 last:border-0">
      {item.done ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
      ) : (
        <Circle className="w-5 h-5 text-slate-300 shrink-0" />
      )}
      <span className={`text-sm flex-1 ${item.done ? 'text-slate-900' : 'text-slate-500'}`}>
        {item.label}
      </span>
      {item.required && (
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
          item.done ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
        }`}>
          필수
        </span>
      )}
    </div>
  );
}

function QuickAction({ to, onClick, icon: Icon, label, disabled }) {
  if (to) {
    return (
      <Button asChild variant="outline" size="sm" className="justify-start h-auto py-2.5">
        <Link to={to}>
          <Icon className="w-4 h-4 mr-2 shrink-0" />
          {label}
        </Link>
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={disabled} className="justify-start h-auto py-2.5">
      <Icon className="w-4 h-4 mr-2 shrink-0" />
      {label}
    </Button>
  );
}

export default function AcademyOnboarding() {
  const { id } = useParams();
  const { toast } = useToast();

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Admin link form
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRole, setAdminRole] = useState('ACADEMY_OWNER');
  const [linking, setLinking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getOnboardingStatus(id);
      setStatus(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLinkAdmin = async (e) => {
    e.preventDefault();
    if (!adminEmail.trim()) return;
    setLinking(true);
    try {
      const result = await linkAdmin(id, adminEmail.trim(), adminRole);
      toast({
        title: '관리자 연결 완료',
        description: `${adminEmail.trim()} → ${adminRole}`,
      });
      setAdminEmail('');
      await load();
    } catch (e) {
      toast({
        variant: 'destructive',
        title: '관리자 연결 실패',
        description: e.message,
      });
    } finally {
      setLinking(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-10 h-10 mx-auto mb-3 text-red-400" />
        <p className="text-slate-600 mb-4">{error}</p>
        <Button variant="outline" onClick={load}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          다시 시도
        </Button>
      </div>
    );
  }

  if (!status) return null;

  const { academy, checklist, readiness, derivedStatus, completionCount, totalCount, admins } = status;
  const progressPercent = Math.round((completionCount / totalCount) * 100);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-slate-500">
          <Link to="/hq/academies">
            <ArrowLeft className="w-4 h-4 mr-1" />
            학원 목록으로
          </Link>
        </Button>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">학원 개통 (Onboarding)</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {academy.academy_name} · <span className="font-mono">{academy.academy_code}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={derivedStatus} />
            <Button variant="ghost" size="sm" onClick={load}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Progress Summary */}
      <Card className={`border-2 ${readiness.isReadyForOperation ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/50'}`}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {completionCount}/{totalCount} 항목 완료
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                필수 항목 {status.requiredCompletion}/{status.requiredTotal} 완료
              </p>
            </div>
            <div className="text-2xl font-bold text-slate-700">{progressPercent}%</div>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${readiness.isReadyForOperation ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {readiness.isReadyForOperation ? (
            <p className="text-xs text-emerald-700 mt-3 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              개통 필수 항목이 모두 완료되었습니다. 학생 등록 후 운영을 시작할 수 있습니다.
            </p>
          ) : (
            <p className="text-xs text-amber-700 mt-3">
              필수 항목이 모두 충족되어야 개통 가능 상태가 됩니다.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Checklist */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">개통 체크리스트</CardTitle>
        </CardHeader>
        <CardContent>
          {checklist.map((item) => (
            <ChecklistItem key={item.key} item={item} />
          ))}
        </CardContent>
      </Card>

      {/* Admin Link */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            관리자 연결
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Current admins */}
          {admins && admins.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">현재 연결된 관리자</p>
              {admins.map((a) => (
                <div key={a.membership_id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                    <span className="text-xs font-semibold text-slate-600">
                      {(a.full_name || a.email || '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {a.full_name || a.email}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{a.email}</p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-200 text-slate-700">
                    {a.role === 'ACADEMY_OWNER' ? '원장' : '관리자'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-sm text-amber-700">연결된 관리자가 없습니다. 학원 관리자를 연결해주세요.</p>
            </div>
          )}

          {/* Link form */}
          <form onSubmit={handleLinkAdmin} className="space-y-3 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">새 관리자 연결</p>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
              <div>
                <Label htmlFor="admin_email" className="sr-only">이메일</Label>
                <Input
                  id="admin_email"
                  type="email"
                  placeholder="관리자 이메일 (가입된 계정)"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full"
                />
              </div>
              <Select value={adminRole} onValueChange={setAdminRole}>
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACADEMY_OWNER">원장 (OWNER)</SelectItem>
                  <SelectItem value="ACADEMY_ADMIN">관리자 (ADMIN)</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit" disabled={linking || !adminEmail.trim()}>
                <Link2 className="w-4 h-4 mr-1.5" />
                {linking ? '연결 중...' : '연결'}
              </Button>
            </div>
            <p className="text-xs text-slate-400">
              ※ 연결할 사용자는 먼저 회원가입이 필요합니다. 한 사용자는 하나의 학원에만 관리자로 연결할 수 있습니다.
            </p>
          </form>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4" />
            빠른 작업
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <QuickAction to={`/hq/academies/${academy.id}`} icon={FileText} label="학원 정보" />
          </div>
          <p className="text-xs text-slate-400 mt-3">
            ※ 학원 관리 메뉴(게임 설정·CSV 업로드·학생 관리·반 관리·학습통계·랭킹)는
            해당 학원의 관리자로 로그인한 경우에 접근할 수 있습니다. HQ에서는 개통 상태를 관리합니다.
          </p>
        </CardContent>
      </Card>

      {/* CSV Guide */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="w-4 h-4" />
            CSV 업로드 안내
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-slate-400 shrink-0">•</span>
            <div>
              <p className="text-slate-700 font-medium">위치: 학원 관리 → CSV 업로드</p>
              <p className="text-xs text-slate-500 mt-0.5">학원 관리자 포털의 CSV 업로드 메뉴에서 문제를 일괄 등록할 수 있습니다.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-slate-400 shrink-0">•</span>
            <div>
              <p className="text-slate-700 font-medium">CSV 규격</p>
              <p className="text-xs text-slate-500 mt-0.5">
                game_code(GAME-001/004/006/009), question_type, question_text, answer, option_1~4, explanation
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-slate-400 shrink-0">•</span>
            <div>
              <p className="text-slate-700 font-medium">문제 준비 방법</p>
              <p className="text-xs text-slate-500 mt-0.5">
                GLOBAL 문제는 자동으로 사용 가능합니다. 학원 전용 문제는 수동 등록 또는 CSV 업로드 후 사용할 수 있습니다.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-slate-400 shrink-0">•</span>
            <div>
              <p className="text-slate-700 font-medium">샘플 템플릿</p>
              <p className="text-xs text-slate-500 mt-0.5">공식 CSV 템플릿 배포는 준비 중입니다.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}