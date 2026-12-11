/**
 * audit-fb.mjs — Firestore(playon-academy) 읽기 전용 점검 CLI (감사용)
 * 사용: node scripts/audit-fb.mjs counts
 *       node scripts/audit-fb.mjs dump <Collection> [limit]
 */
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

async function listAll(col) {
  const out = [];
  let token = '';
  for (let i = 0; i < 40; i += 1) {
    const url = `${BASE}/${col}?key=${KEY}&pageSize=300${token ? `&pageToken=${token}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${col} ${res.status} ${await res.text()}`);
    const json = await res.json();
    for (const d of json.documents || []) {
      const id = d.name.split('/').pop();
      const obj = { id };
      for (const [k, v] of Object.entries(d.fields || {})) obj[k] = unwrap(v);
      out.push(obj);
    }
    token = json.nextPageToken;
    if (!token) break;
  }
  return out;
}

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

const [, , cmd, arg, arg2] = process.argv;
const COLS = [
  'AbsenceReason','AcademyClass','AcademyGameConfig','AttendanceRecord','BillingPlan','CSVUploadBatch','CSVUploadError','ContactInquiry','GameResult','GameSession','GameSessionQuestion','LearningAssignment','LearningAssignmentItem','QuestionResult','TeacherProfile',
  'User', 'Academy', 'AcademyMember', 'AcademySiteConfig', 'AcademySubscription', 'StudentProfile',
  'Class', 'ClassMember', 'Assignment', 'AssignmentSubmission', 'Attendance', 'LearningSession',
  'LearningAnswer', 'Question', 'GameCatalog', 'TuitionInvoice', 'FranchiseInquiry', 'AuditLog',
  'tutor_usage_logs', 'AcademyJoinRequest', 'Notification', 'Teacher', 'ParentReport', 'hq_payment_test_orders',
];

if (cmd === 'counts') {
  const res = {};
  for (const col of COLS) {
    try {
      const rows = await listAll(col);
      res[col] = rows.length;
    } catch (e) {
      res[col] = 'ERR ' + String(e.message).slice(0, 80);
    }
  }
  console.log(JSON.stringify(res, null, 2));
} else if (cmd === 'dump') {
  const rows = await listAll(arg);
  const limit = Number(arg2 || 1000);
  console.log(JSON.stringify(rows.slice(0, limit), null, 2));
} else if (cmd === 'names') {
  // 컬렉션 이름 목록은 rules 상 불가 → 알려진 목록만 출력
  console.log(COLS.join('\n'));
}
