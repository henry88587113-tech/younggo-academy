import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
  FileBarChart,
  Copy,
  ExternalLink,
  Sparkles,
  Trash2,
  Send,
  Loader2,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import * as people from '@/lib/academyPeople';
import { useGameNames } from '@/lib/gameNames';
import { copyText } from '@/lib/parentReport';
import ParentReportCard from '@/components/academy/ParentReportCard';
import { ATTENDANCE_LOGS_COLLECTION } from '@/lib/checkinKiosk';
import {
  computeLearningStats,
  buildAutoTeacherNote,
  buildReportShareMessage,
  buildReportSnapshot,
  makeReportToken,
  reportShareUrl,
  REPORT_PERIODS,
  kstDateString,
} from '@/lib/parentLearningReport';

/**
 * AcademyReports — 학부모 주간/월간 학습 리포트 (원장 화면 · 0원)
 *
 * 1. 학생 + 주간/월간을 고르면 기존 학습 기록(GameResult · AttendanceRecord · attendance_logs)을
 *    그대로 모아 리포트 카드를 바로 미리 보여 준다.
 * 2. [리포트 만들고 카톡·문자용 링크 복사] → ParentReport 스냅샷 저장 + 공유 링크(#/r/<토큰>)와
 *    안내 문구를 클립보드에 복사. 카톡·문자에 붙여넣기만 하면 끝. (유료 알림톡 불필요 · 0원)
 * 3. 학부모 화면에는 학생 이름·반·기간·집계 숫자·선생님 한마디만 나온다 (개인정보 없음).
 */
