import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';

/**
 * hq_updateAcademy
 * HQ 관리자가 학원의 HQ 관리 대상 필드를 수정한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Portal branding 필드(logo_url, primary_color, secondary_color)는
 *   academy_updateMyBranding(학원 관리자) 전용이므로 여기서 다루지 않는다.
 *
 * 허용 필드 whitelist:
 *   - academy_name (string)
 *   - status (ACTIVE | SUSPENDED | TEST | TERMINATED)
 *   - contract_status (TRIAL | ACTIVE | OVERDUE | TERMINATED)
 *
 * 금지 필드:
 *   - academy_code (불변)
 *   - logo_url, primary_color, secondary_color (Academy Portal 영역)
 */
const ALLOWED_STATUS = ['ACTIVE', 'SUSPENDED', 'TEST', 'TERMINATED'];
const ALLOWED_CONTRACT = ['TRIAL', 'ACTIVE', 'OVERDUE', 'TERMINATED'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;

    const body = await getJsonBody(req);
    const academy_id = (body.academy_id || '').trim();
    if (!academy_id) {
      return jsonResponse(fail('ACADEMY-001', 'academy_id는 필수입니다.'));
    }

    // 대상 학원 존재 확인
    let academy;
    try {
      academy = await svc.entities.Academy.get(academy_id);
    } catch (e) {
      return jsonResponse(fail('ACADEMY-002', '학원을 찾을 수 없습니다. (ACADEMY-NOT-FOUND)'));
    }
    if (!academy) {
      return jsonResponse(fail('ACADEMY-002', '학원을 찾을 수 없습니다. (ACADEMY-NOT-FOUND)'));
    }

    // 필드별 검증 + update 객체 구성
    const update = {};

    if (body.academy_name !== undefined) {
      const name = String(body.academy_name).trim();
      if (!name) {
        return jsonResponse(fail('ACADEMY-003', '학원명은 비워둘 수 없습니다.'));
      }
      update.academy_name = name;
    }

    if (body.status !== undefined) {
      const status = String(body.status).trim();
      if (!ALLOWED_STATUS.includes(status)) {
        return jsonResponse(fail('ACADEMY-004', `유효하지 않은 운영 상태입니다. (${status})`));
      }
      update.status = status;
    }

    if (body.contract_status !== undefined) {
      const contract = String(body.contract_status).trim();
      if (!ALLOWED_CONTRACT.includes(contract)) {
        return jsonResponse(fail('ACADEMY-005', `유효하지 않은 계약 상태입니다. (${contract})`));
      }
      update.contract_status = contract;
    }

    // academy_code, logo_url, primary_color, secondary_color는 무시 (whitelist 밖)

    if (Object.keys(update).length === 0) {
      return jsonResponse(fail('ACADEMY-006', '수정할 필드가 없습니다.'));
    }

    const updated = await svc.entities.Academy.update(academy_id, update);

    // --- Audit log: 실제 변경된 필드만 기록 ---
    const before: Record<string, any> = {};
    const after: Record<string, any> = {};
    if (update.academy_name !== undefined && academy.academy_name !== update.academy_name) {
      before.academy_name = academy.academy_name;
      after.academy_name = update.academy_name;
    }
    if (update.status !== undefined && academy.status !== update.status) {
      before.status = academy.status;
      after.status = update.status;
    }
    if (update.contract_status !== undefined && academy.contract_status !== update.contract_status) {
      before.contract_status = academy.contract_status;
      after.contract_status = update.contract_status;
    }
    if (Object.keys(after).length > 0) {
      await writeAuditLog(svc, {
        actor: { id: user.id, email: user.email, role },
        action: AUDIT_ACTIONS.ACADEMY_UPDATED,
        targetType: AUDIT_TARGET_TYPES.ACADEMY,
        targetId: academy_id,
        targetLabel: updated.academy_name || academy.academy_name,
        academyId: academy_id,
        before,
        after,
      });
    }

    return jsonResponse({ success: true, data: { academy: updated } });
  } catch (error) {
    return jsonResponse(fail('ACADEMY-UPDATE-FAILED', error.message), { status: 500 });
  }
}