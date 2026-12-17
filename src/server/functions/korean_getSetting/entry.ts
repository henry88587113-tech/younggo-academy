import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * korean_getSetting — 코리언클릭 운영 설정 읽기 (예: 30초 영상 드라이브 웹훅)
 *   value 만 돌려준다. 비밀 키·토큰은 여기에 저장하지 않는다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const code = String(body?.academy_code || 'koreanclick').trim();
    const key = String(body?.key || 'video_webhook').trim().slice(0, 40);

    const academies = await svc.entities.Academy.filter({ academy_code: code });
    const academy = (academies || [])[0];
    if (!academy) return jsonResponse({ success: true, data: { value: '' } });

    const rows = await svc.entities.KoreanSetting.filter({ academy_id: academy.id, key });
    return jsonResponse({ success: true, data: { value: (rows || [])[0]?.value || '' } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-040', error.message), { status: 500 });
  }
}
