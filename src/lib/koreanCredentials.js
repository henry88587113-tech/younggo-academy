/**
 * koreanCredentials.js — 디지털 학생증 · 1년 과정 수료증 자동 발급
 *
 * 성헌님 확정 사항(2026-12-17)
 *  · 학생증: 이름 · 국적 · 점수 · 발급번호 · 발급처(코리언클릭 국제교육원) · 공식 직인 · 바코드
 *    + QR을 스캔하면 진위 확인 화면이 뜬다.
 *  · 1년 과정 수료증: 졸업식용 — 직인 · 발급번호 · 수료일 포함, 인쇄·이미지 저장.
 *  · 과제(예습)·게임 점수가 기준을 채우면 **자동 발급**, 기준을 못 채워도 화면 확인용
 *    **미리보기 발급**을 할 수 있다(미리보기는 '미리보기' 표시 + 서버에 올리지 않음).
 *
 * 진위 확인 방식
 *  · QR 안에 `#/verify/korean/{발급번호}?s={서명}` 주소를 넣는다.
 *  · 서명 = 발급번호·종류·이름·발급일·미리보기 여부를 섞은 FNV-1a 32bit(고정 salt).
 *    위조(번호·이름 바꿔치기)를 알아채는 무결성 검사다. (암호학적 서명은 아니다 — 문서 위조
 *    방지의 1차 안전망이고, 2차는 서버 발급 기록 대조다.)
 *  · 확인 화면은 서버(korean_verifyDocument) 발급 기록을 먼저 보고, 없으면 이 브라우저 기록을 본다.
 */

export const KOREAN_ISSUER = '코리언클릭 국제교육원';
export const KOREAN_ISSUER_EN = 'KoreanClick International Education Center';
export const KOREAN_ISSUER_NO = 'KCC-2026-001';

const DOCS_KEY = 'playon_korean_docs_v1';
const SEQ_KEY = 'playon_korean_docseq_v1';
const SALT = 'koreanclick-intl-edu-2026';

const PREP_UNITS_FOR_CARD = 2;
const GAME_BEST_FOR_CARD = 70;
const TOTAL_MINUTES_FOR_CERT = 240;
const CERT_DAYS = 365;

/* ------------------------------------------------------------------ */
/* 서명                                                                */
/* ------------------------------------------------------------------ */

