/**
 * hqEmails.js — 본사(HQ) 관리자 이메일 판정 · 실제 로그인 연결 계획
 *
 * 한 곳에서만 목록을 관리한다. (auth_getHQContext 판정과 firestoreDb 의 role 승격이 같은 목록 사용)
 * 의존성이 없는 순수 함수라 브라우저·서버 함수·테스트 어디서나 그대로 쓸 수 있다.
 */

/** 본사 슈퍼관리자로 인정하는 이메일 (성헌님 실제 계정 2개 + 기존 시드 본사 계정) */
export const HQ_ADMIN_EMAILS = [
  'hq@playon.kr',
  'henry88587113@gmail.com',
  'henry7113@gmail.com',
];

/** 본사 관리자 이메일인지 (대소문자·공백 무시) */
export function isHqAdminEmail(email) {
  const lower = String(email || '').trim().toLowerCase();
  return !!lower && HQ_ADMIN_EMAILS.includes(lower);
}

/**
 * 실제 로그인(Firebase Auth) 사용자를 User 문서에 연결할 때 쓸 변경 계획.
 *
 *  - 문서가 없으면 → 새 문서(본사 이메일이면 role 'admin')
 *  - 문서가 있으면 → auth_uid 연결 + (본사 이메일이면) role 'admin' 자동 승격
 *  - 이미 원장/학생으로 쓰던 문서의 다른 값(role 'user'·full_name 등)은 건드리지 않는다.
 *
 * @returns {{is_new:boolean, patch:object}}
 */
export function planRealUserLink(existingDoc, fbUser) {
  const uid = fbUser?.uid || '';
  const email = String(fbUser?.email || '').trim().toLowerCase();
  const hq = isHqAdminEmail(existingDoc?.email || email);

  if (!existingDoc) {
    return {
      is_new: true,
      patch: {
        email,
        full_name: fbUser?.displayName || fbUser?.email || email || '플레이온 사용자',
        role: hq ? 'admin' : 'user',
        auth_uid: uid,
        photo_url: fbUser?.photoURL || '',
      },
    };
  }

  const patch = {};
  if (existingDoc.auth_uid !== uid) patch.auth_uid = uid;
  if (!existingDoc.full_name && fbUser?.displayName) patch.full_name = fbUser.displayName;
  if (!existingDoc.photo_url && fbUser?.photoURL) patch.photo_url = fbUser.photoURL;
  if (hq && existingDoc.role !== 'admin') patch.role = 'admin';
  return { is_new: false, patch };
}
