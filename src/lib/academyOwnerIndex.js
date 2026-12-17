/**
 * academyOwnerIndex.js — 원장·관리자 신원 인덱스 (Firestore 보안 규칙용)
 *
 * 왜 필요한가 (2026-12-17 보안 강화)
 *  · KoreanApplication(2027 신청서)에는 지원자의 전화번호·이메일·WhatsApp 이 들어 있다.
 *    이제 firestore.rules 가 "그 학원의 원장·관리자 / 본사" 로그인만 읽게 막는다.
 *  · Firestore 규칙은 컬렉션을 검색할 수 없고 **정해진 경로의 문서 1건만** 읽을 수 있어서,
 *    "이 사람이 이 학원의 원장인가"를 한 번에 확인할 수 있는 문서가 필요하다.
 *  · 그래서 원장·관리자 화면이 열릴 때 아래 문서를 한 번 만들어 둔다(없을 때만 쓰기 1건).
 *
 *      AcademyOwnerIndex/{auth_uid}_{academy_id} = { uid, email, academy_id, academy_code, role }
 *
 * 규칙(firestore.rules)은 이 문서가 있으면 그 학원의 신청서를 읽게 해 준다.
 *  · 본사(admin)는 규칙에서 이메일 화이트리스트로 따로 인정한다(인덱스 없이도 읽음).
 *  · 익명 세션(학생·학부모)은 이 문서를 만들 수 없으므로 신청서를 읽지 못한다.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '../api/firebase.js';
import { isFirestore } from '../api/firestoreDb.js';

export const OWNER_INDEX_COLLECTION = 'AcademyOwnerIndex';

export function ownerIndexId(uid, academyId) {
  return `${String(uid || '')}_${String(academyId || '')}`;
}

function canUseRemote() {
  return FIREBASE_ENABLED && isFirestore() && !!getFbDb();
}

const ADMIN_ROLES = new Set(['ACADEMY_OWNER', 'ACADEMY_ADMIN']);
const done = new Set(); // 이 화면 세션에서 이미 확인한 조합

/**
 * 원장·관리자 화면이 열릴 때 한 번 호출한다. 이미 있으면 읽기 1건으로 끝난다.
 * @param {{uid:string,email?:string,academyId:string,academyCode?:string,role?:string}} ctx
 */
export async function ensureAcademyOwnerIndex({ uid, email = '', academyId, academyCode = '', role = '' } = {}) {
  const id = String(uid || '');
  const acad = String(academyId || '');
  if (!id || !acad) return false;
  if (!ADMIN_ROLES.has(String(role || ''))) return false;
  const key = ownerIndexId(id, acad);
  if (done.has(key) || !canUseRemote()) return false;
  try {
    const ref = doc(getFbDb(), OWNER_INDEX_COLLECTION, key);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: id,
        email: String(email || '').trim().toLowerCase(),
        academy_id: acad,
        academy_code: String(academyCode || ''),
        role: String(role || ''),
        updated_at: new Date().toISOString(),
      });
    }
    done.add(key);
    return true;
  } catch (e) {
    return false;
  }
}
