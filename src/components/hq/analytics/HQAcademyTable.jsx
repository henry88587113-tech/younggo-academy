import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Building2, ArrowUpDown, Eye } from 'lucide-react';

/**
 * HQAcademyTable
 * HQ 통계용 학원 비교 테이블 (학생 랭킹 시스템 아님).
 * 정렬: total_plays / overall_accuracy / total_learning_time
 */
const SORT_KEYS = [
  { key: 'total_plays', label: '플레이' },
  { key: 'overall_accuracy', label: '정답률' },
  { key: 'total_learning_time', label: '학습시간' },
];

export default function HQAcademyTable({ academySummary }) {
  const [sortKey, setSortKey] = useState('total_plays');
  const [sortDir, setSortDir] = useState('desc');

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sorted = [...(academySummary || [])].sort((a, b) => {
    const av = a[sortKey] || 0;
    const bv = b[sortKey] || 0;
    return sortDir === 'desc' ? bv - av : av - bv;
  });

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Building2 className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">학원별 통계</h3>
          <span className="text-xs text-slate-400 ml-auto">
            정렬: {SORT_KEYS.find((s) => s.key === sortKey)?.label} ({sortDir === 'desc' ? '내림차순' : '오름차순'})
          </span>
        </div>
        {sorted.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">학습 기록이 있는 학원이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-2 font-medium">학원</th>
                  <th className="py-2 px-2 font-medium text-right">학생</th>
                  <th className="py-2 px-2 font-medium text-right">참여학생</th>
                  <th className="py-2 px-2 font-medium text-right cursor-pointer select-none" onClick={() => handleSort('total_plays')}>
                    <span className="inline-flex items-center gap-1">플레이 <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2 px-2 font-medium text-right">문제풀이</th>
                  <th className="py-2 px-2 font-medium text-right cursor-pointer select-none" onClick={() => handleSort('overall_accuracy')}>
                    <span className="inline-flex items-center gap-1">정답률 <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2 px-2 font-medium text-right cursor-pointer select-none" onClick={() => handleSort('total_learning_time')}>
                    <span className="inline-flex items-center gap-1">학습시간 <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2 px-2 font-medium text-right">보기</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((a) => (
                  <tr key={a.academy_id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-2 px-2">
                      <div className="font-medium text-slate-900">{a.academy_name}</div>
                      <div className="text-xs text-slate-400 font-mono">{a.academy_code}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">{a.student_count}</td>
                    <td className="py-2 px-2 text-right text-emerald-600">{a.participating_student_count}</td>
                    <td className="py-2 px-2 text-right text-slate-600">{a.total_plays}</td>
                    <td className="py-2 px-2 text-right text-slate-600">{a.total_questions}</td>
                    <td className="py-2 px-2 text-right">
                      <AccuracyBadge value={a.overall_accuracy} />
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {formatDuration(a.total_learning_time)}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <Link
                        to={`/hq/academies/${a.academy_id}`}
                        className="inline-flex items-center text-slate-400 hover:text-slate-900"
                        title="학원 상세"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AccuracyBadge({ value }) {
  const color =
    value >= 80
      ? 'text-green-600 bg-green-50'
      : value >= 50
      ? 'text-amber-600 bg-amber-50'
      : value > 0
      ? 'text-red-600 bg-red-50'
      : 'text-slate-400 bg-slate-50';
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {value}%
    </span>
  );
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '-';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분`;
  return `${seconds}초`;
}