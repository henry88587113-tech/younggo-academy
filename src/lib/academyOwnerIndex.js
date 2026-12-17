/**
 * academyOwnerIndex.js — 원장·관리자 신원 인덱스 (Firestore 보안 규칙용)
 *
 * 왜 필요한가 (2026-12-17 보안 강화)
 *  · KoreanApplication(2027 신청서)에는 지원자의 전화번호·이메일·WhatsApp 이 들어 있다.
 *    이제 firestore.rules 가 "그 학원의 원장·관리자 / 본사" 로그인만 읽게 막는다.
 *  · Firestore 규칙은 컬렉션을 검색할 수 없고 **정해진 경로의 문서 1건만** 읽을 수 있어서,
 *    "이 사람이 이 학원의 원장인가"를 한 번에 확인할 수 있는 문서가 필요하다.
 *
 *      AcademyOwnerIndex/{firebase_auth_uid}_{academy_id} = { uid, email, academy_id, academy_code, role }
 *
 * 누가 만드나
 *  · 본사(HQ) 세션만 만들 수 있다(규칙에서 create/update/delete = isHQ()).
 *    (원장이 스스로 \"나는 원장\" 문서를 만들면 개인정보 보호가 무의미해지므로)
 *  · 새 학원 승인(franchise_approveInquiry)·관리자 연결(academy_linkAdmin)이 자동으로 만들고,
 *    이미 있는 학원은 본사 화면(#/hq/korean)의 [신청서 접근 권한 점검] 버튼으로 한 번 정리한다.
 *  · 본사 계정은 규칙의 이메일 화이트리스트로도 인정되어 인덱스 없이 읽는다.
 */
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbAuth, getFbDb } from '../api/firebase.js';
import { isFirestore } from '../api/firestoreDb.js';

export const OWNER_INDEX_COLLECTION = 'AcademyOwnerIndex';
const ADMIN_ROLES = ['ACADEMY_OWNER', 'ACADEMY_ADMIN'];

export function ownerIndexId(uid, academyId) {
  return `${String(uid || '')}_${String(academyId || '')}`;
}

function canUseRemote() {
  return FIREBASE_ENABLED && isFirestore() && !!getFbDb();
}

/** 지금 이 브라우저의 Firebase Auth uid (익명 세션 포함) — 규칙은 이 uid로 판정한다 */
export function currentAuthUid() {
  try {
    return getFbAuth()?.currentUser?.uid || '';
  } catch (e) {
    return '';
  }
}

async function writeIndex({ uid, email, academyId, academyCode, role }) {
  const authUid = String(uid || '');
  const acad = String(academyId || '');
  if (!authUid || !acad) return false;
  const ref = doc(getFbDb(), OWNER_INDEX_COLLECTION, ownerIndexId(authUid, acad));
  await setDoc(
    ref,
    {
      uid: authUid,
      email: String(email || '').trim().toLowerCase(),
      academy_id: acad,
      academy_code: String(academyCode || ''),
      role: String(role || 'ACADEMY_OWNER'),
      updated_at: new Date().toISOString(),
    },
    { merge: true },
  );
  return true;
}

/**
 * 이 학원 원장·관리자들의 인덱스를 한 번에 정리한다. **본사(HQ) 세션에서 부른다.**
 *  · AcademyMember(공개 읽기)에서 이 학원의 ACTIVE 관리자를 찾고,
 *    User 문서에서 그 사람의 Firebase Auth uid(auth_uid)를 얻어 인덱스 문서를 만든다.
 * @returns {Promise<{checked:number, written:number, skipped:number}>}
 */
export async function seedAcademyOwnerIndexes(academyId, academyCode = '') {
  if (!academyId || !canUseRemote()) return { checked: 0, written: 0, skipped: 0 };
  const db = getFbDb();
  const membersSnap = await getDocs(
    query(collection(db, 'AcademyMember'), where('academy_id', '==', String(academyId)), where('status', '==', 'ACTIVE')),
  );
  const admins = membersSnap.docs
    .map((d) => d.data() || {})
    .filter((m) => ADMIN_ROLES.includes(String(m.role || '')));
  let written = 0;
  let skipped = 0;
  for (const member of admins) {
    const userId = String(member.user_id || '');
    if (!userId) {
      skipped += 1;
      continue;
    }
    let user = null;
    try {
      const snap = await getDoc(doc(db, 'User', userId));
      user = snap.exists() ? snap.data() : null;
    } catch (e) {
      user = null;
    }
    const authUid = String(user?.auth_uid || '');
    if (!authUid) {
      skipped += 1; // 아직 실제 로그인(Firebase 계정 연결) 전인 원장 — 로그인 후 승인 메일 링크를 열면 연결된다
      continue;
    }
    try {
      await writeIndex({
        uid: authUid,
        email: user?.email || '',
        academyId,
        academyCode: academyCode || '',
        role: member.role,
      });
      written += 1;
    } catch (e) {
      skipped += 1;
    }
  }
  return { checked: admins.length, written, skipped };
}

/**
 * 현재 로그인한 원장·관리자의 인덱스가 없으면 1건 만든다.
 *  · 본사 세션에서 부를 때만 성공한다(아닌 경우 규칙이 거부 → 조용히 false).
 *  · **실제 Firebase 로그인 사용자만** 만든다(user.auth_uid 가 있어야 함).
 *    데모 역할(익명 세션)로 원장 화면을 열었다고 인덱스가 생기면, 그 익명 세션이
 *    신청서 개인정보를 읽을 수 있게 되므로 막는다.
 */
export async function ensureAcademyOwnerIndex({ academyId, academyCode = '', role = 'ACADEMY_OWNER', email = '', authUid = '' } = {}) {
  if (!academyId || !canUseRemote()) return false;
  const current = currentAuthUid();
  const uid = String(authUid || '');
  if (!uid || !current || uid !== current) return false; // 실제 로그인 세션만
  try {
    const ref = doc(getFbDb(), OWNER_INDEX_COLLECTION, ownerIndexId(uid, academyId));
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    return await writeIndex({ uid, email, academyId, academyCode, role });
  } catch (e) {
    return false;
  }
}

/** 규칙이 인덱스를 못 찾을 때 화면에서 원인을 안내하기 위한 확인용 */
export async function hasOwnerIndex(uid, academyId) {
  if (!uid || !academyId || !canUseRemote()) return false;
  try {
    const snap = await getDoc(doc(getFbDb(), OWNER_INDEX_COLLECTION, ownerIndexId(uid, academyId)));
    return snap.exists();
  } catch (e) {
    return false;
  }
}
