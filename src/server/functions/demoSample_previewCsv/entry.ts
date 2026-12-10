import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQContext } from '../../shared/hqAuth.ts';
import { processCsv } from '../../shared/demoSampleCsvAdapter.ts';

/**
 * demoSample_previewCsv
 * 말문클릭 공통 어휘형 CSV를 PLAYON GAME-001 / GAME-006 Preview로 변환한다.
 * DB에 쓰기를 하지 않는다. 오직 Preview 결과만 반환한다.
 *
 * 입력: { csv_text: string }
 * 인증: HQ 관리자만 실행 가능 (resolveHQContext)
 *
 * Error codes:
 *   AUTH-001 / AUTH-ACCESS-DENIED — HQ 인증 실패
 *   DEMO-SAMPLE-INVALID-CSV — CSV 형식 오류 / csv_text 누락
 *   DEMO-SAMPLE-MISSING-HEADER — 필수 헤더 누락
 *   DEMO-SAMPLE-UNSUPPORTED-GAME — 지원하지 않는 language_type / game_type
 *   DEMO-SAMPLE-NOT-ENOUGH-VOCAB — 유효 어휘 10개 미만
 *   DEMO-SAMPLE-TOO-LARGE — CSV 크기/행수 초과
 */
export default async function (req) {
  try {
    // 1. HQ 인증
    const base44 = createClientFromRequest(req);
    const hqCtx = await resolveHQContext(base44);
    if (hqCtx.error) return jsonResponse(hqCtx.error);

    // 2. Body 파싱
    let body;
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const csvText = body.csv_text;
    if (!csvText || typeof csvText !== 'string') {
      return jsonResponse({
        success: false,
        error_code: 'DEMO-SAMPLE-INVALID-CSV',
        error_message: 'csv_text는 필수입니다.',
      });
    }

    // 3. CSV 파싱 + Preview 변환 (DB 쓰기 없음)
    const result = processCsv(csvText);
    if (result.error) return jsonResponse(result.error);

    // 4. Preview 반환
    return jsonResponse({ success: true, data: result.data });
  } catch (error) {
    // 내부 stack trace 노출 금지
    return jsonResponse(
      {
        success: false,
        error_code: 'DEMO-SAMPLE-INVALID-CSV',
        error_message: '처리 중 오류가 발생했습니다.',
      },
      { status: 500 }
    );
  }
}