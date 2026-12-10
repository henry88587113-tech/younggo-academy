import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { ArrowLeft, CheckCircle, Loader2 } from 'lucide-react';
import CsvTemplateInfo from './CsvTemplateInfo';
import CsvUploadStep from './CsvUploadStep';
import CsvPreviewTable from './CsvPreviewTable';
import CsvConfirmDialog from './CsvConfirmDialog';
import { csv_createBatch, csv_parseAndValidate, csv_confirmImport } from '@/lib/csvImport';

export default function CsvImportWizard({ source, academyId, academyName, academyCode }) {
  const { toast } = useToast();
  const [step, setStep] = useState('upload');
  const [batch, setBatch] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState(null);

  const handleUploaded = async (file_url, filename, file_size) => {
    setBusy(true);
    const batchRes = await csv_createBatch({
      file_url, filename, file_size, source,
      academy_id: source === 'HEADQUARTERS' ? academyId : undefined,
    });
    if (!batchRes.success) {
      toast({ title: '배치 생성 실패', description: batchRes.error_message, variant: 'destructive' });
      setBusy(false); return;
    }
    const validateRes = await csv_parseAndValidate({ batch_id: batchRes.data.batch.id });
    setBusy(false);
    if (!validateRes.success) {
      toast({ title: '검증 실패', description: validateRes.error_message, variant: 'destructive' });
      return;
    }
    setBatch(batchRes.data.batch);
    setPreview(validateRes.data);
    setStep('preview');
  };

  const handleConfirm = async () => {
    setBusy(true);
    const res = await csv_confirmImport({ batch_id: batch.id });
    setBusy(false);
    setShowConfirm(false);
    if (!res.success) {
      toast({ title: 'Import 실패', description: res.error_message, variant: 'destructive' });
      return;
    }
    setResult(res.data);
    setStep('result');
    toast({ title: `Import 완료: ${res.data.imported_rows}개` });
  };

  const handleReset = () => {
    setStep('upload'); setBatch(null); setPreview(null); setResult(null);
  };

  return (
    <div className="space-y-4">
      {academyName && (
        <Card><CardContent className="p-3 flex items-center gap-3 text-sm">
          <span className="text-slate-500">대상 학원:</span>
          <span className="font-semibold">{academyName}</span>
          {academyCode && <span className="text-xs text-slate-400 font-mono">{academyCode}</span>}
        </CardContent></Card>
      )}
      <CsvTemplateInfo />
      {step === 'upload' && (
        <Card><CardContent className="p-4">
          <h3 className="text-sm font-semibold mb-3">CSV 파일 업로드</h3>
          <CsvUploadStep onUploaded={handleUploaded} disabled={busy} />
          {busy && <p className="text-xs text-slate-500 mt-2 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> 검증 중...</p>}
        </CardContent></Card>
      )}
      {step === 'preview' && preview && (
        <div className="space-y-4">
          <CsvPreviewTable preview={preview} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={handleReset}>취소</Button>
            <Button onClick={() => setShowConfirm(true)} disabled={preview.valid_rows === 0}>
              등록 확인 ({preview.valid_rows}개)
            </Button>
          </div>
          {showConfirm && (
            <CsvConfirmDialog
              preview={preview}
              academyName={academyName}
              filename={batch?.filename}
              importing={busy}
              onConfirm={handleConfirm}
              onCancel={() => setShowConfirm(false)}
            />
          )}
        </div>
      )}
      {step === 'result' && result && (
        <Card><CardContent className="p-6 text-center space-y-3">
          <CheckCircle className="w-12 h-12 mx-auto text-green-500" />
          <h3 className="text-lg font-semibold">Import 완료</h3>
          <p className="text-sm text-slate-500">{result.imported_rows}개 문제가 등록되었습니다. (상태: {result.status})</p>
          <Button onClick={handleReset}><ArrowLeft className="w-4 h-4" /> 새 업로드</Button>
        </CardContent></Card>
      )}
    </div>
  );
}