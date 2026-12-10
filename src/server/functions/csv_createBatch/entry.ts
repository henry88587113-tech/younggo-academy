import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';
import { validateTargetAcademy, MAX_FILE_SIZE } from '../../shared/csvPipeline.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);

    let academy_id, uploaded_by, uploaded_role, source, svc;

    if (body.source === 'HEADQUARTERS') {
      const hqCtx = await resolveHQ(base44);
      if (hqCtx.error) return jsonResponse(hqCtx.error);
      svc = hqCtx.svc;
      uploaded_by = hqCtx.user.id;
      uploaded_role = 'HQ_ADMIN';
      source = 'HEADQUARTERS';
      if (!body.academy_id) return jsonResponse(fail('CSV-010', '대상 학원을 선택하세요.'));
      const av = await validateTargetAcademy(svc, body.academy_id);
      if (av.error) return jsonResponse(av.error);
      academy_id = body.academy_id;
    } else {
      const result = await resolveAcademyContext(base44);
      if (result.error_code) {
        return jsonResponse({ success: false, error_code: result.error_code, error_message: result.error_message });
      }
      academy_id = result.membership.academy_id;
      uploaded_by = result.user.id;
      uploaded_role = result.membership.role;
      source = 'ACADEMY';
      svc = base44.asServiceRole;
    }

    if (!body.file_url || !body.filename) {
      return jsonResponse(fail('CSV-001', 'file_url, filename은 필수입니다.'));
    }
    if (body.file_size && body.file_size > MAX_FILE_SIZE) {
      return jsonResponse(fail('CSV-012', `파일 크기 제한(${MAX_FILE_SIZE / 1024 / 1024}MB) 초과`));
    }

    const batch = await svc.entities.CSVUploadBatch.create({
      academy_id,
      uploaded_by,
      uploaded_role,
      source,
      filename: body.filename,
      file_url: body.file_url,
      file_size: body.file_size || 0,
      status: 'UPLOADED',
    });

    return jsonResponse({ success: true, data: { batch } });
  } catch (error) {
    return jsonResponse(fail('CSV-001', error.message), { status: 500 });
  }
}