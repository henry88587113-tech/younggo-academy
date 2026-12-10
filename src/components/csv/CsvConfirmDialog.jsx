import React from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

function Row({ label, value, green, amber, red, bold }) {
  const cls = bold ? 'font-bold' : '';
  const color = green ? 'text-green-600' : amber ? 'text-amber-600' : red ? 'text-red-600' : 'text-slate-800';
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={`${cls} ${color}`}>{value}</span>
    </div>
  );
}

export default function CsvConfirmDialog({ preview, academyName, filename, onConfirm, onCancel, importing }) {
  if (!preview) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={importing ? undefined : onCancel}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold">최종 확인</h3>
        <div className="space-y-2 text-sm">
          <Row label="대상 학원" value={academyName || '-'} />
          <Row label="파일" value={filename || '-'} />
          <Row label="게임" value={preview.game_code || '-'} />
          <Row label="정상 문제" value={`${preview.valid_rows}개`} green />
          <Row label="중복" value={`${preview.duplicate_rows}개`} amber />
          <Row label="오류" value={`${preview.invalid_rows}개`} red />
          <div className="border-t border-slate-200 pt-2">
            <Row label="실제 등록 예정" value={`${preview.valid_rows}개`} bold />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={importing}>취소</Button>
          <Button onClick={onConfirm} disabled={importing || preview.valid_rows === 0}>
            {importing && <Loader2 className="w-4 h-4 animate-spin" />}
            등록하기
          </Button>
        </div>
      </div>
    </div>
  );
}