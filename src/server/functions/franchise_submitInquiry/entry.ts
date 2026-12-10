import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  normalizeAcademyCode,
  validateAcademyCode,
  buildReceiptNo,
  fail,
} from '../../shared/franchiseSite.ts';

/**
 * franchise_submitInquiry
 * 본사 공개 홈페이지의 '가맹점 신청' 폼 접수 (인증 불필요).
 *
 * - 학원명·원장님 성함·위치(주소)·전화번호·이메일은 필수
 * - 희망 학원 코드는 선택 (없으면 본사 승인 시 이메일 앞부분으로 자동 생성)
 * - 같은 이메일로 확인 대기(NEW) 중인 신청이 있으면 중복 접수를 막는다
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body: any = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const academy_name = String(body.academy_name || '').trim();
    const owner_name = String(body.owner_name || '').trim();
    const address = String(body.address || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const message = String(body.message || '').trim();
    const requested_raw = String(body.requested_code || '').trim();

    const missing: string[] = [];
    if (!academy_name) missing.push('학원명');
    if (!owner_name) missing.push('원장님 성함');
    if (!address) missing.push('위치(주소)');
    if (!phone) missing.push('전화번호');
    if (!email) missing.push('이메일');
    if (missing.length > 0) {
      return jsonResponse(fail('FRANCHISE-001', `필수 항목을 입력해 주세요: ${missing.join(', ')}`));
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(fail('FRANCHISE-002', '이메일 형식이 올바르지 않습니다.'));
    }

    let requested_code = '';
    if (requested_raw) {
      requested_code = normalizeAcademyCode(requested_raw);
      const codeError = validateAcademyCode(requested_code);
      if (codeError) return jsonResponse(fail('FRANCHISE-003', codeError));
    }

    const existing = await svc.entities.FranchiseInquiry.filter({ email });
    const waiting = (existing || []).find((row) => row.status === 'NEW');
    if (waiting) {
      return jsonResponse(
        fail(
          'FRANCHISE-004',
          '이미 접수되어 본사 확인을 기다리는 신청이 있습니다. 확인 후 입력하신 연락처로 안내드립니다.'
        )
      );
    }

    const inquiry = await svc.entities.FranchiseInquiry.create({
      academy_name,
      owner_name,
      address,
      phone,
      email,
      requested_code,
      message,
      status: 'NEW',
      source: 'WEB',
    });

    try {
      await svc.entities.AuditLog.create({
        actor_user_id: '',
        actor_email: email,
        actor_role: 'APPLICANT',
        action: 'FRANCHISE_SUBMITTED',
        target_type: 'FRANCHISE_INQUIRY',
        target_id: inquiry.id,
        target_label: academy_name,
        academy_id: null,
        before_data: null,
        after_data: { academy_name, requested_code: requested_code || null },
        metadata: { source: 'public-web' },
      });
    } catch (e) {
      /* 감사 로그 실패는 접수 자체를 막지 않는다 */
    }

    return jsonResponse({
      success: true,
      data: {
        inquiry_id: inquiry.id,
        receipt_no: buildReceiptNo(inquiry.created_date, inquiry.id),
        academy_name,
        owner_name,
        email,
        requested_code,
        created_date: inquiry.created_date,
      },
    });
  } catch (error: any) {
    return jsonResponse(fail('FRANCHISE-005', error?.message || '신청 접수 중 오류가 발생했습니다.'), {
      status: 500,
    });
  }
}
