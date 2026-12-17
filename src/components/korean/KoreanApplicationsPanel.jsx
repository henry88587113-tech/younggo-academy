import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, Loader2, MessageCircle, Phone, RefreshCw, Trash2, UserCheck, Users } from 'lucide-react';
import {
  applicationsToCsv, classLabel, downloadCsv, formatAppliedAt, genderLabel, korean_deleteApplication,
  korean_listApplications, korean_setApplicationStatus, statusMeta,
} from '@/lib/koreanRecruit.js';
import { KOREAN_RECRUIT, KOREAN_RECRUIT_CLASS_IDS } from '@/data/koreanRecruit2027.js';

/**
 * KoreanApplicationsPanel — 📋 2027 모집 신청자 (원장 · 본사 공용)
 *
 * #/academy/korean (원장) 과 #/hq/korean (본사) 이 같은 패널을 쓴다.
 *  · 반별 신청 현황 N / 20명 요약
 *  · 신청자 표 — 이름 · 반 · 국적 · 성별 · 전화번호 · 왓츠앱(클릭하면 wa.me 채팅 / 닉네임이면 복사)
 *                 · 이메일 · 레벨점수 · 신청일시 · 상태(접수/승인/대기)
 *  · 반별 필터 · CSV 다운로드 · 신청서 삭제(확인 후)
 *
 * 데이터는 서버 함수(korean_applications)가 학원 단위로만 돌려준다.
 */
