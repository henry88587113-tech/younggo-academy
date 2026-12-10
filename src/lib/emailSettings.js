import { base44 } from '@/api/base44Client';

/**
 * emailSettings.js — 플레이온 자동 메일(EmailJS) 설정 보관소.
 *
 * 저장 위치 두 곳 (요구사항)
 *   1) Firestore `hq_settings/emailjs` 문서  ← 본사 PC·다른 기기에서도 같은 설정
 *   2) 이 브라우저 localStorage            ← Firestore에 못 쓸 때(로컬/오프라인·권한 문제) 폴백
 *
 * 세 값(Service ID · Template ID · Public Key)은 모두 이메일 발송용 '공개' 값이다.
 * (EmailJS 설계상 Public Key 는 브라우저에서 쓰도록 만든 키다. Private Key 는 쓰지 않는다.)
 */

export const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';
export const EMAILJS_DASHBOARD = 'https://dashboard.emailjs.com/admin';
export const EMAILJS_SIGNUP = 'https://www.emailjs.com/';
export const SETTINGS_COLLECTION = 'hq_settings';
export const SETTINGS_DOC_ID = 'emailjs';
export const SETTINGS_STORAGE_KEY = 'playon_emailjs_settings_v1';

/** 무료 플랜 사실 (emailjs.com/pricing 확인값) */
export const EMAILJS_FREE_PLAN = {
  requests: 200,
  price_usd: 0,
  templates: 2,
  card_required: false,
  note: '무료 플랜: 월 200통 · 템플릿 2개 · 카드 등록 없음. 한도를 넘으면 발송이 자동으로 멈출 뿐 추가 요금은 없습니다.',
};

/** 빌드 기본값 — 성헌님 EmailJS 무료 계정으로 발급한 실키.
 *  공개 저장소에 두어도 되는 값이다(EmailJS Public Key 는 브라우저용 공개 키).
 *  화면에서 다른 값으로 바꿔 저장하면 그 값이 우선한다. */
export const DEFAULT_EMAILJS_SETTINGS = {
  service_id: 'service_playon',
  template_id: 'template_ppds46d',
  public_key: 'QHU46Fkq987mj1Tp9',
};

/** 빌드 시 넣어 둔 기본값 (환경변수 > 기본 상수). 화면에서 저장한 값이 항상 우선한다. */
const ENV_DEFAULTS = {
  service_id: String(import.meta.env?.VITE_EMAILJS_SERVICE_ID || '').trim() || DEFAULT_EMAILJS_SETTINGS.service_id,
  template_id: String(import.meta.env?.VITE_EMAILJS_TEMPLATE_ID || '').trim() || DEFAULT_EMAILJS_SETTINGS.template_id,
  public_key: String(import.meta.env?.VITE_EMAILJS_PUBLIC_KEY || '').trim() || DEFAULT_EMAILJS_SETTINGS.public_key,
};

const FIELDS = ['service_id', 'template_id', 'public_key'];

export function sanitizeEmailSettings(raw) {
  const out = {};
  for (const key of FIELDS) {
    const value = typeof raw?.[key] === 'string' ? raw[key].trim() : '';
    out[key] = value;
  }
  return out;
}

/** 세 값이 모두 있어야 실제 발송할 수 있다. */
export function isEmailjsConfigured(settings) {
  return FIELDS.every((key) => !!(settings?.[key] || '').trim());
}

/** 비어 있는 항목의 화면용 이름 */
export function missingEmailjsFields(settings) {
  const labels = {
    service_id: 'Service ID',
    template_id: 'Template ID',
    public_key: 'Public Key',
  };
  return FIELDS.filter((key) => !(settings?.[key] || '').trim()).map((key) => labels[key]);
}

export function readLocalEmailSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeEmailSettings(JSON.parse(raw));
  } catch (e) {
    return {};
  }
}

function writeLocalEmailSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeEmailSettings(settings)));
    return true;
  } catch (e) {
    return false;
  }
}

function mergePrecedence(...layers) {
  const out = {};
  for (const layer of layers) {
    const clean = sanitizeEmailSettings(layer || {});
    for (const key of FIELDS) {
      if (clean[key]) out[key] = clean[key];
    }
  }
  return out;
}

/**
 * 설정 읽기 — 우선순위: 화면에서 저장한 값(Firestore) > 이 브라우저 저장값 > 빌드 기본값
 * Firestore 를 못 읽어도 화면이 멈추지 않는다(브라우저 저장값·기본값으로 계속 동작).
 */
export async function loadEmailSettings() {
  const local = readLocalEmailSettings();
  let remote = {};
  let remote_error = '';
  try {
    const doc = await base44.entities[SETTINGS_COLLECTION].get(SETTINGS_DOC_ID);
    remote = sanitizeEmailSettings(doc || {});
  } catch (e) {
    // 문서가 아직 없으면(404) 정상 — 처음 설정하는 상태다.
    remote_error = e?.message || 'hq_settings/emailjs 를 읽지 못했습니다.';
  }
  const settings = mergePrecedence(ENV_DEFAULTS, local, remote);
  const source = FIELDS.some((key) => remote[key]) ? 'firestore' : FIELDS.some((key) => local[key]) ? 'local' : 'env';
  return {
    ...settings,
    __source: source,
    __remote_error: FIELDS.some((key) => remote[key]) ? '' : remote_error,
  };
}

/**
 * 설정 저장 — 브라우저에 먼저 저장하고, Firestore 에도 best-effort 로 저장한다.
 * Firestore 저장이 실패해도 이 브라우저에서는 계속 쓸 수 있으므로 발송 업무는 끊기지 않는다.
 */
export async function saveEmailSettings(values) {
  const settings = sanitizeEmailSettings(values);
  const local_saved = writeLocalEmailSettings(settings);
  let remote_saved = false;
  let remote_error = '';

  if (isEmailjsConfigured(settings) || FIELDS.some((key) => settings[key])) {
    const payload = {
      id: SETTINGS_DOC_ID,
      ...settings,
      updated_at: new Date().toISOString(),
    };
    try {
      let existing = null;
      try {
        existing = await base44.entities[SETTINGS_COLLECTION].get(SETTINGS_DOC_ID);
      } catch (e) {
        existing = null;
      }
      if (existing) {
        await base44.entities[SETTINGS_COLLECTION].update(SETTINGS_DOC_ID, {
          ...settings,
          updated_at: payload.updated_at,
        });
      } else {
        await base44.entities[SETTINGS_COLLECTION].create(payload);
      }
      remote_saved = true;
    } catch (e) {
      remote_error = e?.message || 'Firestore 에 저장하지 못했습니다.';
    }
  }

  return { settings, local_saved, remote_saved, remote_error };
}

/** 화면 상단 요약 문구 */
export function emailSettingsSummary(settings) {
  if (isEmailjsConfigured(settings)) {
    return { state: 'ready', label: '자동 메일 발송 준비 완료' };
  }
  const missing = missingEmailjsFields(settings);
  if (missing.length === 3) return { state: 'empty', label: 'EmailJS 설정 필요 (3개 값 입력)' };
  return { state: 'partial', label: `EmailJS 설정 일부만 입력됨 (${missing.join(', ')} 필요)` };
}
