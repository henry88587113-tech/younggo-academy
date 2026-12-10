import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertCircle } from 'lucide-react';

function StatCard({ label, value, color, icon: Icon }) {
  return (
    <Card><CardContent className="p-3 text-center">
      {Icon && <Icon className={`w-4 h-4 mx-auto mb-1 ${color}`} />}
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </CardContent></Card>
  );
}

export default function CsvPreviewTable({ preview }) {
  if (!preview) return null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="전체" value={preview.total_rows} color="text-slate-700" />
        <StatCard label="정상" value={preview.valid_rows} color="text-green-600" icon={CheckCircle} />
        <StatCard label="오류" value={preview.invalid_rows} color="text-red-600" icon={XCircle} />
        <StatCard label="중복" value={preview.duplicate_rows} color="text-amber-600" icon={AlertCircle} />
      </div>
      {preview.sample_valid?.length > 0 && (
        <Card><CardContent className="p-4">
          <h4 className="text-sm font-semibold mb-2">정상 행 샘플</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500"><tr>
                <th className="text-left p-1">question_text</th>
                <th className="text-left p-1">answer</th>
                <th className="text-left p-1">options</th>
              </tr></thead>
              <tbody>
                {preview.sample_valid.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="p-1 truncate max-w-xs">{r.question_text}</td>
                    <td className="p-1">{r.answer}</td>
                    <td className="p-1 text-slate-400">{[r.option_1, r.option_2, r.option_3, r.option_4].filter(Boolean).join(' / ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent></Card>
      )}
      {preview.errors?.length > 0 && (
        <Card><CardContent className="p-4">
          <h4 className="text-sm font-semibold mb-2">오류 목록 ({preview.errors.length}건)</h4>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {preview.errors.slice(0, 20).map((e, i) => (
              <div key={i} className="text-xs flex gap-2 items-start">
                <Badge variant="outline" className="shrink-0">행 {e.row_number}</Badge>
                {e.column_name && (
                  <Badge variant="outline" className="shrink-0 bg-amber-50">{e.column_name}</Badge>
                )}
                <span className="text-red-600">{e.error_message}</span>
              </div>
            ))}
            {preview.errors.length > 20 && <p className="text-xs text-slate-400">... 외 {preview.errors.length - 20}건</p>}
          </div>
        </CardContent></Card>
      )}
    </div>
  );
}