export default function KoreanApplicationsPanel({
  scope = 'academy',
  academyCode = 'koreanclick',
  accent = '#B4232A',
  className = '',
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all'); // all | beginner | intermediate
  const [busyId, setBusyId] = useState('');
  const [copied, setCopied] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await korean_listApplications({ scope, academyCode });
    if (res?.success) {
      setData(res.data);
      setError(null);
    } else {
      setError(res?.error_message || '신청자 목록을 불러오지 못했습니다.');
    }
    setLoading(false);
  }, [scope, academyCode]);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const list = data?.applications || [];
    return filter === 'all' ? list : list.filter((row) => row.class_id === filter);
  }, [data, filter]);

  const summary = data?.summary;

  async function changeStatus(row, status) {
    setBusyId(row.id);
    const prev = data;
    // 화면 먼저 바꾸고, 서버가 실패하면 되돌린다.
    setData((cur) => ({
      ...cur,
      applications: (cur?.applications || []).map((r) => (r.id === row.id ? { ...r, status } : r)),
    }));
    const res = await korean_setApplicationStatus({ id: row.id, status, scope, academyCode });
    setBusyId('');
    if (!res?.success) {
      setData(prev);
      setError(res?.error_message || '상태를 바꾸지 못했습니다.');
    }
  }

  async function remove(row) {
    if (typeof window !== 'undefined' && !window.confirm(`${row.name} (${row.application_no || row.id}) 신청서를 삭제할까요? 되돌릴 수 없습니다.`)) return;
    setBusyId(row.id);
    const res = await korean_deleteApplication({ id: row.id, scope, academyCode });
    setBusyId('');
    if (res?.success) load();
    else setError(res?.error_message || '신청서를 삭제하지 못했습니다.');
  }

  function copyWhatsApp(row) {
    const text = row.whatsapp || '';
    if (typeof navigator !== 'undefined' && navigator.clipboard && text) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(row.id);
        setTimeout(() => setCopied(''), 1500);
      }).catch(() => setCopied(''));
    }
  }

  function exportCsv() {
    const csv = applicationsToCsv(rows);
    const label = filter === 'all' ? '전체' : classLabel(filter);
    const today = new Date().toISOString().slice(0, 10);
    downloadCsv(`코리언클릭-2027-신청자-${label}-${today}.csv`, csv);
  }

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`} data-testid="korean-apps-panel">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            📋 2027 모집 신청자
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{KOREAN_RECRUIT.label}</span>
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            모집 기간 {KOREAN_RECRUIT.starts_label} ~ {KOREAN_RECRUIT.ends_label} · 매주 목요일 1시간 · 반별 정원 {KOREAN_RECRUIT.capacity_per_class}명
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            data-testid="korean-apps-csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV 다운로드
          </button>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 새로 고침
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* 반별 신청 현황 */}
        <div className="grid gap-3 sm:grid-cols-3">
          {KOREAN_RECRUIT_CLASS_IDS.map((id) => {
            const info = KOREAN_RECRUIT.classes[id];
            const row = summary?.classes?.[id];
            const applied = row?.applied || 0;
            const capacity = row?.capacity || KOREAN_RECRUIT.capacity_per_class;
            const percent = Math.min(100, Math.round((applied / capacity) * 100));
            return (
              <div key={id} className="rounded-xl border border-slate-200 p-4" data-testid={`korean-apps-count-${id}`} data-applied={applied}>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-slate-500">{info.emoji} {info.label} · {info.time_label}</p>
                  <span className="text-[10px] font-bold" style={{ color: row?.full ? '#BE123C' : accent }}>{row?.full ? '마감' : `잔여 ${Math.max(0, capacity - applied)}`}</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {applied}<span className="ml-1 text-sm font-medium text-slate-400">/ {capacity}명</span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: accent }} />
                </div>
              </div>
            );
          })}
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="flex items-center gap-1 text-[11px] font-bold text-slate-500"><Users className="h-3 w-3" /> 전체 신청</p>
            <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="korean-apps-count-all">
              {summary?.total || 0}<span className="ml-1 text-sm font-medium text-slate-400">명</span>
            </p>
            <p className="mt-2 text-[11px] text-slate-400">접수 {rows.filter((r) => r.status === 'received').length} · 승인 {rows.filter((r) => r.status === 'approved').length} · 대기 {rows.filter((r) => r.status === 'waiting').length}</p>
          </div>
        </div>

        {/* 필터 */}
        <div className="flex flex-wrap items-center gap-1.5" data-testid="korean-apps-filter">
          {[['all', '전체'], ['beginner', '초급반'], ['intermediate', '중급반']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              data-testid={`korean-apps-filter-${id}`}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${filter === id ? 'text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
              style={filter === id ? { backgroundColor: accent } : undefined}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-[11px] font-semibold text-slate-400">{rows.length}건 표시</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-slate-300" /></div>
        ) : error ? (
          <p className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600" data-testid="korean-apps-error">
            <AlertCircle className="h-4 w-4" /> {error}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-400" data-testid="korean-apps-empty">
            아직 2027 신청서가 없습니다. 모집공고(<b>#/a/koreanclick/recruit</b>)를 공유하면 신청서가 여기에 쌓입니다.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm" data-testid="korean-apps-table">
              <thead>
                <tr className="border-b border-slate-100 text-left text-[11px] font-semibold text-slate-500">
                  <th className="px-2 py-2.5">이름</th>
                  <th className="px-2 py-2.5">반</th>
                  <th className="px-2 py-2.5">국적</th>
                  <th className="px-2 py-2.5">성별</th>
                  <th className="px-2 py-2.5">전화번호</th>
                  <th className="px-2 py-2.5">왓츠앱</th>
                  <th className="px-2 py-2.5">이메일</th>
                  <th className="px-2 py-2.5 text-center">레벨점수</th>
                  <th className="px-2 py-2.5">신청일시</th>
                  <th className="px-2 py-2.5">상태</th>
                  <th className="px-2 py-2.5 text-center">관리</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const meta = statusMeta(row.status);
                  const busy = busyId === row.id;
                  return (
                    <tr key={row.id} className="border-b border-slate-50 last:border-0" data-testid="korean-apps-row" data-id={row.id}>
                      <td className="px-2 py-3">
                        <p className="font-semibold text-slate-900">{row.name}</p>
                        <p className="text-[10px] text-slate-400">{row.application_no}</p>
                      </td>
                      <td className="px-2 py-3">
                        <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600" data-testid="korean-apps-row-class">{row.class_label || classLabel(row.class_id)}</span>
                      </td>
                      <td className="px-2 py-3 text-slate-600">{row.nationality || '-'}</td>
                      <td className="px-2 py-3 text-slate-600">{genderLabel(row.gender)}</td>
                      <td className="px-2 py-3">
                        <a href={`tel:${String(row.phone || '').replace(/[^0-9+]/g, '')}`} className="inline-flex items-center gap-1 whitespace-nowrap text-slate-700 hover:underline">
                          <Phone className="h-3 w-3 text-slate-400" /> {row.phone || '-'}
                        </a>
                      </td>
                      <td className="px-2 py-3">
                        {row.whatsapp_link ? (
                          <a
                            href={row.whatsapp_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                            data-testid="korean-apps-whatsapp"
                          >
                            <MessageCircle className="h-3 w-3" /> 채팅
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => copyWhatsApp(row)}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
                            data-testid="korean-apps-whatsapp-copy"
                            title="왓츠앱 닉네임 복사"
                          >
                            <MessageCircle className="h-3 w-3" /> {copied === row.id ? '복사됨' : (row.whatsapp || '-')}
                          </button>
                        )}
                        {row.whatsapp_link ? <p className="mt-0.5 max-w-[160px] truncate text-[10px] text-slate-400">{row.whatsapp}</p> : null}
                      </td>
                      <td className="px-2 py-3">
                        <a href={`mailto:${row.email}`} className="block max-w-[190px] truncate text-slate-700 hover:underline">{row.email || '-'}</a>
                      </td>
                      <td className="px-2 py-3 text-center">
                        <span className="text-sm font-bold" style={{ color: accent }}>{row.level_score || 0}</span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-[11px] text-slate-500">{formatAppliedAt(row.applied_at)}</td>
                      <td className="px-2 py-3">
                        <select
                          value={row.status}
                          disabled={busy}
                          onChange={(e) => changeStatus(row, e.target.value)}
                          data-testid="korean-apps-status"
                          className="w-[68px] rounded-lg border px-1.5 py-1 text-[11px] font-bold"
                          style={{ color: meta.color, backgroundColor: meta.soft, borderColor: `${meta.color}33` }}
                        >
                          {KOREAN_RECRUIT.statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => remove(row)}
                          disabled={busy}
                          data-testid="korean-apps-delete"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="신청서 삭제"
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
          <UserCheck className="mt-0.5 h-3 w-3 shrink-0" />
          왓츠앱 번호는 초록 [채팅]을 누르면 wa.me 채팅이 열리고, 닉네임만 있으면 눌러서 복사합니다.
          상태를 <b>승인</b>으로 바꾸면 반 확정으로 봅니다. 신청서에는 개인정보가 있으니 CSV는 원장·본사만 보관하세요.
        </p>
      </div>
    </div>
  );
}
