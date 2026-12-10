import React, { useState } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';

export default function CsvUploadStep({ onUploaded, disabled }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file });
      onUploaded(res.file_url, file.name, file.size);
    } catch (e) {
      toast({ title: '업로드 실패', description: e.message, variant: 'destructive' });
    }
    setUploading(false);
  };

  return (
    <div className="space-y-3">
      <input
        type="file"
        accept=".csv"
        onChange={(e) => setFile(e.target.files[0])}
        className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
      />
      <Button onClick={handleUpload} disabled={!file || uploading || disabled}>
        {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {uploading ? '업로드 중...' : '업로드 및 검증'}
      </Button>
    </div>
  );
}