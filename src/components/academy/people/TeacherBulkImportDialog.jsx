import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Upload, Download, Loader2, CheckCircle2, AlertCircle, FileUp } from 'lucide-react';
import * as people from '@/lib/academyPeople';

/**
 * TeacherBulkImportDialog
 * 강사 CSV 대량등록 (TeacherProfile roster 생성만. account linking / 담당반 배정 없음).
 *
 * Flow: CSV 선택 → 파싱 → 미리보기 → 등록 확정 → Backend 호출
 *
 * Backend contract (people_bulkImportTeachers):
 *   rows: [{ teacher_name, teacher_code }]
 *   성공: { ok: true, created_count }
 *   실패: { ok: false, errors: [{ row, field, message }] }
 *
 * CSV 사용자용 컬럼: 이름, 강사번호
 */

const MAX_ROWS = 100;

// CSV 헤더 → 내부 필드 매핑 (한글/영문 모두 수용)
const HEADER_MAP = {
  이름: 'teacher_name',
  teacher_name: 'teacher_name',
  name: 'teacher_name',
  강사번호: 'teacher_code',
  teacher_code: 'teacher_code',
};

const SAMPLE_CSV =
  '\uFEFF이름,강사번호\n' +
  '김선생,T001\n' +
  '박선생,T002\n' +
  '이선생,T003\n';

/**
 * 인용부호를 처리하는 CSV 파서. 단순 split(",") 사용 금지 정책에 따라
 * 따옴표 안의 쉼표/줄바꿈을 안전하게 처리한다.
 */
