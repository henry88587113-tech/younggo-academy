/**
 * honeycombRooms.js — 온라인 학원 친구 1:1 벌집 대결 방(방 코드) 관리.
 *
 * · Firestore 'HoneycombRoom' 컬렉션 하나만 사용한다. (추가 과금 0원 — 방 하나당 문서 1개)
 * · 실시간 소켓 없이 1.5초 폴링으로 상대 상태를 확인한다. (읽기 몇 번)
 * · 방 코드는 4자리(영문 대문자+숫자)이고, 게임이 끝나면 화면에서 사라진다.
 */
import { base44 } from '@/api/base44Client';

export const ROOM_ENTITY = 'HoneycombRoom';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode() {
  let out = '';
  for (let i = 0; i < 4; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

export async function refreshRooms() {
  try { await base44.__demo.refreshCollections([ROOM_ENTITY]); } catch (e) { /* noop */ }
}

export async function createRoom(payload) {
  await refreshRooms();
  const code = makeRoomCode();
  return base44.entities[ROOM_ENTITY].create({
    code,
    status: 'waiting',
    lesson: payload.lesson || 'A-J',
    play_mode: payload.playMode || 'alphabet',
    lowercase: !!payload.lowercase,
    word: payload.word || '',
    host_name: payload.hostName || '플레이어 1',
    guest_name: '',
    host_ms: null,
    host_wrong: 0,
    host_done: false,
    guest_ms: null,
    guest_wrong: 0,
    guest_done: false,
    started_at: '',
    finished_at: '',
  });
}

export async function findRoomByCode(code) {
  await refreshRooms();
  const rows = await base44.entities[ROOM_ENTITY].filter({ code: String(code || '').toUpperCase() });
  return rows && rows.length ? rows[0] : null;
}

export async function getRoom(id) {
  await refreshRooms();
  const rows = await base44.entities[ROOM_ENTITY].filter({ id });
  return rows && rows.length ? rows[0] : null;
}

export async function updateRoom(id, patch) {
  await base44.entities[ROOM_ENTITY].update(id, patch);
  return true;
}

/** 게임이 끝난 오래된 방 정리(같은 코드 재사용 방지) */
export async function removeRoom(id) {
  try { await base44.entities[ROOM_ENTITY].delete(id); } catch (e) { /* noop */ }
}

/**
 * 탭을 그냥 닫는 등 '나가기' 없이 남은 방 정리 — 같은 코드가 계속 막히지 않게 한다.
 * 만든 지 2시간이 지난 방은 아무도 쓰지 않는 빈 방으로 본다.
 */
export async function purgeStaleRooms() {
  try {
    const rows = await base44.entities[ROOM_ENTITY].list();
    const limitMs = Date.now() - 2 * 60 * 60 * 1000;
    let removed = 0;
    for (const row of rows || []) {
      const stamp = Date.parse(row?.created_date || row?.created_at || '');
      if (Number.isFinite(stamp) && stamp < limitMs) {
        await removeRoom(row.id);
        removed += 1;
      }
    }
    return removed;
  } catch (e) {
    return 0;
  }
}
