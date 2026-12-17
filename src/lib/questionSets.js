/**
 * questionSets.js — 학원(교사·원장)이 올린 문제 세트 저장소
 *
 * 성헌님 지시(2026-12-16): "교사가 올린 문제가 학원 학습게임·방탈출에 바로 출제되게."
 *
 * 저장 위치
 *  · 실서버: Firestore 프로젝트 `playon-academy` 의 `AcademyQuestionSet` 컬렉션 (학원별 문서)
 *  · 캐시  : localStorage — 학원 화면을 다시 열 때 서버를 기다리지 않고 바로 보여 준다.
 *            (서버가 잠시 끊겨도 방금 올린 문제로 게임을 돌릴 수 있게)
 *
 * 문서 한 건 = 한 세트
 *   { id, academy_id, academy_code, academy_name, title, level_tag, note,
 *     items: [{ id, kind, prompt, answer, options[], en, ko, explanation }],
 *     item_count, source, status, created_by, created_date, updated_date }
 */
import { base44 } from '@/api/base44Client';
import { withIds, dedupeItems } from '@/lib/questionSetParse';
import { compactPictureImages, hydratePictureImages } from '@/lib/pictureQuestions';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';

export const QUESTION_SET_ENTITY = 'AcademyQuestionSet';
export const SET_CACHE_PREFIX = 'playon_question_sets_v1:';
export const SET_LEVELS = LEVEL_TAGS;

function cacheKey(academyId) {
  return `${SET_CACHE_PREFIX}${academyId || 'unknown'}`;
}

export function readCachedSets(academyId) {
  try {
    const raw = localStorage.getItem(cacheKey(academyId));
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    // 캐시에는 그림을 한 번만 담아 두었으므로, 읽을 때 문항에 다시 붙인다
    return list.map((row) => ({ ...row, items: hydratePictureImages(row.items, row.images) }));
  } catch (e) {
    return [];
  }
}

export function writeCachedSets(academyId, sets) {
  try {
    localStorage.setItem(cacheKey(academyId), JSON.stringify(Array.isArray(sets) ? sets : []));
  } catch (e) { /* 저장소가 꽉 차도 화면은 계속 쓸 수 있게 */ }
}

function sortSets(sets) {
  return [...(sets || [])].sort((a, b) => String(b.updated_date || '').localeCompare(String(a.updated_date || '')));
}

/** 캐시 한 건만 갱신 */
/** 브라우저 저장소(5MB)를 아끼려고 그림은 세트당 한 번만 담는다 */
function compactForCache(set) {
  if (!set) return set;
  const compact = compactPictureImages(set.items || []);
  const stored = { ...set, items: compact.items };
  if (compact.images.length) stored.images = compact.images;
  return stored;
}

export function cacheOneSet(academyId, set) {
  if (!academyId || !set?.id) return;
  const list = readCachedSets(academyId).filter((row) => row.id !== set.id);
  list.unshift(compactForCache(set));
  writeCachedSets(academyId, list.slice(0, 30));
}

export function cacheDropSet(academyId, id) {
  writeCachedSets(academyId, readCachedSets(academyId).filter((row) => row.id !== id));
}

/** 학원의 문제 세트 목록 (실서버 → 캐시 순서) */
export async function listQuestionSets(academyId) {
  const cached = readCachedSets(academyId);
  if (!academyId) return cached;
  try {
    const rows = await base44.entities[QUESTION_SET_ENTITY].filter({ academy_id: academyId }, '-updated_date', 100);
    // 그림은 세트에 한 번만 저장돼 있다 → 화면이 쓰는 모양(imageUrl)으로 되돌린다
    const sets = sortSets((rows || []).map((row) => ({ ...row, items: hydratePictureImages(row.items, row.images) })));
    // 캐시에는 그림을 한 번만 담는다(읽을 때 readCachedSets 가 다시 붙인다)
    writeCachedSets(academyId, sets.slice(0, 30).map(compactForCache));
    return sets;
  } catch (e) {
    return cached;
  }
}

