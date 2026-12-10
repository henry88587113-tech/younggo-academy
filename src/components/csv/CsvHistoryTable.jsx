import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { csv_getMyHistory, csv_hqGetHistory } from '@/lib/csvImport';

const STATUS_STYLES = {
  UPLOADED: 'bg-slate-100 text-slate-600',
  VALIDATING: 'bg-blue-100 text-blue-700',
  READY: 'bg-indigo-100 text-indigo-700',
  IMPORTING: 'bg-purple-100 text-purple-700',
  COMPLETED: 'bg-green-100 text-green-700',
  PARTIAL: 'bg-amber-100 text-amber-700',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-slate-200 text-slate-500',
};

export default function CsvHistoryTable({ source, academyId }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const res = source === 'HEADQUARTERS'
        ? await csv_hqGetHistory({ academy_id: academyId })
        : await csv_getMyHistory();
      if (res.success) setBatches(res.data.batches);
      setLoading(false);
    })();
  }, [source, academyId]);

  return (
    <Card>
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold mb-3">Import 기록</h3>
        {loading ? (
          <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>
        ) : batches.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-4">기록이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left p-2">날짜</th>
                  <th className="text-left p-2">파일</th>
                  <th className="text-left p-2">게임</th>
                  <th className="text-right p-2">총</th>
                  <th className="text-right p-2">성공</th>
                  <th className="text-right p-2">오류</th>
                  <th className="text-right p-2">중복</th>
                  <th className="text-left p-2">상태</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-b border-slate-50">
                    <td className="p-2 text-slate-500">{new Date(b.created_date).toLocaleString('ko-KR')}</td>
                    <td className="p-2 truncate max-w-[120px]">{b.filename}</td>
                    <td className="p-2 font-mono">{b.game_code || '-'}</td>
                    <td className="p-2 text-right">{b.total_rows}</td>
                    <td className="p-2 text-right text-green-600">{b.imported_rows}</td>
                    <td className="p-2 text-right text-red-600">{b.invalid_rows}</td>
                    <td className="p-2 text-right text-amber-600">{b.duplicate_rows}</td>
                    <td className="p-2"><Badge className={STATUS_STYLES[b.status] || 'bg-slate-100'}>{b.status}</Badge></td>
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