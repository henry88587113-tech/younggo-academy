/**
 * audit-cleanup.mjs — 검수로 만든 임시 데이터 정리 (dry-run 기본)
 *   node scripts/audit-cleanup.mjs          → 미리보기
 *   node scripts/audit-cleanup.mjs --apply  → 실제 삭제
 */
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const APPLY = process.argv.includes('--apply');
const SINCE = '2026-12-11T20:10:00Z'; // 이번 검수 시작 시각

function unwrap(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unwrap(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(unwrap);
  return v;
}
async function listAll(col) {
  const out = [];
  let pageToken = '';
  for (let i = 0; i < 60; i += 1) {
    const res = await fetch(`${BASE}/${col}?key=${KEY}&pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`);
    if (!res.ok) throw new Error(col + ' ' + res.status);
    const json = await res.json();
    for (const d of json.documents || []) {
      const id = d.name.split('/').pop();
      const obj = { id, _ct: d.createTime };
      for (const [k, v] of Object.entries(d.fields || {})) obj[k] = unwrap(v);
      out.push(obj);
    }
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}
let tokenCache = null;
async function token() {
  if (tokenCache) return tokenCache;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  });
  const json = await res.json();
  tokenCache = json.idToken;
  return tokenCache;
}
async function del(col, id) {
  if (!APPLY) return true;
  const t = await token();
  const res = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}?key=${KEY}`, { method: 'DELETE', headers: { authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`del ${col}/${id} ${res.status}`);
  return true;
}

const starts = (v, p) => String(v || '').startsWith(p);
const report = {};

console.log(APPLY ? '=== 실제 삭제 ===' : '=== 미리보기(dry-run) ===');

const academies = await listAll('Academy');
const testAcademies = academies.filter((a) => starts(a.academy_name, '검수 가맹 신청'));
const testAcademyIds = new Set(testAcademies.map((a) => a.id));
report.Academy = testAcademies.map((a) => `${a.academy_code} ${a.academy_name}`);

const inquiries = (await listAll('FranchiseInquiry')).filter((r) => starts(r.academy_name, '검수 가맹 신청'));
report.FranchiseInquiry = inquiries.map((r) => r.academy_name);

const classes = (await listAll('AcademyClass')).filter((r) => starts(r.class_name, '[검수'));
report.AcademyClass = classes.map((r) => r.class_name);

const teachers = (await listAll('TeacherProfile')).filter((r) => starts(r.teacher_name, '[검수'));
report.TeacherProfile = teachers.map((r) => r.teacher_name);

const students = (await listAll('StudentProfile')).filter((r) => starts(r.student_name, '[검수'));
const testStudentIds = new Set(students.map((r) => r.student_id || r.id));
report.StudentProfile = students.map((r) => r.student_name);

const users = (await listAll('User')).filter((u) => starts(u.full_name, '[검수') || starts(u.email, 'audit') );
report.User = users.map((u) => `${u.email} (${u.full_name})`);
const testUserIds = new Set(users.map((u) => u.id));

const members = (await listAll('AcademyMember')).filter((m) => testAcademyIds.has(m.academy_id) || testUserIds.has(m.user_id));
report.AcademyMember = members.length;
const siteConfigs = (await listAll('AcademySiteConfig')).filter((c) => testAcademyIds.has(c.academy_id));
report.AcademySiteConfig = siteConfigs.length;
const subs = (await listAll('AcademySubscription')).filter((c) => testAcademyIds.has(c.academy_id));
report.AcademySubscription = subs.length;

const assignments = (await listAll('LearningAssignment')).filter(
  (a) => starts(a.title, '[검수') || (starts(a.title, '[보강]') && testStudentIds.has(a.student_id))
);
const testAssignmentIds = new Set(assignments.map((a) => a.id));
report.LearningAssignment = assignments.map((a) => a.title);
const items = (await listAll('LearningAssignmentItem')).filter((i) => testAssignmentIds.has(i.assignment_id));
report.LearningAssignmentItem = items.length;

const attendance = (await listAll('AttendanceRecord')).filter((a) => testStudentIds.has(a.student_id));
report.AttendanceRecord = attendance.length;
const absenceReasons = (await listAll('AbsenceReason')).filter((a) => testStudentIds.has(a.student_id));
report.AbsenceReason = absenceReasons.length;

// 게임 세션: 이번 검수 시간 이후 + 데모 학생
const sessions = (await listAll('GameSession')).filter((s) => s._ct >= SINCE && (s.student_id === 'stu_demo_jueun' || testStudentIds.has(s.student_id)));
const sessionIds = new Set(sessions.map((s) => s.id));
report.GameSession = sessions.length;
const sessionQ = (await listAll('GameSessionQuestion')).filter((q) => sessionIds.has(q.session_id));
report.GameSessionQuestion = sessionQ.length;
const resultsQ = (await listAll('QuestionResult')).filter((q) => sessionIds.has(q.session_id));
report.QuestionResult = resultsQ.length;
const gameResults = (await listAll('GameResult')).filter((g) => sessionIds.has(g.session_id));
report.GameResult = gameResults.length;

const rooms = (await listAll('HoneycombRoom')).filter((r) => r._ct >= SINCE);
report.HoneycombRoom = rooms.length;

console.log(JSON.stringify(report, null, 2));

if (!APPLY) {
  console.log('\n미리보기입니다. 실제 삭제는 --apply 를 붙여 실행하세요.');
  process.exit(0);
}

// 삭제 순서: 자식 → 부모
const delAll = async (label, col, rows) => {
  let n = 0;
  for (const r of rows) { await del(col, r.id); n += 1; }
  console.log(`deleted ${label}: ${n}`);
};
await delAll('GameSessionQuestion', 'GameSessionQuestion', sessionQ);
await delAll('QuestionResult', 'QuestionResult', resultsQ);
await delAll('GameResult', 'GameResult', gameResults);
await delAll('GameSession', 'GameSession', sessions);
await delAll('HoneycombRoom', 'HoneycombRoom', rooms);
await delAll('LearningAssignmentItem', 'LearningAssignmentItem', items);
await delAll('LearningAssignment', 'LearningAssignment', assignments);
await delAll('AttendanceRecord', 'AttendanceRecord', attendance);
await delAll('AbsenceReason', 'AbsenceReason', absenceReasons);
await delAll('AcademyMember', 'AcademyMember', members);
await delAll('AcademySiteConfig', 'AcademySiteConfig', siteConfigs);
await delAll('AcademySubscription', 'AcademySubscription', subs);
await delAll('FranchiseInquiry', 'FranchiseInquiry', inquiries);
await delAll('StudentProfile', 'StudentProfile', students);
await delAll('TeacherProfile', 'TeacherProfile', teachers);
await delAll('AcademyClass', 'AcademyClass', classes);
await delAll('Academy', 'Academy', testAcademies);
await delAll('User', 'User', users);
console.log('정리 완료');
