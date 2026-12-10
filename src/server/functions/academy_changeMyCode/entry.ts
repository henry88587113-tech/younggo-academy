import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';
import {
  normalizeAcademyCode,
  validateAcademyCode,
  findAcademyByCode,
  fail,
} from '../../shared/franchiseSite.ts';

/**
 * academy_changeMyCode
 * 원장님이 학원 사이트 주소(슬러그)를 바꾼다. → #/a/{code} 가 즉시 새 주소로 열린다.
 *
 * - academy_id 는 로그인한 원장의 소속(AcademyMember)에서만 결정한다
 * - 영문 소문자·숫자·하이픈 3~24자, 예약어 금지, 중복 코드 금지
 * - 이미 같은 주소면 그대로 성공 처리(불필요한 감사 로그를 남기지 않는다)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademyContext(base44);
    if (ctx.error_code) return jsonResponse(fail(ctx.error_code, ctx.error_message));
    const { user, academy, role } = ctx;
    const svc = base44.asServiceRole;

    const body = await getJsonBody(req);
    const raw = String(body.academy_code || '').trim();
    if (!raw) return jsonResponse(fail('SITE-040', '새 사이트 주소를 입력해 주세요.'));

    const next_code = normalizeAcademyCode(raw);
    const codeError = validateAcademyCode(next_code);
    if (codeError) return jsonResponse(fail('SITE-041', codeError));

    const current_code = String(academy.academy_code || '');
    if (current_code.toLowerCase() === next_code) {
      return jsonResponse({
        success: true,
        data: { academy, previous_code: current_code, changed: false },
      });
    }

    const taken = await findAcademyByCode(svc, next_code, academy.id);
    if (taken) {
      return jsonResponse(
        fail('SITE-042', `'${next_code}' 주소는 이미 ${taken.academy_name} 학원이 사용 중입니다.`)
      );
    }

    const updated = await svc.entities.Academy.update(academy.id, { academy_code: next_code });

    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.SITE_SLUG_CHANGED,
      targetType: AUDIT_TARGET_TYPES.ACADEMY,
      targetId: academy.id,
      targetLabel: academy.academy_name,
      academyId: academy.id,
      before: { academy_code: current_code },
      after: { academy_code: next_code },
      metadata: { source: 'academy-website-settings' },
    });

    return jsonResponse({
      success: true,
      data: { academy: updated, previous_code: current_code, changed: true },
    });
  } catch (error: any) {
    return jsonResponse(fail('SITE-043', error?.message || '사이트 주소 변경에 실패했습니다.'), {
      status: 500,
    });
  }
}