export function fnv1a(text) {
  let hash = 0x811c9dc5;
  const value = String(text);
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function signatureOf(row) {
  const seed = [row.number, row.kind, row.name, row.issuedAt, row.preview ? 'P' : 'R', SALT].join('|');
  return fnv1a(seed).toString(36);
}

export function verifySignature(row) {
  if (!row || !row.number) return false;
  return signatureOf(row) === row.sig;
}

/* ------------------------------------------------------------------ */
/* 발급 기준                                                           */
/* ------------------------------------------------------------------ */

function totalStudyMinutes(study) {
  return (study?.events || []).reduce((sum, e) => sum + (Number(e.minutes) || 0), 0);
}

function bestGameScore(study) {
  return Object.values(study?.games || {}).reduce((max, row) => Math.max(max, Number(row?.best) || 0), 0);
}

/** 학생증 기준 — 화면에 그대로 보여 줄 체크리스트 */
export function cardCriteria(profile) {
  const enrollment = profile?.enrollment;
  const done = profile?.completion?.done || 0;
  const best = bestGameScore(profile?.study);
  return [
    {
      id: 'identity', label: '이름 · 국적 입력', label_en: 'Name & nationality',
      met: !!enrollment?.name && !!enrollment?.nationality,
      detail: enrollment?.name ? `${enrollment.name}${enrollment.nationality ? ` · ${enrollment.nationality}` : ''}` : '레벨테스트에서 입력',
    },
    {
      id: 'level', label: '레벨테스트 완료', label_en: 'Level test done',
      met: !!enrollment && Number(enrollment.levelScore) > 0,
      detail: enrollment ? `${enrollment.levelScore}점` : '아직 응시 전',
    },
    {
      id: 'prep', label: `예습 완료 ${PREP_UNITS_FOR_CARD}단원`, label_en: `${PREP_UNITS_FOR_CARD} units prepared`,
      met: done >= PREP_UNITS_FOR_CARD,
      detail: `${done} / ${PREP_UNITS_FOR_CARD}단원`,
    },
    {
      id: 'game', label: `게임 최고 ${GAME_BEST_FOR_CARD}점`, label_en: `Game best ${GAME_BEST_FOR_CARD}`,
      met: best >= GAME_BEST_FOR_CARD,
      detail: best ? `${best}점` : '아직 게임 전',
    },
  ];
}

/** 수료증 기준 */
export function certificateCriteria(profile) {
  const enrollment = profile?.enrollment;
  const completion = profile?.completion || { done: 0, total: 4 };
  const minutes = totalStudyMinutes(profile?.study);
  const best = bestGameScore(profile?.study);
  const joined = enrollment?.joinedAt ? new Date(enrollment.joinedAt) : null;
  const days = joined ? Math.max(0, Math.floor((Date.now() - joined.getTime()) / 86400000)) : 0;
  return [
    {
      id: 'identity', label: '이름 · 국적 입력', label_en: 'Name & nationality',
      met: !!enrollment?.name && !!enrollment?.nationality, detail: enrollment?.name || '미입력',
    },
    {
      id: 'units', label: '배정 반 단원 모두 예습', label_en: 'All units prepared',
      met: completion.done >= completion.total && completion.total > 0,
      detail: `${completion.done} / ${completion.total}단원`,
    },
    {
      id: 'minutes', label: `누적 학습 ${TOTAL_MINUTES_FOR_CERT}분`, label_en: `${TOTAL_MINUTES_FOR_CERT} min total`,
      met: minutes >= TOTAL_MINUTES_FOR_CERT, detail: `${minutes}분`,
    },
    {
      id: 'game', label: `게임 최고 ${GAME_BEST_FOR_CARD}점`, label_en: `Game best ${GAME_BEST_FOR_CARD}`,
      met: best >= GAME_BEST_FOR_CARD, detail: best ? `${best}점` : '아직 게임 전',
    },
    {
      id: 'period', label: `1년 과정 (${CERT_DAYS}일)`, label_en: `1-year course (${CERT_DAYS} days)`,
      met: days >= CERT_DAYS, detail: `등록 후 ${days}일`,
      optional: true, // 수료 기준에는 넣지 않고 과정 기간으로만 표시
    },
  ];
}

export function isCardEligible(profile) {
  return cardCriteria(profile).every((c) => c.met);
}

export function isCertificateEligible(profile) {
  return certificateCriteria(profile).filter((c) => !c.optional).every((c) => c.met);
}

/* ------------------------------------------------------------------ */
/* 발급번호 · 저장                                                     */
/* ------------------------------------------------------------------ */

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* noop */
  }
}

/**
 * 발급번호 — 기기마다 번호가 겹치면 서버 기록이 덮어써지므로,
 * 순번 대신 '발급 시각(base36) + 무작위 2자'로 만든다. (예: KCC-2026-M3K9Q1A7)
 * 사람이 읽고 종이에 적을 수 있는 길이로 유지한다.
 */
function buildNumber(kind, preview, year) {
  const stamp = Date.now().toString(36).slice(-5).toUpperCase();
  const rand = Math.floor(Math.random() * 1296).toString(36).padStart(2, '0').toUpperCase();
  const seq = Math.max(0, Number(readJson(SEQ_KEY)[year]) || 0) + 1;
  const all = readJson(SEQ_KEY);
  all[year] = seq;
  writeJson(SEQ_KEY, all);
  const prefix = kind === 'certificate' ? 'KCC-C' : 'KCC';
  return `${prefix}-${year}-${stamp}${rand}${preview ? '-P' : ''}`;
}

export function loadDocuments() {
  return readJson(DOCS_KEY);
}

export function getDocument(number) {
  if (!number) return null;
  const all = loadDocuments();
  return all[String(number)] || null;
}

function saveDocument(row) {
  const all = loadDocuments();
  all[row.number] = row;
  writeJson(DOCS_KEY, all);
  return row;
}

