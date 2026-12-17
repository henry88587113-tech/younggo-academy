import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * korean_saveSetting — 코리언클릭 운영 설정 저장 (관리자·원장)
 *
 * 지금은 '30초 말하기 영상 드라이브 웹훅' 한 가지.
 *  · 이 URL 을 바꾸면 학생 영상이 다른 곳으로 가기 때문에, 아무나 바꾸지 못하게
 *    **본사 관리자 번호(PIN)** 를 함께 받아 해시로 확인한다.
 *  · PIN 은 저장하지 않고 비교에만 쓴다.
 */
const HQ_PIN_SHA256 = 'c5a8342a0d74f2761e15d3498931aa4b54430b5efbdb3fce4ad257015fbadbc6';
const ALLOWED_KEYS = new Set(['video_webhook']);

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const code = String(body?.academy_code || 'koreanclick').trim();
    const key = String(body?.key || 'video_webhook').trim();
    const value = String(body?.value || '').trim().slice(0, 500);
    const pin = String(body?.pin || '').replace(/\D/g, '');

    if (!ALLOWED_KEYS.has(key)) return jsonResponse(fail('KOREAN-041', '저장할 수 없는 설정입니다.'));
    if (value && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(value)) {
      return jsonResponse(fail('KOREAN-042', 'Apps Script 웹 앱 URL 형식이 아닙니다. (".../macros/s/.../exec")'));
    }
    if (await sha256Hex(pin) !== HQ_PIN_SHA256) {
      return jsonResponse(fail('KOREAN-043', '관리자 번호가 올바르지 않습니다.'));
    }

    const academies = await svc.entities.Academy.filter({ academy_code: code });
    const academy = (academies || [])[0];
    if (!academy) return jsonResponse(fail('KOREAN-044', '학원을 찾을 수 없습니다.'));

    const now = new Date().toISOString();
    const rows = await svc.entities.KoreanSetting.filter({ academy_id: academy.id, key });
    const row = (rows || [])[0];
    const values = { academy_id: academy.id, key, value, updated_at: now, updated_date: now };
    const saved = row
      ? await svc.entities.KoreanSetting.update(row.id, values)
      : await svc.entities.KoreanSetting.create({ id: `${academy.id}_${key}`, ...values, created_date: now });

    return jsonResponse({ success: true, data: { setting: { key, value: saved?.value ?? value } } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-045', error.message), { status: 500 });
  }
}
