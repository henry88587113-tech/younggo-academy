import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import CsvImportWizard from '@/components/csv/CsvImportWizard';
import CsvHistoryTable from '@/components/csv/CsvHistoryTable';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { AlertCircle, Building2 } from 'lucide-react';

export default function HQCsvImport() {
  const { selectedAcademy } = useSelectedAcademy();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">CSV 업로드</h1>
        <p className="text-sm text-slate-500 mt-1">선택한 학원에 CSV 문제를 대리 등록합니다.</p>
      </div>
      {!selectedAcademy ? (
        <Card><CardContent className="p-8 text-center space-y-3">
          <AlertCircle className="w-10 h-10 mx-auto text-amber-500" />
          <p className="text-sm text-slate-600">먼저 대상 학원을 선택하세요.</p>
          <p className="text-xs text-slate-400">학원관리에서 학원을 선택한 후 이 페이지로 돌아오세요.</p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to="/hq/academies">
              <Building2 className="w-4 h-4 mr-1.5" />
              학원 선택하기
            </Link>
          </Button>
        </CardContent></Card>
      ) : (
        <>
          <CsvImportWizard
            source="HEADQUARTERS"
            academyId={selectedAcademy.id}
            academyName={selectedAcademy.academy_name}
            academyCode={selectedAcademy.academy_code}
          />
          <CsvHistoryTable source="HEADQUARTERS" academyId={selectedAcademy.id} />
        </>
      )}
    </div>
  );
}