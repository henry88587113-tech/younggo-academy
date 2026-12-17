/**
 * koreanApplyCounter.js — 2027 코리언클릭 모집 '공개 인원 카운트'
 *
 * 왜 따로 두나 (2026-12-17 보안 강화)
 *  · KoreanApplication 문서에는 지원자의 전화번호·이메일·WhatsApp 이 들어 있어
 *    이제 원장(해당 학원 관리자)·본사 로그인만 읽을 수 있게 막았다(firestore.rules).
 *  · 그런데 모집공고 화면은 "초급 3/20명 신청" 같은 인원을 누구나 봐야 한다.
 *    → 인원만 담은 문서(KoreanApplyCounter)를 따로 두고, 그 문서만 공개로 읽는다.
 *
 * 쓰는 곳
 *  · korean_apply 'submit'  : 신청이 저장되면 +1 (신청자 브라우저 = 익명 세션)
 *  · korean_applications    : 원장이 접수판을 열 때 실제 목록으로 다시 계산해 덮어쓴다(정확도 보정)
 *  · korean_apply 'counts'  : 모집공고가 읽는 유일한 곳
 */
import { doc, getDoc, setDoc, increment } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '../api/firebase.js';
import { isFirestore } from '../api/firestoreDb.js';

export const APPLY_COUNTER_COLLECTION = 'KoreanApplyCounter';

export function applyCounterId(academyId, cohort) {
  return `${String(academyId || '')}_${String(cohort || '2027')}`;
}

function canUseRemote() {
  return FIREBASE_ENABLED && isFirestore() && !!getFbDb();
}

export function emptyCounts() {
  return { beginner: 0, intermediate: 0 };
}

export function normalizeCounts(raw) {
  const counts = emptyCounts();
  if (raw && typeof raw === 'object') {
    counts.beginner = Math.max(0, Number(raw.beginner) || 0);
    counts.intermediate = Math.max(0, Number(raw.intermediate) || 0);
  }
  return counts;
}

/** 공개 인원 읽기 — 실패하면 0으로 (화면은 계속 동작) */
export async function readApplyCounter(academyId, cohort) {
  if (!academyId || !canUseRemote()) return null;
  try {
    const snap = await getDoc(doc(getFbDb(), APPLY_COUNTER_COLLECTION, applyCounterId(academyId, cohort)));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    const counts = normalizeCounts(data.counts);
    return { counts, total: Number(data.total) || counts.beginner + counts.intermediate };
  } catch (e) {
    return null;
  }
}

/** 신청 1건 반영(+1) — 실패해도 신청 자체는 성공으로 둔다 */
export async function bumpApplyCounter(academyId, cohort, classId) {
  if (!academyId || !canUseRemote()) return false;
  const field = classId === 'intermediate' ? 'counts.intermediate' : 'counts.beginner';
  try {
    await setDoc(
      doc(getFbDb(), APPLY_COUNTER_COLLECTION, applyCounterId(academyId, cohort)),
      {
        academy_id: String(academyId),
        cohort: String(cohort),
        [field]: increment(1),
        total: increment(1),
        updated_at: new Date().toISOString(),
      },
      { merge: true },
    );
    return true;
  } catch (e) {
    return false;
  }
}

/** 원장 접수판을 열 때 실제 목록으로 덮어쓰기 — 공개 인원이 늘 정확하게 */
export async function setApplyCounter(academyId, cohort, counts) {
  if (!academyId || !canUseRemote()) return false;
  const safe = normalizeCounts(counts);
  try {
    await setDoc(
      doc(getFbDb(), APPLY_COUNTER_COLLECTION, applyCounterId(academyId, cohort)),
      {
        academy_id: String(academyId),
        cohort: String(cohort),
        counts: safe,
        total: safe.beginner + safe.intermediate,
        updated_at: new Date().toISOString(),
      },
      { merge: true },
    );
    return true;
  } catch (e) {
    return false;
  }
}
