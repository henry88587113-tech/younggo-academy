import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { seedAcademyOwnerIndexes } from '../../../lib/academyOwnerIndex.js';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';
import {
  normalizeAcademyCode,
  validateAcademyCode,
  findAcademyByCode,
  codeFromEmail,
  buildDefaultSiteConfig,
  DEFAULT_TEMPLATE_ID,
  fail,
} from '../../shared/franchiseSite.ts';
import { mergeCatalog } from '../../shared/gameCatalog.ts';

/**
 * franchise_approveInquiry
 * 본사 관리자가 가맹 신청 1건을 승인하면, 학원 사이트를 자동으로 만든다. (HQ 권한 필요)
 *
 * 한 번의 승인으로:
 *   1) Academy 생성 (공개 홈페이지 활성화 is_published=true, 기본 테마)
 *   2) AcademySiteConfig 생성 (신청서 정보로 채운 공개 상태 사이트)
 *   3) 기본 게임 설정 (GAME-006 활성, 나머지 비활성 — 학원 생성 정책과 동일)
 *   4) 원장님 계정(User) + 소속(AcademyMember, ACADEMY_OWNER) 준비
 *   5) 신청 상태를 APPROVED 로 바꾸고 학원과 연결
 *
 * 희망 코드가 이미 쓰이고 있으면 임의로 다른 코드를 만들지 않고,
 * 사용 가능한 대체 코드를 제안한다(본사가 확인 후 그 코드로 승인).
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;

    const body = await getJsonBody(req);
    const inquiry_id = String(body.inquiry_id || '').trim();
    const requested_override = String(body.academy_code || '').trim();
    const template_id = String(body.template_id || '').trim() || DEFAULT_TEMPLATE_ID;

    if (!inquiry_id) return jsonResponse(fail('FRANCHISE-030', '신청 건을 선택해 주세요.'));

    let inquiry: any = null;
    try {
      inquiry = await svc.entities.FranchiseInquiry.get(inquiry_id);
    } catch (e) {
      inquiry = null;
    }
    if (!inquiry) return jsonResponse(fail('FRANCHISE-030', '신청 건을 찾을 수 없습니다.'));
    if (inquiry.status === 'APPROVED') {
      return jsonResponse(
        fail('FRANCHISE-032', '이미 승인된 신청입니다. 학원관리에서 해당 학원을 확인해 주세요.')
      );
    }
    if (inquiry.status === 'REJECTED') {
      return jsonResponse(fail('FRANCHISE-033', '반려된 신청입니다. 다시 접수받아 주세요.'));
    }

    // ── 학원 코드 결정 ────────────────────────────────────────────────
    const desired = normalizeAcademyCode(inquiry.requested_code);
    const fromInput = normalizeAcademyCode(requested_override);
    const codeSource = fromInput || desired || codeFromEmail(inquiry.email) || '';

    let academy_code = '';
    if (codeSource) {
      const codeError = validateAcademyCode(codeSource);
      if (codeError) return jsonResponse(fail('FRANCHISE-034', codeError));
      const taken = await findAcademyByCode(svc, codeSource, null);
      if (taken) {
        let suggestion = '';
        for (let i = 2; i < 40 && !suggestion; i += 1) {
          const candidate = `${codeSource}-${i}`.slice(0, 24).replace(/-+$/g, '');
          if (validateAcademyCode(candidate)) continue;
          const busy = await findAcademyByCode(svc, candidate, null);
          if (!busy) suggestion = candidate;
        }
        return jsonResponse({
          ...fail(
            'FRANCHISE-031',
            `'${codeSource}' 주소는 이미 ${taken.academy_name} 학원이 쓰고 있습니다. 다른 주소로 승인해 주세요.`
          ),
          data: { conflict_code: codeSource, suggested_code: suggestion, taken_by: taken.academy_name },
        });
      }
      academy_code = codeSource;
    } else {
      return jsonResponse(
        fail('FRANCHISE-035', '학원 주소(코드)를 정할 수 없습니다. 승인 화면에서 직접 입력해 주세요.')
      );
    }

    // ── 1) 학원 생성 ──────────────────────────────────────────────────
    const themePrimary = '#1E4E8C';
    const themeSecondary = '#EEF3FB';
    const academy = await svc.entities.Academy.create({
      academy_name: inquiry.academy_name,
      academy_code,
      logo_url: '',
      primary_color: themePrimary,
      secondary_color: themeSecondary,
      status: 'ACTIVE',
      contract_status: 'TRIAL',
      is_published: true,
      source_inquiry_id: inquiry.id,
    });

    // ── 2) 공개 홈페이지 기본 설정 ────────────────────────────────────
    const siteConfig = await svc.entities.AcademySiteConfig.create(
      buildDefaultSiteConfig(inquiry, {
        academy_id: academy.id,
        template_id,
        primary_color: themePrimary,
        secondary_color: themeSecondary,
      })
    );

    // ── 3) 기본 게임 설정 (GAME-006 활성) ─────────────────────────────
    //    카탈로그는 Firestore + 기본 카탈로그를 합쳐서 본다 — 새로 추가된 게임도 설정 행을 만든다.
    const catalog = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code');
    const games = mergeCatalog(catalog || []).filter((g) => g.status === 'ACTIVE');
    const enabledGames: string[] = [];
    for (const game of games || []) {
      const enabled = game.game_code === 'GAME-006';
      try {
        await svc.entities.AcademyGameConfig.create({
          academy_id: academy.id,
          game_code: game.game_code,
          enabled,
        });
        if (enabled) enabledGames.push(game.game_code);
      } catch (e) {
        /* 개별 게임 설정 실패는 승인 자체를 막지 않는다 */
      }
    }

    // ── 4) 원장님 계정·소속 준비 ─────────────────────────────────────
    const email = String(inquiry.email || '').trim().toLowerCase();
    let ownerUser: any = null;
    let ownerCreated = false;
    const users = await svc.entities.User.filter({ email });
    if (users && users.length > 0) {
      // 같은 이메일 문서가 여럿이면 이미 로그인에 연결된 계정(auth_uid)을 우선한다.
      ownerUser = users.find((u: any) => u.auth_uid) || users[0];
    } else {
      ownerUser = await svc.entities.User.create({
        email,
        full_name: inquiry.owner_name,
        role: 'user',
      });
      ownerCreated = true;
    }

    let membership = null;
    const members = await svc.entities.AcademyMember.filter({ user_id: ownerUser.id });
    const existingMembership = (members || []).find((m: any) => m.academy_id === academy.id);
    if (existingMembership) {
      membership = existingMembership;
    } else {
      membership = await svc.entities.AcademyMember.create({
        user_id: ownerUser.id,
        academy_id: academy.id,
        role: 'ACADEMY_OWNER',
        status: 'ACTIVE',
      });
    }

    // ── 5) 신청 상태 갱신 ────────────────────────────────────────────
    // 원장 신원 인덱스(AcademyOwnerIndex) — 2027 신청서 읽기 권한을 규칙에서 확인하는 데 쓴다.
    //  본사 세션에서 부르므로 규칙(create = isHQ)을 통과한다.
    try {
      await seedAcademyOwnerIndexes(academy.id, academy.academy_code);
    } catch (e) {
      /* 인덱스 생성 실패는 승인 자체를 막지 않는다(본사 화면의 [신청서 접근 권한 점검]으로 재시도) */
    }

    const approved_at = new Date().toISOString();
    const updatedInquiry = await svc.entities.FranchiseInquiry.update(inquiry.id, {
      status: 'APPROVED',
      academy_id: academy.id,
      assigned_code: academy_code,
      approved_at,
      approved_by: user?.email || 'hq@playon.kr',
      auto_created_site: true,
    });

    // ── 감사 로그 ────────────────────────────────────────────────────
    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.FRANCHISE_APPROVED,
      targetType: AUDIT_TARGET_TYPES.FRANCHISE_INQUIRY,
      targetId: inquiry.id,
      targetLabel: inquiry.academy_name,
      academyId: academy.id,
      before: { status: inquiry.status },
      after: { status: 'APPROVED', academy_code },
      metadata: { inquiry_id: inquiry.id, academy_id: academy.id },
    });
    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.ACADEMY_CREATED,
      targetType: AUDIT_TARGET_TYPES.ACADEMY,
      targetId: academy.id,
      targetLabel: academy.academy_name,
      academyId: academy.id,
      after: {
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        status: academy.status,
        contract_status: academy.contract_status,
        is_published: true,
      },
      metadata: {
        source: 'franchise-approval',
        inquiry_id: inquiry.id,
        game_configs_created: (games || []).length,
        owner_account_created: ownerCreated,
      },
    });

    return jsonResponse({
      success: true,
      data: {
        academy,
        config: siteConfig,
        inquiry: updatedInquiry,
        owner: {
          user_id: ownerUser.id,
          email,
          full_name: ownerUser.full_name || inquiry.owner_name,
          account_created: ownerCreated,
          membership_id: membership?.id || null,
        },
        enabled_games: enabledGames,
        paths: {
          public_site: `/a/${academy_code}`,
          owner_console: `/academy/dashboard?academy=${academy_code}`,
          website_settings: '/academy/website',
          academy_detail: `/hq/academies/${academy.id}`,
        },
      },
    });
  } catch (error: any) {
    return jsonResponse(fail('FRANCHISE-036', error?.message || '승인 처리 중 오류가 발생했습니다.'), {
      status: 500,
    });
  }
}
