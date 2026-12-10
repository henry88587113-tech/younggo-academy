import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Archive, Loader2, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import { question_listHQ, question_archiveGlobal } from '@/lib/hqQuestions';
import { gameCatalog_list } from '@/lib/academyQuestions';
import HQQuestionFilters from '@/components/hq/questions/HQQuestionFilters';
import HQQuestionFormDialog from '@/components/hq/questions/HQQuestionFormDialog';

const OWNER_LABELS = {
  GLOBAL: { label: '본사 공통', style: 'bg-indigo-100 text-indigo-700' },
  ACADEMY: { label: '학원', style: 'bg-emerald-100 text-emerald-700' },
  TEST: { label: '테스트', style: 'bg-slate-100 text-slate-600' },
};

const STATUS_STYLES = {
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE: 'bg-amber-100 text-amber-700',
  ARCHIVED: 'bg-slate-200 text-slate-600',
};

const PAGE_SIZE = 20;

export default function HQQuestions() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [academies, setAcademies] = useState([]);
  const [games, setGames] = useState([]);
  const [filters, setFilters] = useState({ status: 'ACTIVE' });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [qRes, aRes, gRes] = await Promise.all([
      question_listHQ({ ...filters, page, page_size: PAGE_SIZE }),
      academies.length ? Promise.resolve({ success: true, data: { academies } }) : base44.entities.Academy.list(),
      gameCatalog_list(),
    ]);
    if (qRes.success) {
      setQuestions(qRes.data.questions);
      setTotal(qRes.data.total);
    }
    if (aRes.success && !academies.length) setAcademies(aRes.data.academies || aRes.data || []);
    if (gRes.success) setGames(gRes.data.games);
    setLoading(false);
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleArchive = async (q) => {
    if (!confirm('이 GLOBAL 문제를 보관함으로 이동할까요? (ARCHIVED)')) return;
    const res = await question_archiveGlobal({ id: q.id });
    if (res.success) {
      toast({ title: '보관 완료' });
      load();
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
  };

  const academyName = (id) => {
    const a = academies.find((x) => x.id === id);
    return a ? a.academy_name : id ? id.slice(0, 8) : '-';
  };

  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">문제관리</h1>
          <p className="text-sm text-slate-500 mt-1">전체 Question Bank 조회 · GLOBAL 문제 CRUD</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4" /> GLOBAL 문제 생성
        </Button>
      </div>

      <HQQuestionFilters filters={filters} setFilters={setFilters} academies={academies} games={games} />

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : questions.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-16">문제가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs text-slate-500">
                    <th className="px-4 py-3 font-medium">owner</th>
                    <th className="px-4 py-3 font-medium">학원</th>
                    <th className="px-4 py-3 font-medium">게임</th>
                    <th className="px-4 py-3 font-medium">문제</th>
                    <th className="px-4 py-3 font-medium">정답</th>
                    <th className="px-4 py-3 font-medium">상태</th>
                    <th className="px-4 py-3 font-medium text-right">작업</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q) => {
                    const owner = OWNER_LABELS[q.owner_type] || { label: q.owner_type, style: 'bg-slate-100 text-slate-600' };
                    const isGlobal = q.owner_type === 'GLOBAL';
                    return (
                      <tr key={q.id} className={q.status === 'ARCHIVED' ? 'opacity-60' : ''}>
                        <td className="px-4 py-3"><Badge className={owner.style}>{owner.label}</Badge></td>
                        <td className="px-4 py-3 text-xs text-slate-500">{academyName(q.academy_id)}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{q.game_code}</td>
                        <td className="px-4 py-3 max-w-xs truncate text-slate-800">{q.question_text}</td>
                        <td className="px-4 py-3 text-slate-600">{q.answer}</td>
                        <td className="px-4 py-3"><Badge className={STATUS_STYLES[q.status] || 'bg-slate-100 text-slate-600'}>{q.status}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          {isGlobal ? (
                            <div className="flex items-center justify-end gap-1">
                              <Button size="icon" variant="ghost" onClick={() => { setEditing(q); setShowForm(true); }} title="수정">
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              {q.status !== 'ARCHIVED' && (
                                <Button size="icon" variant="ghost" onClick={() => handleArchive(q)} title="보관">
                                  <Archive className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">읽기 전용</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>총 {total}건 · {page} / {totalPages} 페이지</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>이전</Button>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>다음</Button>
        </div>
      </div>

      {showForm && (
        <HQQuestionFormDialog
          question={editing}
          onClose={() => setShowForm(false)}
          onChanged={load}
        />
      )}
    </div>
  );
}