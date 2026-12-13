/**
 * salesLeads.js — 통합 영업센터(별도 포털 /younggo-academy/sales/)로 들어갈 '영업 기회' 기록.
 *
 * 배경
 *  - 영업사원은 자기 코드가 붙은 링크(…?ref=kim01)를 고객에게 보낸다.
 *  - 고객이 링크로 들어와 가맹점 상담을 넣으면, 이 파일이 그 신청을
 *    playon-academy Firestore 의 sales_leads 컬렉션에도 함께 남긴다.
 *    → 본사·영업사원은 /sales/ 화면에서 한 줄로 확인한다.
 *  - 영고 개인레슨 신청(speak-young-go/#/study)도 같은 컬렉션에 같은 형식으로 쌓인다.
 *
 * 필드
 *  { type:'personal_lesson'|'franchise', refCode, repName, name, phone,
 *    preferredCallTime, program, memo, status:'new', adminNote, createdAt, updatedAt }
 */
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { getFbDb } from '@/api/firebase';

export const SALES_REF_KEY = 'yg_sales_ref';
export const HQ_REF = 'HQ';

/** URL(?ref=) 또는 해시(#/...?ref=)에서 사원 코드를 읽는다. */
export function readRefFromUrl() {
  try {
    const search = new URLSearchParams(window.location.search).get('ref');
    if (search) return search;
    const hash = window.location.hash || '';
    const qi = hash.indexOf('?');
    if (qi >= 0) {
      const v = new URLSearchParams(hash.slice(qi + 1)).get('ref');
      if (v) return v;
    }
  } catch (e) {
    /* URL 파싱 실패 → 저장값 사용 */
  }
  return '';
}

/** 링크로 들어온 사원 코드를 이 브라우저에 남긴다(사이트를 둘러봐도 유지). */
export function captureSalesRef() {
  const raw = readRefFromUrl();
  if (!raw) return getStoredSalesRef();
  const code = String(raw).trim().toLowerCase().slice(0, 32);
  if (!/^[a-z0-9_-]{1,32}$/.test(code)) return getStoredSalesRef();
  try {
    localStorage.setItem(SALES_REF_KEY, code);
  } catch (e) {
    /* 저장소를 못 쓰면 이번 화면에서만 사용 */
  }
  return code;
}

export function getStoredSalesRef() {
  try {
    return localStorage.getItem(SALES_REF_KEY) || '';
  } catch (e) {
    return '';
  }
}

/** 코드 → 사원 이름 (sales_reps 는 공개 읽기라 로그인 없이도 찾을 수 있다) */
export async function findRepName(code) {
  const db = getFbDb();
  if (!db || !code) return '';
  try {
    const snap = await getDocs(query(collection(db, 'sales_reps'), where('code', '==', String(code).toLowerCase())));
    const doc0 = snap.docs[0];
    return doc0 ? String(doc0.data().name || '') : '';
  } catch (e) {
    return '';
  }
}

/**
 * 영업 기회 1건 기록. 실패해도 원래 접수(가맹 신청)는 그대로 진행되도록 예외를 던지지 않는다.
 * @returns {Promise<{ok:boolean, id?:string, error?:string}>}
 */
export async function recordSalesLead(payload) {
  const db = getFbDb();
  if (!db) return { ok: false, error: 'firestore_disabled' };
  const now = new Date().toISOString();
  const refCode = String(payload.refCode || '').toLowerCase() || HQ_REF;
  let repName = payload.repName || '';
  if (!repName && refCode !== HQ_REF) repName = await findRepName(refCode);
  const data = {
    type: payload.type === 'franchise' ? 'franchise' : 'personal_lesson',
    refCode: refCode === HQ_REF ? '' : refCode,
    repName: refCode === HQ_REF ? '' : repName,
    name: String(payload.name || '').slice(0, 80),
    phone: String(payload.phone || '').slice(0, 40),
    preferredCallTime: String(payload.preferredCallTime || '').slice(0, 80),
    program: String(payload.program || '').slice(0, 80),
    memo: String(payload.memo || '').slice(0, 1200),
    status: 'new',
    adminNote: '',
    source: payload.source || 'younggo-academy-franchise',
    createdAt: now,
    updatedAt: now,
  };
  try {
    const res = await addDoc(collection(db, 'sales_leads'), data);
    return { ok: true, id: res.id };
  } catch (e) {
    console.warn('[sales] 영업센터 기록 실패(가맹 접수는 정상 처리됨)', e?.code || e?.message || e);
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}
