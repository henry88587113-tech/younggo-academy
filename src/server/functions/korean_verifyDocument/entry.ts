import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * korean_verifyDocument — 학생증·수료증 QR 진위 확인 (로그인 없이 열린다)
 *
 * 발급번호로 KoreanDocument 한 건을 찾아 돌려준다. 화면은 서명(발급번호·이름·발급일)을
 * 다시 계산해 변조 여부를 확인한 뒤 '정상 발급'을 보여 준다.
 * 미리보기(-P) 문서는 발급 기록에 없다 — 그래서 스캔하면 '확인 불가'가 정상이다.
 */
const DOC_NUMBER = /^KCC(-C)?-\d{4}-[A-Z0-9]{5,10}(-P)?$/;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const number = String(body?.number || '').trim();
    if (!DOC_NUMBER.test(number)) return jsonResponse(fail('KOREAN-030', '발급번호 형식이 올바르지 않습니다.'));

    const rows = await svc.entities.KoreanDocument.filter({ number });
    const document = (rows || [])[0] || null;
    return jsonResponse({ success: true, data: { document } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-031', error.message), { status: 500 });
  }
}
