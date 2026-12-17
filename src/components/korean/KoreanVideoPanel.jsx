import React, { useMemo, useState } from 'react';
import { Download, Film, Filter, Video } from 'lucide-react';
import { videosToCsv } from '@/lib/koreanVideo.js';
import { cn } from '@/lib/utils';

/**
 * KoreanVideoPanel — 원장·본사용 Before/After 30초 말하기 영상 목록
 *
 * 성헌님 확정: "나중에 Before/After 비교용으로 원장 화면에서 필터·다운로드".
 *  · 전체 / Before / After / 동의함 으로 걸러 보고
 *  · 목록을 CSV로 내려받는다. (영상 원본은 드라이브 폴더에 있다)
 */
export default function KoreanVideoPanel({ videos, accent = '#B4232A' }) {
  const [filter, setFilter] = useState('all');
  const rows = useMemo(() => {
    const list = Array.isArray(videos) ? videos : [];
    if (filter === 'before') return list.filter((v) => v.mode !== 'after');
    if (filter === 'after') return list.filter((v) => v.mode === 'after');
    if (filter === 'consent') return list.filter((v) => v.consent);
    return list;
  }, [videos, filter]);

  function downloadCsv() {
    const blob = new Blob(['\uFEFF' + videosToCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `koreanclick-speaking-${filter}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  const before = (videos || []).filter((v) => v.mode !== 'after').length;
  const after = (videos || []).filter((v) => v.mode === 'after').length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="korean-video-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900"><Film className="h-4 w-4" style={{ color: accent }} /> Before / After 30초 말하기</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Before {before}개 · After {after}개 · 성장 비교와 교육 사례에 쓰려면 동의한 영상만 사용하세요.</p>
        </div>
        <button type="button" onClick={downloadCsv} data-testid="korean-video-csv" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
          <Download className="h-3.5 w-3.5" /> 목록 CSV
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {[
          ['all', '전체'],
          ['before', 'Before'],
          ['after', 'After'],
          ['consent', '동의함'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            data-testid={`korean-video-filter-${id}`}
            className={cn('inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold', filter === id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600')}
          >
            <Filter className="h-3 w-3" /> {label}
          </button>
        ))}
      </div>

      {rows.length ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[11px]" data-testid="korean-video-table">
            <thead>
              <tr className="border-b border-slate-100 text-left text-[10px] text-slate-400">
                <th className="py-2 pr-2">이름</th>
                <th className="py-2 pr-2">반</th>
                <th className="py-2 pr-2">구분</th>
                <th className="py-2 pr-2">동의</th>
                <th className="py-2 pr-2">올린 때</th>
                <th className="py-2">저장</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 20).map((row, i) => (
                <tr key={`${row.created_at}-${i}`} className="border-b border-slate-50">
                  <td className="py-1.5 pr-2 font-bold text-slate-800">{row.name || '-'}</td>
                  <td className="py-1.5 pr-2 text-slate-500">{row.level === 'intermediate' ? '중급' : '초급'}</td>
                  <td className="py-1.5 pr-2">
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', row.mode === 'after' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>
                      {row.mode === 'after' ? 'After' : 'Before'}
                    </span>
                  </td>
                  <td className="py-1.5 pr-2">{row.consent ? '✅' : '—'}</td>
                  <td className="py-1.5 pr-2 text-slate-500">{row.created_at ? new Date(row.created_at).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                  <td className="py-1.5 text-slate-500">
                    {row.drive_status === 'sent' ? '드라이브' : row.storage === 'drive' ? '드라이브' : '기기'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500"><Video className="h-3.5 w-3.5" /> 아직 올린 영상이 없습니다.</p>
      )}
    </section>
  );
}