/** 세트 하나 — 실서버에서 먼저 찾고, 없으면 캐시에서 찾는다 */
export async function getQuestionSet(id, academyId) {
  if (!id) return null;
  try {
    const row = await base44.entities[QUESTION_SET_ENTITY].get(id);
    if (row) {
      const hydrated = { ...row, items: hydratePictureImages(row.items, row.images) };
      cacheOneSet(row.academy_id || academyId, hydrated);
      return hydrated;
    }
  } catch (e) { /* 없거나 잠시 끊김 → 캐시로 */ }
  const cached = readCachedSets(academyId).find((row) => String(row.id) === String(id));
  if (cached) return cached;
  if (!academyId) {
    // 학원을 모르는 공개 화면 — 다른 학원 캐시까지 뒤져 본다 (같은 기기에서 만든 세트)
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i) || '';
        if (!key.startsWith(SET_CACHE_PREFIX)) continue;
        const found = readCachedSets(key.slice(SET_CACHE_PREFIX.length)).find((row) => String(row.id) === String(id));
        if (found) return found;
      }
    } catch (e) { /* noop */ }
  }
  return null;
}

async function currentWriter() {
  try {
    const me = await base44.auth.me();
    return me?.email || me?.id || '';
  } catch (e) {
    return '';
  }
}

/**
 * 세트 저장 (새로 만들기 / 고치기).
 * @param {{id?:string, academy_id:string, academy_code?:string, academy_name?:string,
 *          title:string, level_tag:string, note?:string, items:object[], source?:string}} input
 */
export async function saveQuestionSet(input) {
  const withItemIds = withIds(dedupeItems(input.items || []));
  // 그림책·교재 그림은 세트당 한 번만 저장한다 (Firestore 문서 1MB 한도)
  const { items, images } = compactPictureImages(withItemIds);
  const now = new Date().toISOString();
  const payload = {
    academy_id: input.academy_id,
    academy_code: input.academy_code || '',
    academy_name: input.academy_name || '',
    title: String(input.title || '').trim() || '우리 학원 문제',
    level_tag: SET_LEVELS.includes(input.level_tag) ? input.level_tag : SET_LEVELS[0],
    note: String(input.note || '').trim(),
    items,
    item_count: items.length,
    source: input.source || 'MANUAL',
    // 언어 트랙 — 영어 학원 세트(en)와 한국어 학원 세트(ko)를 저장 단계에서부터 섮지 않게 남긴다
    track: input.track === 'ko' ? 'ko' : 'en',
    status: 'ACTIVE',
    updated_date: now,
  };
  if (images.length) payload.images = images;
  const created_by = await currentWriter();
  if (created_by) payload.created_by = created_by;
  const hydrated = (row) => ({ ...row, items: hydratePictureImages(row.items, row.images) });

  if (input.id) {
    const saved = await base44.entities[QUESTION_SET_ENTITY].update(input.id, payload);
    const row = hydrated({ ...payload, ...(saved || {}), id: input.id });
    cacheOneSet(input.academy_id, row);
    return row;
  }
  const created = await base44.entities[QUESTION_SET_ENTITY].create({ ...payload, created_date: now });
  const row = hydrated(created);
  cacheOneSet(input.academy_id, row);
  return row;
}

export async function deleteQuestionSet(id, academyId) {
  await base44.entities[QUESTION_SET_ENTITY].delete(id);
  cacheDropSet(academyId, id);
}

export function setItemCount(set) {
  if (!set) return 0;
  return Array.isArray(set.items) ? set.items.length : (Number(set.item_count) || 0);
}

/** 세트를 방탈출·게임 링크로 — 선생님이 학생에게 그대로 줄 수 있게 */
export function setLinks(setId) {
  if (!setId) return { escape: '', game: '' };
  const origin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
  const base = `${origin}${window.location.pathname || '/'}`.replace(/index\.html$/, '');
  return {
    escape: `${base}#/escape?set=${setId}`,
    game: (gameCode) => `${base}#/academy/games/play/${gameCode}?set=${setId}`,
    studentGame: (gameCode) => `${base}#/student/games/${gameCode}?set=${setId}`,
  };
}
