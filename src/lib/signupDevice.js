/**
 * signupDevice.js — 문자(SMS) 비용 0원 '1기기 1계정' 가입 제한
 *
 * 성헌님 확정(2026-12-17): *"문자 비용 0원으로, 이메일/구글 1계정 + 같은 폰(기기)에서 추가 가입 차단.
 * 단, 관리자·학원 공용 기기는 예외."*
 *
 * 어떻게 0원으로 하나
 *  · 문자 인증을 쓰지 않는다. 기기마다 처음 한 번 만든 무작위 ID(localStorage)를
 *    Firestore `signup_devices/{deviceId}` 문서로 남기고, **회원가입 화면에서** 그 문서를 먼저 읽는다.
 *  · 읽기는 규칙상 공개, 쓰기는 로그인 세션(가입 직후 생김)이라 추가 비용·추가 인프라가 없다.
 *
 * 예외
 *  · 관리자(대표님 계정, +태그 QA 별칭) — 제한 없음
 *  · 학원 공용 태블릿 — 학원 코드로 '공용 기기'로 등록하면 그 기기에서는 여러 학생이 가입할 수 있다
 *    (원장·선생님이 학원 코드를 알려 주고, 누가 등록했는지 기록이 남는다)
 */
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '@/api/firebase';

import { ADMIN_EMAILS, isAdminEmail, decideSignup } from './signupRules.js';

export { ADMIN_EMAILS, isAdminEmail, decideSignup };

export const SIGNUP_DEVICE_COLLECTION = 'signup_devices';
export const DEVICE_KEY = 'playon_device_id_v1';

let memoryDeviceId = '';

function newDeviceId() {
  try {
    const buf = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    return `p${Array.prototype.map.call(buf, (b) => ('0' + b.toString(16)).slice(-2)).join('')}`;
  } catch (e) {
    return `p${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
  }
}

/** 기기 고유 ID — 저장소가 막힌 브라우저에서는 탭이 열려 있는 동안만 쓰는 임시 ID */
export function getDeviceId() {
  if (memoryDeviceId) return memoryDeviceId;
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = newDeviceId();
      localStorage.setItem(DEVICE_KEY, id);
    }
    memoryDeviceId = id;
    return id;
  } catch (e) {
    try {
      let id = sessionStorage.getItem(DEVICE_KEY);
      if (!id) {
        id = newDeviceId();
        sessionStorage.setItem(DEVICE_KEY, id);
      }
      memoryDeviceId = id;
      return id;
    } catch (e2) {
      memoryDeviceId = newDeviceId();
      return memoryDeviceId;
    }
  }
}

/** 이 기기에 이미 연결된 계정 문서(없으면 null) */
export async function readDeviceBinding(deviceId = getDeviceId()) {
  if (!FIREBASE_ENABLED || !deviceId) return null;
  try {
    const snap = await getDoc(doc(getFbDb(), SIGNUP_DEVICE_COLLECTION, deviceId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (e) {
    // 읽지 못하면 막지 않는다(가입을 인프라 오류로 막는 것이 더 나쁘다) — 화면에 안내만.
    return null;
  }
}

/** 가입·로그인 뒤 이 기기에 계정을 묶는다 */
export async function bindDevice({ deviceId = getDeviceId(), uid = '', email = '', shared = false, academy_code = '' } = {}) {
  if (!FIREBASE_ENABLED || !deviceId) return { ok: false };
  try {
    await setDoc(doc(getFbDb(), SIGNUP_DEVICE_COLLECTION, deviceId), {
      device_id: deviceId,
      uid: String(uid || ''),
      email: String(email || '').toLowerCase(),
      shared: !!shared,
      academy_code: String(academy_code || ''),
      bound_at: new Date().toISOString(),
    }, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.message || 'write-failed' };
  }
}

/**
 * 가입 가능 여부.
 * @returns {Promise<{ok:boolean, code:string, message:string, binding:object|null}>}
 */
export async function checkSignupAllowed({ email = '', deviceId = getDeviceId() } = {}) {
  const binding = await readDeviceBinding(deviceId);
  const verdict = decideSignup({ binding, email });
  return { ...verdict, binding };
}

/** 학원 코드 확인 — 실제로 있는 학원인가(공개 읽기) */
export async function findAcademyByCode(academyCode) {
  const code = String(academyCode || '').trim();
  if (!FIREBASE_ENABLED || !code) return null;
  try {
    const snap = await getDocs(query(collection(getFbDb(), 'Academy'), where('academy_code', '==', code)));
    if (snap.empty) return null;
    const row = snap.docs[0];
    return { id: row.id, ...row.data() };
  } catch (e) {
    return null;
  }
}

/**
 * 학원 공용 기기로 등록 — 학원 코드가 실제 학원이어야 통과.
 * 등록한 기기에서는 학생 여러 명이 각자 가입할 수 있다(학원이 관리하는 태블릿).
 */
export async function registerSharedDevice({ academyCode, deviceId = getDeviceId() } = {}) {
  const academy = await findAcademyByCode(academyCode);
  if (!academy) {
    return { ok: false, message: '그 학원 코드를 찾지 못했어요. 원장님께 학원 코드를 다시 확인해 주세요.' };
  }
  const res = await bindDevice({
    deviceId,
    shared: true,
    academy_code: String(academy.academy_code || academyCode).trim(),
    email: `shared@${String(academy.academy_code || academyCode).toLowerCase()}`,
  });
  if (!res.ok) return { ok: false, message: '공용 기기 등록을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  return { ok: true, academy, message: `‘${academy.academy_name || academy.academy_code}’ 공용 기기로 등록했어요.` };
}
