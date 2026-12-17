/**
 * battleFlags.js — 수업 대결방 학생 국적 국기
 *
 * 성헌님 지시(2026-12-18): 코리언클릭 가맹점 실시간 대결방(#/battle/j)과 16:9 중계화면(#/battle/s)에서
 *   학생 이름 앞에 국기를 보여 준다. (예: 🇰🇷 김민서, 🇻🇳 Trang)
 *
 * 원칙
 *  · 저장값은 국기 이모지 한 글자(player.flag) + 국가 코드(player.flag_code) — 둘 다 남겨 둔다.
 *  · 나라를 고르지 않은 학생(옛 방·옛 데이터)은 flag 가 없다 → 이름만 보여 준다(오류 없음).
 *  · 화면 언어(ko/en/ja/vi/id/zh)에 맞는 국기를 기본값으로 골라 둔다.
 */

export const BATTLE_FLAGS = [
  { code: 'KR', flag: '🇰🇷', name: '대한민국', name_en: 'Korea' },
  { code: 'US', flag: '🇺🇸', name: '미국', name_en: 'United States' },
  { code: 'JP', flag: '🇯🇵', name: '일본', name_en: 'Japan' },
  { code: 'VN', flag: '🇻🇳', name: '베트남', name_en: 'Vietnam' },
  { code: 'ID', flag: '🇮🇩', name: '인도네시아', name_en: 'Indonesia' },
  { code: 'CN', flag: '🇨🇳', name: '중국', name_en: 'China' },
  { code: 'TW', flag: '🇹🇼', name: '대만', name_en: 'Taiwan' },
  { code: 'TH', flag: '🇹🇭', name: '태국', name_en: 'Thailand' },
  { code: 'PH', flag: '🇵🇭', name: '필리핀', name_en: 'Philippines' },
  { code: 'MY', flag: '🇲🇾', name: '말레이시아', name_en: 'Malaysia' },
  { code: 'MN', flag: '🇲🇳', name: '몽골', name_en: 'Mongolia' },
  { code: 'UZ', flag: '🇺🇿', name: '우즈베키스탄', name_en: 'Uzbekistan' },
  { code: 'RU', flag: '🇷🇺', name: '러시아', name_en: 'Russia' },
  { code: 'IN', flag: '🇮🇳', name: '인도', name_en: 'India' },
  { code: 'MM', flag: '🇲🇲', name: '미얀마', name_en: 'Myanmar' },
  { code: 'NP', flag: '🇳🇵', name: '네팔', name_en: 'Nepal' },
  { code: 'KH', flag: '🇰🇭', name: '캄보디아', name_en: 'Cambodia' },
  { code: 'LA', flag: '🇱🇦', name: '라오스', name_en: 'Laos' },
  { code: 'BR', flag: '🇧🇷', name: '브라질', name_en: 'Brazil' },
  { code: 'MX', flag: '🇲🇽', name: '멕시코', name_en: 'Mexico' },
  { code: 'GB', flag: '🇬🇧', name: '영국', name_en: 'United Kingdom' },
  { code: 'FR', flag: '🇫🇷', name: '프랑스', name_en: 'France' },
  { code: 'DE', flag: '🇩🇪', name: '독일', name_en: 'Germany' },
  { code: 'CA', flag: '🇨🇦', name: '캐나다', name_en: 'Canada' },
  { code: 'AU', flag: '🇦🇺', name: '호주', name_en: 'Australia' },
  { code: 'SA', flag: '🇸🇦', name: '사우디아라비아', name_en: 'Saudi Arabia' },
  { code: 'AE', flag: '🇦🇪', name: '아랍에미리트', name_en: 'UAE' },
  { code: 'TR', flag: '🇹🇷', name: '튀르키예', name_en: 'Türkiye' },
  { code: 'EG', flag: '🇪🇬', name: '이집트', name_en: 'Egypt' },
  { code: 'ZA', flag: '🇿🇦', name: '남아프리카공화국', name_en: 'South Africa' },
];

const FLAG_KEY = 'playon_battle_flag_v1';

const LANG_TO_CODE = { ko: 'KR', en: 'US', ja: 'JP', vi: 'VN', id: 'ID', zh: 'CN' };

/** 화면 언어 → 기본 국기 코드 (국제교육원 방문자 기본값은 영어 → 🇺🇸) */
export function flagCodeForLang(lang) {
  return LANG_TO_CODE[String(lang || '').toLowerCase()] || 'US';
}

/** 국가 코드 → 국기 이모지 */
export function flagEmoji(code) {
  const hit = BATTLE_FLAGS.find((f) => f.code === String(code || '').toUpperCase());
  return hit ? hit.flag : '';
}

/** 코드 또는 이모지 어느 쪽으로 저장돼도 국기 이모지 하나로 맞춘다 */
export function normalizeFlag(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const byCode = BATTLE_FLAGS.find((f) => f.code === raw.toUpperCase());
  if (byCode) return byCode.flag;
  const byFlag = BATTLE_FLAGS.find((f) => f.flag === raw);
  return byFlag ? byFlag.flag : '';
}

/** 국가 코드 추출 — 저장은 flag_code 와 flag 를 함께 남긴다 */
export function flagCode(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const byCode = BATTLE_FLAGS.find((f) => f.code === raw.toUpperCase());
  if (byCode) return byCode.code;
  const byFlag = BATTLE_FLAGS.find((f) => f.flag === raw);
  return byFlag ? byFlag.code : '';
}

/** 참가자에게서 국기 — 없으면 빈 문자열(옛 방 데이터도 그대로 동작) */
export function playerFlag(player) {
  if (!player) return '';
  return normalizeFlag(player.flag) || normalizeFlag(player.flag_code);
}

/** 이름 앞에 국기 — 국기가 없으면 이름만 */
export function flagName(player, name) {
  const label = String(name ?? player?.name ?? '');
  const flag = playerFlag(player);
  return flag ? `${flag} ${label}` : label;
}

/** 이 기기에서 마지막으로 고른 국기 (다음 입장 때 기본값) */
export function loadSavedFlag() {
  try {
    const raw = localStorage.getItem(FLAG_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return normalizeFlag(parsed?.flag || parsed?.code || '');
  } catch (e) {
    return '';
  }
}

export function saveSavedFlag(flag) {
  const emoji = normalizeFlag(flag);
  if (!emoji) return;
  try {
    localStorage.setItem(FLAG_KEY, JSON.stringify({ flag: emoji, code: flagCode(emoji) }));
  } catch (e) {
    /* 저장소를 못 써도 이번 입장은 그대로 진행 */
  }
}

/** 입장 화면 기본값 — 저장값 → 화면 언어 국기 → 🇺🇸 */
export function defaultFlag(lang) {
  return loadSavedFlag() || flagEmoji(flagCodeForLang(lang)) || '🇺🇸';
}
