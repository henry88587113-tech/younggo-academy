import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';
import { linkAccountToUser } from '../../shared/accountLinking.ts';

/**
 * student_linkAccount
 * StudentProfile 에 실제 로그인 User 를 연결한다.
 *
 * 입력: { student_id, user_email }
 * academy_id, user_id 는 클라이언트에서 받지 않는다.
 *
 * 처리 순서:
 * 1. Academy 관리자 인증 → academy_id, svc 도출
 * 2. StudentProfile 소속 검증 (cross-academy 방지)
 * 3. 이미 user_id 연결 여부 확인 (ALREADY-LINKED)
 * 4. 이메일 정규화 + Base44 User 조회
 * 5. 역할 충돌 검증 (다른 학원 STUDENT, 다른 역할 카테고리)
 * 6. Profile 중복 연결 검사 (한 User → 한 StudentProfile)
 * 7. AcademyMember 생성 또는 재활성화
 * 8. StudentProfile.user_id 연결
 *
 * 에러 코드: STUDENT-ACCOUNT-003 ~ STUDENT-ACCOUNT-008
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;

    const body = await getJsonBody(req);
    const student_id = (body.student_id || '').trim();
    const user_email = body.user_email || '';

    if (!student_id) {
      return jsonResponse(fail('STUDENT-ACCOUNT-001', '학생 ID가 필요합니다.'));
    }
    if (!user_email || !user_email.trim()) {
      return jsonResponse(fail('STUDENT-ACCOUNT-002', '이메일이 필요합니다.'));
    }

    const result = await linkAccountToUser({
      svc,
      academyId: academy_id,
      profileId: student_id,
      profileEmail: user_email,
      profileEntityName: 'StudentProfile',
      targetRole: 'STUDENT',
      prefix: 'STUDENT-ACCOUNT-',
    });

    if (!result.success) {
      return jsonResponse(result);
    }

    return jsonResponse(result);
  } catch (error) {
    return jsonResponse(fail('STUDENT-ACCOUNT-002', error.message), { status: 500 });
  }
}