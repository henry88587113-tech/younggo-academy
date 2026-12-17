import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * korean_listVideos — 원장·본사용 Before/After 30초 말하기 영상 목록
 *
 * 영상 원본은 드라이브에 있고, 여기서는 목록 정보(이름·반·Before/After·동의·올린 때)만 돌려준다.
 * 개인정보를 최소로: 국적·연락처는 내보내지 않는다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const code = String(body?.academy_code || 'koreanclick').trim();

    const academies = await svc.entities.Academy.filter({ academy_code: code });
    const academy = (academies || [])[0];
    if (!academy) return jsonResponse({ success: true, data: { videos: [] } });

    const rows = await svc.entities.KoreanVideo.filter({ academy_id: academy.id });
    const videos = (rows || [])
      .map((row) => ({
        name: row.learner_name || '',
        level: row.level || '',
        mode: row.mode === 'after' ? 'after' : 'before',
        consent: !!row.consent,
        consent_at: row.consent_at || null,
        duration_sec: Number(row.duration_sec) || 0,
        storage: row.storage || 'local',
        drive_status: row.drive_status || '',
        created_at: row.created_at || row.created_date || null,
      }))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 200);

    return jsonResponse({ success: true, data: { videos } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-046', error.message), { status: 500 });
  }
}