/**
 * 학생증/수료증 발급
 * @param {'card'|'certificate'} kind
 * @param {object} profile loadKoreanProfile() 결과
 * @param {{preview?:boolean, score?:number|null, quiet?:boolean}} [opts]
 */
export function issueDocument(kind, profile, opts = {}) {
  const enrollment = profile?.enrollment;
  if (!enrollment?.name) return { ok: false, error: '이름을 먼저 입력해 주세요.' };
  const preview = !!opts.preview;
  const year = new Date().getFullYear();
  const number = buildNumber(kind, preview, year);
  const totalMinutes = totalStudyMinutes(profile?.study);
  const bestGame = bestGameScore(profile?.study);
  const row = {
    kind,
    number,
    name: enrollment.name,
    nationality: enrollment.nationality || '',
    level: enrollment.level,
    levelScore: Number(enrollment.levelScore) || 0,
    score: Number(opts.score ?? Math.max(bestGame, Number(enrollment.levelScore) || 0)),
    gameBest: bestGame,
    studyMinutes: totalMinutes,
    unitsDone: profile?.completion?.done || 0,
    issuer: KOREAN_ISSUER,
    issuer_en: KOREAN_ISSUER_EN,
    issuedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    preview,
    academy_code: 'koreanclick',
  };
  row.sig = signatureOf(row);
  if (opts.quiet) return { ok: true, row };
  saveDocument(row);
  return { ok: true, row };
}

/** 이미 발급된 문서가 있으면 그것을, 없으면 새로 발급 */
export function ensureDocument(kind, profile, opts = {}) {
  const all = loadDocuments();
  const existing = Object.values(all).find((row) => row.kind === kind
    && row.name === profile?.enrollment?.name
    && row.nationality === (profile?.enrollment?.nationality || '')
    && !row.preview
    && row.level === profile?.enrollment?.level);
  if (existing) return { ok: true, row: existing, reused: true };
  return issueDocument(kind, profile, opts);
}

/* ------------------------------------------------------------------ */
/* QR · 진위 확인 주소                                                 */
/* ------------------------------------------------------------------ */

export function verifyUrl(row, origin) {
  const base = typeof origin === 'string' ? origin : (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '');
  const clean = base.endsWith('/') ? base : `${base}/`;
  return `${clean}#/verify/korean/${encodeURIComponent(row.number)}?s=${row.sig}`;
}

export function qrTextFor(row) {
  return verifyUrl(row);
}

/** 해시 경로에서 발급번호·서명 읽기 — #/verify/korean/KCC-2026-0001?s=abc */
export function parseVerifyPath(pathname) {
  const raw = String(pathname || '');
  const hashIndex = raw.indexOf('#/verify/korean/');
  const part = hashIndex >= 0 ? raw.slice(hashIndex + '#/verify/korean/'.length) : raw.replace(/^\//, '');
  const [numberPart, queryPart] = part.split('?');
  const params = new URLSearchParams(queryPart || '');
  return {
    number: decodeURIComponent(numberPart || '').split('/')[0],
    sig: params.get('s') || '',
  };
}

/** 서버 발급 기록 조회 (없으면 null) */
export async function fetchRemoteDocument(number) {
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_verifyDocument', { number });
    const data = res?.data ?? res;
    if (data?.success && data?.data?.document) return data.data.document;
    return null;
  } catch {
    return null;
  }
}

/** 발급 기록을 학원(서버)에 올린다 — 미리보기는 올리지 않는다 */
export async function syncDocument(row) {
  if (!row || row.preview) return { ok: false, skipped: true };
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_saveStudy', {
      action: 'issue',
      academy_code: row.academy_code || 'koreanclick',
      learner_id: row.learnerId || '',
      learner_name: row.name,
      document: row,
    });
    const data = res?.data ?? res;
    return { ok: !!data?.success, data };
  } catch (error) {
    return { ok: false, error: error?.message || '동기화 실패' };
  }
}

export const CREDENTIAL_RULES = {
  prepUnitsForCard: PREP_UNITS_FOR_CARD,
  gameBestForCard: GAME_BEST_FOR_CARD,
  totalMinutesForCert: TOTAL_MINUTES_FOR_CERT,
  certDays: CERT_DAYS,
};