function parseCsv(text) {
  const rows = [];
  let cur = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cur.push(field);
        field = '';
      } else if (ch === '\n') {
        cur.push(field);
        rows.push(cur);
        cur = [];
        field = '';
      } else if (ch === '\r') {
        // skip CR
      } else {
        field += ch;
      }
    }
  }
  if (field !== '' || cur.length > 0) {
    cur.push(field);
    rows.push(cur);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function buildRowsFromCsv(text) {
  const grid = parseCsv(text);
  if (grid.length === 0) return { rows: [], error: 'CSV 데이터가 비어 있습니다.' };

  const headerCells = grid[0].map((h) => String(h).trim());
  const fieldKeys = headerCells.map((h) => HEADER_MAP[h] || null);

  const required = ['teacher_name', 'teacher_code'];
  for (const req of required) {
    if (!fieldKeys.includes(req)) {
      return { rows: [], error: `필수 컬럼이 없습니다: ${req} (이름, 강사번호 필요)` };
    }
  }

  const rows = [];
  for (let i = 1; i < grid.length; i++) {
    const cells = grid[i];
    const obj = { _rowNo: i + 1, _errors: [] };
    fieldKeys.forEach((key, idx) => {
      if (key) obj[key] = String(cells[idx] || '').trim();
    });
    rows.push(obj);
  }
  return { rows, error: null };
}

export default function TeacherBulkImportDialog({ open, onOpenChange, onImported }) {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState([]);
  const [done, setDone] = useState(null); // { created_count }

  useEffect(() => {
    if (open) {
      setRows([]);
      setParseError(null);
      setServerErrors([]);
      setDone(null);
    }
  }, [open]);

  const handleFile = async (file) => {
    if (!file) return;
    setServerErrors([]);
    setDone(null);
    const text = await file.text();
    const { rows: parsed, error } = buildRowsFromCsv(text);
    if (error) {
      setParseError(error);
      setRows([]);
      return;
    }
    setParseError(null);

    // 클라이언트 사전 검증 (UX용, Backend가 최종 authoritative)
    const seenCodes = new Set();
    const enriched = parsed.map((r) => {
      const errs = [];
      if (!r.teacher_name) errs.push('이름 누락');
      if (!r.teacher_code) errs.push('강사번호 누락');
      if (r.teacher_code) {
        if (seenCodes.has(r.teacher_code)) errs.push('CSV 내부 강사번호 중복');
        else seenCodes.add(r.teacher_code);
      }
      return { ...r, _errors: errs };
    });
    setRows(enriched);
  };

  const validRows = rows.filter((r) => r._errors.length === 0);
  const errorRows = rows.filter((r) => r._errors.length > 0);
  const overLimit = rows.length > MAX_ROWS;

  const canSubmit = rows.length > 0 && errorRows.length === 0 && !overLimit && !submitting;

  const handleSubmit = async () => {
    setSubmitting(true);
    setServerErrors([]);
    const payload = validRows.map((r) => ({
      teacher_name: r.teacher_name,
      teacher_code: r.teacher_code,
    }));
    const res = await people.bulkImportTeachers(payload);
    setSubmitting(false);

    if (res && res.ok === true) {
      setDone({ created_count: res.created_count });
      toast({ title: `강사 ${res.created_count}명이 등록되었습니다.` });
      if (onImported) onImported();
      return;
    }

    const errs = res?.errors || [
      { row: 0, field: 'server', message: res?.error_message || '등록에 실패했습니다.' },
    ];
    setServerErrors(errs);
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teacher_bulk_import_sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const close = () => {
    if (submitting) return;
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="w-4 h-4 text-indigo-600" />
            강사 대량등록
          </DialogTitle>
          <DialogDescription>
            CSV로 강사 roster를 일괄 생성합니다. 계정 연결 및 담당반 배정은 이 기능에서 수행하지 않습니다.
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500" />
            <p className="text-base font-semibold">
              강사 {done.created_count}명이 등록되었습니다.
            </p>
            <Button onClick={close}>닫기</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 안내 + 샘플 */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-600 space-y-0.5">
                <p>컬럼: 이름, 강사번호</p>
                <p>한 번에 최대 {MAX_ROWS}명까지 등록 가능합니다.</p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadSample}>
                <Download className="w-3.5 h-3.5" /> 샘플 CSV
              </Button>
            </div>

            {/* 파일 선택 */}
            <div className="space-y-2">
              <Input
                type="file"
                accept=".csv"
                onChange={(e) => handleFile(e.target.files?.[0])}
                disabled={submitting}
              />
              {parseError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{parseError}</p>
                </div>
              )}
            </div>

            {/* 미리보기 */}
            {rows.length > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">총 행</p>
                    <p className="text-lg font-semibold text-slate-900">{rows.length}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-xs text-emerald-600">정상</p>
                    <p className="text-lg font-semibold text-emerald-700">{validRows.length}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-red-50 border border-red-200">
                    <p className="text-xs text-red-600">오류</p>
                    <p className="text-lg font-semibold text-red-700">{errorRows.length}</p>
                  </div>
                </div>

                {overLimit && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-700">
                      한 번에 최대 {MAX_ROWS}명까지 등록 가능합니다. (현재 {rows.length}명)
                    </p>
                  </div>
                )}

                <div className="overflow-x-auto max-h-64 border border-slate-200 rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr className="text-left text-slate-500">
                        <th className="py-2 px-2 font-medium">행</th>
                        <th className="py-2 px-2 font-medium">이름</th>
                        <th className="py-2 px-2 font-medium">강사번호</th>
                        <th className="py-2 px-2 font-medium">상태</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, idx) => (
                        <tr
                          key={idx}
                          className="border-t border-slate-100 align-top"
                        >
                          <td className="py-1.5 px-2 text-slate-400 font-mono">{r._rowNo}</td>
                          <td className="py-1.5 px-2 text-slate-700">{r.teacher_name || '-'}</td>
                          <td className="py-1.5 px-2 text-slate-700 font-mono">{r.teacher_code || '-'}</td>
                          <td className="py-1.5 px-2">
                            {r._errors.length === 0 ? (
                              <span className="text-emerald-600">정상</span>
                            ) : (
                              <span className="text-red-600">{r._errors.join(', ')}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Backend 검증 에러 */}
            {serverErrors.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-red-700">서버 검증 오류 (등록 중단):</p>
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {serverErrors.map((e, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2 rounded bg-red-50 border border-red-200 text-xs"
                    >
                      <span className="font-mono text-red-700 shrink-0">
                        행 {e.row}
                      </span>
                      {e.field && (
                        <span className="text-red-500 shrink-0">[{e.field}]</span>
                      )}
                      <span className="text-red-700">{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {!done && (
          <DialogFooter>
            <Button variant="outline" onClick={close} disabled={submitting}>
              취소
            </Button>
            <Button onClick={handleSubmit} disabled={!canSubmit}>
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {submitting ? '등록 중...' : `${validRows.length}명 등록`}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}