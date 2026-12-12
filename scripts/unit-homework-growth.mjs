import { analyzeHomework, summarizeStudentHomework } from '../src/server/shared/homeworkAnalytics.ts';
import { buildGrowth, kstWeekStart } from '../src/server/shared/learningGrowth.ts';

const DAY = 86400000;
const now = Date.parse('2026-12-13T07:00:00+09:00');
const iso = (ms) => new Date(ms).toISOString();
const results = [];
const t = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const students = [
  { id: 's1', student_name: '김하나', class_id: 'c1' },
  { id: 's2', student_name: '이둘', class_id: 'c1' },
];
const assignments = [
  // 어제 마감 (지연)
  {
    id: 'a_yesterday', status: 'PUBLISHED', target_type: 'CLASS', class_id: 'c1',
    title: '어제 문장 학습', published_at: iso(now - 2 * DAY), due_at: iso(now - 1 * DAY),
    assignment_date: iso(now - 2 * DAY), timezone: 'Asia/Seoul',
  },
  // 이틀 뒤 마감 (진행중)
  {
    id: 'a_future', status: 'PUBLISHED', target_type: 'CLASS', class_id: 'c1',
    title: '주말 단어 학습', published_at: iso(now - 1 * DAY), due_at: iso(now + 2 * DAY),
    assignment_date: iso(now - 1 * DAY), timezone: 'Asia/Seoul',
  },
];
const items = [
  { id: 'i1', assignment_id: 'a_yesterday', game_code: 'GAME-001', required_count: 1, min_accuracy_percent: 80, sequence_no: 0, is_required: true },
  { id: 'i2', assignment_id: 'a_future', game_code: 'GAME-006', required_count: 1, min_accuracy_percent: 80, sequence_no: 0, is_required: true },
  { id: 'i3', assignment_id: 'a_future', game_code: 'GAME-004', required_count: 2, min_accuracy_percent: 70, sequence_no: 1, is_required: true },
];
const sessions = [
  { id: 'ses1', session_status: 'COMPLETED' },
  { id: 'ses2', session_status: 'COMPLETED' },
  { id: 'ses3', session_status: 'COMPLETED' },
  { id: 'ses4', session_status: 'COMPLETED' },
  { id: 'ses5', session_status: 'ABANDONED' },
];
const grs = [
  // s1: 어제 숙제 GAME-001 accuracy 90 → 완료
  { id: 'g1', student_id: 's1', session_id: 'ses1', game_code: 'GAME-001', accuracy_percent: 90, completed_at: iso(now - 1.5 * DAY) },
  // s1: 미래 숙제 GAME-006 accuracy 65 (<80) → 미달
  { id: 'g2', student_id: 's1', session_id: 'ses2', game_code: 'GAME-006', accuracy_percent: 65, completed_at: iso(now - 0.5 * DAY) },
  // s1: GAME-004 1회만 (2회 필요) + 세션 ABANDONED 1건은 제외
  { id: 'g3', student_id: 's1', session_id: 'ses3', game_code: 'GAME-004', accuracy_percent: 75, completed_at: iso(now - 0.4 * DAY) },
  // s2: 어제 숙제 정확도 70 (<80) → 미달 → 지연
  { id: 'g4', student_id: 's2', session_id: 'ses4', game_code: 'GAME-001', accuracy_percent: 70, completed_at: iso(now - 1.4 * DAY) },
  // s2: ABANDONED 세션 결과는 인정 안 됨
  { id: 'g5', student_id: 's2', session_id: 'ses5', game_code: 'GAME-006', accuracy_percent: 100, completed_at: iso(now - 0.3 * DAY) },
];

const { students: rows, summary } = analyzeHomework({
  students, assignments, items, results: grs, sessions,
  classMap: { c1: '초등 1반' }, now, windowDays: 14,
});

const s1 = rows.find((r) => r.student_id === 's1');
const s2 = rows.find((r) => r.student_id === 's2');

t('어제 숙제 완료 처리', s1.completed_assignments === 1, `completed=${s1.completed_assignments}`);
t('미래 숙제는 진행중(정확도 미달 + 1/2회)', s1.missing[0]?.status === 'IN_PROGRESS', s1.missing.map((m) => `${m.title}:${m.status}`).join(','));
t('정확도 65%는 80% 기준 미달', s1.missing.some((m) => m.items.some((i) => i.game_code === 'GAME-006' && i.completed_count === 0)));
t('2회 필요 항목 1회만 인정', s1.missing.some((m) => m.items.some((i) => i.game_code === 'GAME-004' && i.completed_count === 1 && i.remaining === 1)));
t('ABANDONED 세션 결과 제외', s2.missing.some((m) => m.items.some((i) => i.game_code === 'GAME-006' && i.completed_count === 0)));
t('s2 지연 판정', s2.status === 'OVERDUE' && s2.max_overdue_days >= 1, `status=${s2.status} overdue=${s2.max_overdue_days}일`);
t('지연 숙제 요약', summary.overdue_assignments === 1 && summary.students_with_incomplete === 2, JSON.stringify(summary));
t('완료율 계산', summary.completion_rate === 25, `completion=${summary.completion_rate}%`);
const headline = summarizeStudentHomework(s1).headline;
t('학생 알림 문구', /미완료 게임 숙제 1건/.test(headline), headline);

/* ---------------- 성장 그래프 엔진 ---------------- */
const growthStudents = [{ id: 's1', student_name: '김하나', class_id: 'c1', status: 'ACTIVE' }, { id: 's3', student_name: '박셋', class_id: 'c2', status: 'ACTIVE' }];
const mk = (sid, daysAgo, acc, score = 50) => {
  const ms = now - daysAgo * DAY;
  return {
    id: `${sid}-${daysAgo}-${acc}`, student_id: sid, game_code: 'GAME-001',
    accuracy_percent: acc, correct_count: acc, total_questions: 100, score,
    completed_at: iso(ms),
  };
};
const growthResults = [
  mk('s1', 20, 50), mk('s1', 15, 55), mk('s1', 10, 70), mk('s1', 5, 80), mk('s1', 2, 90),
  mk('s3', 20, 92), mk('s3', 16, 88), mk('s3', 11, 70), mk('s3', 6, 55), mk('s3', 2, 45),
];
const g = buildGrowth({
  results: growthResults, students: growthStudents,
  classMap: { c1: '초등 1반', c2: '중등 1반' }, weeks: 4, now,
});
const gs1 = g.students.find((s) => s.student_id === 's1');
t('회차별 시리즈 5개', gs1.series.length === 5 && gs1.series[0].index === 1);
t('개인 성장 Δ 계산(첫3 평균→최근3 평균)', gs1.delta === 21.7 && gs1.trend === 'UP', `delta=${gs1.delta} trend=${gs1.trend}`);
t('주간 버킷 생성', g.weekly.length === 4 && g.weekly.some((w) => w.sessions > 0), g.weekly.map((w) => w.label).join(','));
t('반별 요약 생성', g.classes.length === 2 && g.classes.every((c) => typeof c.delta === 'number'), g.classes.map((c) => `${c.class_name}:${c.delta}`).join(','));
t('하락 학생 분류', g.students.some((s) => s.student_id === 's3' && s.trend === 'DOWN'), (g.students.find((s) => s.student_id === 's3') || {}).trend);
t('요약 상승 학생 수', g.summary.improving >= 1 && g.summary.declining >= 1, JSON.stringify(g.summary));
t('주 시작일 월요일', /^\d{4}-\d{2}-\d{2}$/.test(kstWeekStart(now)), kstWeekStart(now));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length === 0 ? 0 : 1);