export default function AcademyReports() {
  const { academy, academy_id, academy_name, academy_code } = useCurrentAcademy();
  const { nameMap } = useGameNames();
  const { toast } = useToast();

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [reports, setReports] = useState([]);
  const [loadingBase, setLoadingBase] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [periodKey, setPeriodKey] = useState('weekly');
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [note, setNote] = useState('');
  const noteDirtyRef = useRef(false);
  const [generating, setGenerating] = useState(false);
  const [share, setShare] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const loadBase = useCallback(async () => {
    const [sRes, cRes] = await Promise.all([people.student_list(), people.class_list()]);
    if (sRes.success) setStudents(sRes.data.students || []);
    if (cRes.success) setClasses(cRes.data.classes || []);
    setLoadingBase(false);
  }, []);

  const loadReports = useCallback(async () => {
    if (!academy_id) return;
    try {
      const rows = await base44.entities.ParentReport.filter({ academy_id }, '-created_date', 30);
      setReports(rows || []);
    } catch (e) {
      setReports([]);
    }
  }, [academy_id]);

  useEffect(() => { loadBase(); }, [loadBase]);
  useEffect(() => { loadReports(); }, [loadReports]);

  const classMap = useMemo(() => {
    const map = {};
    for (const c of classes) map[c.id] = c;
    return map;
  }, [classes]);

  const activeStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'ACTIVE')
      .slice()
      .sort((a, b) => String(a.student_name || '').localeCompare(String(b.student_name || ''), 'ko'));
  }, [students]);

  const student = useMemo(
    () => activeStudents.find((s) => String(s.id) === String(selectedId)) || null,
    [activeStudents, selectedId]
  );
  const studentClass = student?.class_id ? classMap[student.class_id] : null;

  // 학생·기간이 바뀌면 기존 학습 기록을 모아 숫자를 다시 계산한다
  useEffect(() => {
    if (!student || !academy_id) {
      setStats(null);
      return undefined;
    }
    let alive = true;
    setStatsLoading(true);
    (async () => {
      try {
        if (isFirestore()) await refreshCollections(['GameResult', 'AttendanceRecord', ATTENDANCE_LOGS_COLLECTION]);
        const [results, records, logs] = await Promise.all([
          base44.entities.GameResult.filter({ academy_id, student_id: student.id }),
          base44.entities.AttendanceRecord.filter({ academy_id, student_id: student.id }),
          base44.entities[ATTENDANCE_LOGS_COLLECTION].filter({ academy_id, student_id: student.id }),
        ]);
        if (!alive) return;
        const st = computeLearningStats({
          results: results || [],
          attendanceRecords: records || [],
          logs: logs || [],
          periodKey,
          refDate: kstDateString(),
          getGameName: (code) => nameMap[code] || code,
        });
        setStats(st);
      } catch (e) {
        if (alive) setStats(null);
      }
      if (alive) setStatsLoading(false);
    })();
    return () => { alive = false; };
  }, [student, academy_id, periodKey, nameMap]);

  // 학생이 바뀌면 선생님 한마디를 자동 초안으로 되돌린다
  useEffect(() => {
    noteDirtyRef.current = false;
    setNote('');
    setShare(null);
  }, [selectedId, periodKey]);

  useEffect(() => {
    if (stats && !noteDirtyRef.current) {
      setNote(buildAutoTeacherNote(stats, student?.student_name));
    }
  }, [stats, student]);

  const previewReport = useMemo(() => {
    if (!student || !stats) return null;
    return {
      academy_name: academy_name || '학원',
      academy_color: academy?.primary_color || '#2563EB',
      student_name: student.student_name,
      class_name: studentClass?.class_name || '',
      period_type: periodKey,
      period_label: stats.range.label,
      stats,
      teacher_note: note,
    };
  }, [student, stats, academy_name, academy, studentClass, periodKey, note]);

  const generate = async () => {
    if (!student || !stats || generating) return;
    setGenerating(true);
    try {
      const token = makeReportToken();
      const finalNote = (note || buildAutoTeacherNote(stats, student.student_name)).trim();
      const snapshot = buildReportSnapshot({
        token,
        academy: { id: academy_id, academy_code, academy_name, primary_color: academy?.primary_color },
        studentName: student.student_name,
        className: studentClass?.class_name || '',
        stats,
        teacherNote: finalNote,
        createdByName: '',
      });
      // 공개 리포트에는 학생 id·전화·이메일 등 민감정보를 저장하지 않는다
      snapshot.created_date = new Date().toISOString();
      await base44.entities.ParentReport.create(snapshot);
      const url = reportShareUrl(token);
      const message = buildReportShareMessage({
        academyName: academy_name,
        studentName: student.student_name,
        periodLabel: stats.range.label,
        stats,
        token,
      });
      setShare({ url, message, token });
      const ok = await copyText(message);
      toast({
        title: ok ? '리포트 링크와 문구를 복사했습니다!' : '리포트를 만들었습니다.',
        description: ok ? '카톡·문자에 그대로 붙여넣으세요. (0원)' : '아래 문구를 직접 복사해 주세요.',
      });
      loadReports();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '리포트를 만들지 못했습니다.' });
    }
    setGenerating(false);
  };

  const copyLinkOnly = async (url, id) => {
    const ok = await copyText(url);
    setCopiedId(ok ? id : '');
    setTimeout(() => setCopiedId(''), 1800);
    toast({ title: ok ? '리포트 링크를 복사했습니다.' : '복사하지 못했습니다.' });
  };

  const copyHistoryMessage = async (r) => {
    const message = buildReportShareMessage({
      academyName: r.academy_name || academy_name,
      studentName: r.student_name,
      periodLabel: r.period_label,
      stats: r.stats,
      token: r.report_token || r.id,
    });
    const ok = await copyText(message);
    toast({ title: ok ? '리포트 링크와 문구를 복사했습니다.' : '복사하지 못했습니다.' });
  };

  const removeReport = async (r) => {
    if (!window.confirm(`${r.student_name} 학생의 리포트 링크를 삭제할까요?\n지금까지 보낸 링크는 더 이상 열리지 않습니다.`)) return;
    try {
      await base44.entities.ParentReport.delete(r.id);
      toast({ title: '리포트를 삭제했습니다.' });
      if (share?.token === (r.report_token || r.id)) setShare(null);
      loadReports();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || '삭제하지 못했습니다.' });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
          <FileBarChart className="w-5 h-5 text-slate-700" />
          학부모 학습 리포트
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          주간·월간 학습 리포트를 만들어 <b>0원 공유 링크</b>로 카톡·문자에 보냅니다. 학부모는 로그인 없이 열어요.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* 왼쪽 — 만들기 */}
        <div className="space-y-4">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>학생</Label>
                  <Select value={selectedId} onValueChange={setSelectedId}>
                    <SelectTrigger data-testid="report-student-select">
                      <SelectValue placeholder={loadingBase ? '불러오는 중…' : '학생을 골라 주세요'} />
                    </SelectTrigger>
                    <SelectContent>
                      {activeStudents.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.student_name} {s.class_id && classMap[s.class_id] ? `· ${classMap[s.class_id].class_name}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>기간</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {REPORT_PERIODS.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setPeriodKey(p.key)}
                        data-testid={`report-period-${p.key}`}
                        className={`rounded-md border px-2 py-2 text-center transition-colors ${
                          periodKey === p.key
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="block text-[13px] font-bold">{p.label}</span>
                        <span className={`block text-[10.5px] ${periodKey === p.key ? 'text-white/75' : 'text-slate-400'}`}>{p.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="teacher-note">선생님 한마디 (선택)</Label>
                  <button
                    type="button"
                    className="text-[11.5px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                    onClick={() => {
                      noteDirtyRef.current = false;
                      setNote(buildAutoTeacherNote(stats, student?.student_name));
                    }}
                    disabled={!stats}
                  >
                    <Sparkles className="w-3 h-3" />
                    자동 문구로 채우기
                  </button>
                </div>
                <Textarea
                  id="teacher-note"
                  rows={2}
                  maxLength={200}
                  value={note}
                  onChange={(e) => { noteDirtyRef.current = true; setNote(e.target.value); }}
                  placeholder="학생을 골라 주세요"
                  data-testid="report-teacher-note-input"
                />
                <p className="text-[11px] text-slate-400 text-right">{note.length} / 200자</p>
              </div>

              <Button
                className="w-full h-11 text-[15px] font-bold"
                onClick={generate}
                disabled={!student || !stats || statsLoading || generating}
                data-testid="report-generate"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {generating ? '만드는 중…' : '리포트 만들고 카톡·문자용 링크 복사'}
              </Button>
              <p className="flex items-start gap-1.5 text-[11.5px] text-slate-400 break-keep">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                리포트에는 학생 이름·반·기간·집계 숫자·선생님 한마디만 담겨요. 학부모 전화번호·이메일은 넣지 않습니다.
              </p>
            </CardContent>
          </Card>

          {share && (
            <Card className="border-emerald-200 bg-emerald-50/70 shadow-sm" data-testid="report-share-box">
              <CardContent className="p-4 space-y-2.5">
                <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  리포트를 만들었어요 — 카톡·문자에 붙여넣기만 하세요
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input readOnly value={share.url} className="bg-white font-mono text-xs" data-testid="report-share-url" />
                  <div className="flex gap-2 shrink-0">
                    <Button variant="outline" className="bg-white" onClick={() => copyLinkOnly(share.url, share.token)}>
                      {copiedId === share.token ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      링크만 복사
                    </Button>
                    <Button asChild variant="outline" className="bg-white">
                      <a href={share.url} target="_blank" rel="noopener noreferrer" data-testid="report-open-public">
                        <ExternalLink className="w-4 h-4" />
                        학부모 화면
                      </a>
                    </Button>
                  </div>
                </div>
                <Textarea readOnly value={share.message} rows={5} className="bg-white text-[12.5px]" data-testid="report-share-message" />
              </CardContent>
            </Card>
          )}

          {/* 보낸 리포트 */}
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-4 space-y-2.5">
              <h2 className="text-[15px] font-bold text-slate-900">보낸 리포트 <span className="text-slate-400 font-medium">· 최근 {reports.length}개</span></h2>
              {reports.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">아직 만든 리포트가 없어요.</p>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="report-history">
                  {reports.map((r) => {
                    const token = r.report_token || r.id;
                    const url = reportShareUrl(token);
                    return (
                      <li key={r.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {r.student_name}
                            <span className="ml-1.5 text-[11px] font-semibold text-slate-500">
                              {r.period_type === 'monthly' ? '월간' : '주간'} · {r.period_label}
                            </span>
                          </p>
                          <p className="text-[11.5px] text-slate-400 truncate">
                            정답률 {r.stats?.accuracy ?? 0}% · 게임 {r.stats?.games_played ?? 0}회 · 출석 {r.stats?.attendance_days ?? 0}일
                            {r.created_date ? ` · ${String(r.created_date).slice(0, 10)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button size="sm" variant="outline" onClick={() => copyHistoryMessage(r)} data-testid={`report-history-copy-${r.id}`}>
                            <Copy className="w-3.5 h-3.5" />
                            복사
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3.5 h-3.5" />
                              열기
                            </a>
                          </Button>
                          <Button size="sm" variant="ghost" className="text-slate-400 hover:text-rose-600" onClick={() => removeReport(r)} data-testid={`report-history-delete-${r.id}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 오른쪽 — 학부모가 보게 될 화면 미리보기 */}
        <div className="space-y-2">
          <p className="text-[12px] font-semibold text-slate-500 px-1">학부모가 보게 될 화면 (미리보기)</p>
          {!student ? (
            <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white/70 p-10 text-center text-slate-400 text-sm">
              학생을 고르면 리포트가 바로 만들어져요.
            </div>
          ) : statsLoading || !previewReport ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 flex flex-col items-center gap-2 text-slate-400 text-sm">
              <Loader2 className="w-6 h-6 animate-spin" />
              학습 기록을 모으는 중…
            </div>
          ) : (
            <div className="mx-auto w-full max-w-md" data-testid="report-preview">
              <ParentReportCard report={previewReport} testId="report-preview-card" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
