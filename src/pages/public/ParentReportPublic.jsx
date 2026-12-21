import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import ParentReportCard from '@/components/academy/ParentReportCard';
import { Loader2, AlertCircle, Printer, ShieldCheck } from 'lucide-react';

/**
 * ParentReportPublic — 학부모 주간/월간 학습 리포트 공개 화면 (로그인 불필요 · 0원 공유 링크)
 *
 * 경로: /#/r/<reportToken>
 *  · 리포트는 원장님이 만들 때 ParentReport 컬렉션에 스냅샷으로 저장된다.
 *  · 화면에는 학생 이름 · 반 · 기간 · 집계 숫자 · 선생님 한마디만 나온다.
 *    (학부모 전화번호·이메일·내부 ID 같은 민감정보는 저장하지도, 보여 주지도 않는다.)
 */
export default function ParentReportPublic() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const row = await base44.entities.ParentReport.get(String(token || ''));
      if (!row || row.report_token !== String(token || '')) {
        setError(true);
        setReport(null);
      } else {
        setReport(row);
      }
    } catch (e) {
      setError(true);
      setReport(null);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <div className="mx-auto w-full max-w-md px-3 sm:px-4 py-4 sm:py-8 print:py-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-slate-400" />
            <p className="text-sm">리포트를 불러오는 중…</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-6 text-center shadow-sm" data-testid="report-not-found">
            <AlertCircle className="w-10 h-10 mx-auto text-rose-400" />
            <p className="mt-3 text-base font-bold text-slate-900">리포트를 찾을 수 없어요</p>
            <p className="mt-1 text-sm text-slate-500 break-keep">
              링크가 만료되었거나 주소가 잘못되었어요. 학원에 새 링크를 요청해 주세요.
            </p>
            <Link to="/" className="inline-block mt-4 text-sm font-semibold text-blue-600 hover:underline">
              PLAYON 홈으로
            </Link>
          </div>
        ) : (
          <>
            <ParentReportCard report={report} testId="parent-report-public-card" />

            <div className="mt-3 flex items-center justify-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                인쇄 · PDF 저장
              </button>
            </div>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
              <ShieldCheck className="w-3.5 h-3.5" />
              이 링크를 아는 분만 볼 수 있어요 · 학원에서 보낸 학습 안내입니다
            </p>
          </>
        )}
      </div>
    </div>
  );
}
