import React from 'react';
import CsvImportWizard from '@/components/csv/CsvImportWizard';
import CsvHistoryTable from '@/components/csv/CsvHistoryTable';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';

export default function AcademyCsvImport() {
  const { academy_name, academy_code } = useCurrentAcademy();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">CSV 업로드</h1>
        <p className="text-sm text-slate-500 mt-1">CSV 파일로 문제를 일괄 등록합니다.</p>
      </div>
      <CsvImportWizard source="ACADEMY" academyName={academy_name} academyCode={academy_code} />
      <CsvHistoryTable source="ACADEMY" />
    </div>
  );
}