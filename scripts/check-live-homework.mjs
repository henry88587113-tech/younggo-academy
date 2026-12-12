import { analyzeHomework } from '../src/server/shared/homeworkAnalytics.ts';

const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE = 'https://firestore.googleapis.com/v1/projects/playon-academy/databases/(default)/documents';

function fromValue(v) {
  if (!v || typeof v !== 'object') return v;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromDoc(v.mapValue);
  return null;
}
function fromDoc(doc) {
  const out = {};
  for (const [k, v] of Object.entries(doc.fields || {})) out[k] = fromValue(v);
  const id = doc.name.split('/').pop();
  return { id, ...out };
}
async function fetchAll(name) {
  let pageToken = '';
  const rows = [];
  for (let i = 0; i < 20; i += 1) {
    const url = `${BASE}/${name}?pageSize=300&key=${KEY}${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url);
    const json = await res.json();
    if (!json.documents) break;
    for (const d of json.documents) rows.push(fromDoc(d));
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }
  return rows;
}

const [students, classes, assignments, items, sessions, results] = await Promise.all([
  fetchAll('StudentProfile'),
  fetchAll('AcademyClass'),
  fetchAll('LearningAssignment'),
  fetchAll('LearningAssignmentItem'),
  fetchAll('GameSession'),
  fetchAll('GameResult'),
]);

const ace = students.filter((s) => s.academy_id === 'acm_ace' && s.status === 'ACTIVE');
const ac = classes.filter((c) => c.academy_id === 'acm_ace');
const classMap = Object.fromEntries(ac.map((c) => [c.id, c.class_name]));
const asg = assignments.filter((a) => a.academy_id === 'acm_ace' && a.status === 'PUBLISHED');
const ids = new Set(asg.map((a) => a.id));
const its = items.filter((i) => ids.has(i.assignment_id));
const res = results.filter((r) => r.academy_id === 'acm_ace');
const ses = sessions.filter((s) => s.academy_id === 'acm_ace');

console.log('students', ace.length, 'assignments', asg.length, 'items', its.length, 'results', res.length, 'sessions', ses.length);

const { students: rows, summary } = analyzeHomework({
  students: ace, assignments: asg, items: its, results: res, sessions: ses, classMap, now: Date.now(), windowDays: 14,
});
console.log('summary', JSON.stringify(summary));
const byClass = {};
for (const r of rows) {
  byClass[r.class_name] = byClass[r.class_name] || { n: 0, completed: 0, incomplete: 0, total: 0 };
  byClass[r.class_name].n += 1;
  byClass[r.class_name].completed += r.completed_assignments;
  byClass[r.class_name].incomplete += r.incomplete_assignments;
  byClass[r.class_name].total += r.total_assignments;
}
console.log('byClass', JSON.stringify(byClass, null, 1));
console.log('sample', rows.slice(0, 2).map((r) => ({ name: r.student_name, cls: r.class_name, total: r.total_assignments, done: r.completed_assignments, miss: r.incomplete_assignments })));
console.log('assignments', asg.map((a) => [a.title, a.class_id, a.published_at, a.due_at]));
