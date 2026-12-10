/**
 * test-hq-emails.mjs — 본사 관리자 이메일 화이트리스트 · 로그인 연결 계획 단위 테스트
 * 실행: node scripts/test-hq-emails.mjs
 */
import { isHqAdminEmail, planRealUserLink, HQ_ADMIN_EMAILS } from '../src/lib/hqEmails.js';

const cases = [];
const t = (name, ok, detail = '') => cases.push({ name, ok: !!ok, detail });

t('화이트리스트 3개', HQ_ADMIN_EMAILS.length === 3, HQ_ADMIN_EMAILS.join(','));
t('hq@playon.kr', isHqAdminEmail('hq@playon.kr'));
t('henry88587113@gmail.com', isHqAdminEmail('henry88587113@gmail.com'));
t('henry7113@gmail.com', isHqAdminEmail('henry7113@gmail.com'));
t('대소문자·공백 무시', isHqAdminEmail('  Henry88587113@Gmail.com '));
t('원장 이메일은 아님', !isHqAdminEmail('owner@ace-english.kr'));
t('빈 값은 아님', !isHqAdminEmail(''));

const created = planRealUserLink(null, { uid: 'u1', email: 'henry88587113@gmail.com', displayName: '성헌' });
t('본사 이메일 신규 문서는 role admin', created.is_new && created.patch.role === 'admin', JSON.stringify(created.patch));

const promoted = planRealUserLink(
  { id: 'x', email: 'henry88587113@gmail.com', role: 'user', auth_uid: '' },
  { uid: 'u1', email: 'henry88587113@gmail.com' }
);
t(
  '기존 role user 문서는 admin 으로 승격 + auth_uid 연결',
  promoted.patch.role === 'admin' && promoted.patch.auth_uid === 'u1',
  JSON.stringify(promoted.patch)
);

const owner = planRealUserLink(
  { id: 'y', email: 'owner@ace-english.kr', role: 'user', full_name: '김서연 원장', auth_uid: '' },
  { uid: 'u2', email: 'owner@ace-english.kr', displayName: '서연' }
);
t(
  '원장 문서는 역할·이름 유지하고 auth_uid 만 연결',
  !('role' in owner.patch) && owner.patch.auth_uid === 'u2' && !('full_name' in owner.patch),
  JSON.stringify(owner.patch)
);

const steady = planRealUserLink(
  { id: 'z', email: 'hq@playon.kr', role: 'admin', auth_uid: 'u3' },
  { uid: 'u3', email: 'hq@playon.kr' }
);
t('이미 연결된 admin 문서는 변경 없음', Object.keys(steady.patch).length === 0);

const passed = cases.filter((c) => c.ok).length;
for (const c of cases) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
console.log(`\n${passed}/${cases.length} passed`);
process.exit(passed === cases.length ? 0 : 1);
