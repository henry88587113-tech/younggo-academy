/**
 * auditLog (shared)
 * Server-authoritative audit log writer.
 *
 * 절대 원칙:
 *   - actor 정보(actor_user_id, actor_email, actor_role)는 resolveHQ 결과에서만 추출한다.
 *   - request body에서 actor 정보를 받지 않는다.
 *   - 민감정보(password, token, secret, credential)는 before_data/after_data/metadata에 저장하지 않는다.
 *   - entity 전체를 무작정 JSON.stringify 하지 않고, whitelist 필드만 저장한다.
 *
 * Base44는 multi-entity atomic transaction을 지원하지 않는다.
 * 따라서 audit log write 실패 시 원본 mutation을 rollback 하지 않는다.
 * 대신 audit write 실패를 명확한 error로 반환하여 호출측에서 처리할 수 있도록 한다.
 */

export const AUDIT_ACTIONS = {
  ACADEMY_CREATED: 'ACADEMY_CREATED',
  ACADEMY_UPDATED: 'ACADEMY_UPDATED',
  ACADEMY_GAME_CONFIG_UPDATED: 'ACADEMY_GAME_CONFIG_UPDATED',
  FRANCHISE_SUBMITTED: 'FRANCHISE_SUBMITTED',
  FRANCHISE_APPROVED: 'FRANCHISE_APPROVED',
  FRANCHISE_REJECTED: 'FRANCHISE_REJECTED',
  SITE_SLUG_CHANGED: 'SITE_SLUG_CHANGED',
  SITE_DOMAIN_REQUESTED: 'SITE_DOMAIN_REQUESTED',
  SITE_DOMAIN_STATUS_CHANGED: 'SITE_DOMAIN_STATUS_CHANGED',
} as const;

export const AUDIT_TARGET_TYPES = {
  ACADEMY: 'ACADEMY',
  ACADEMY_GAME_CONFIG: 'ACADEMY_GAME_CONFIG',
  ACADEMY_SITE: 'ACADEMY_SITE',
  FRANCHISE_INQUIRY: 'FRANCHISE_INQUIRY',
} as const;

// 민감 키 - before_data/after_data/metadata에서 제거
const SENSITIVE_PATTERNS = ['password', 'token', 'secret', 'credential', 'credentials'];

function sanitizeData(data: any): any {
  if (!data || typeof data !== 'object') return null;
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_PATTERNS.some((s) => lowerKey.includes(s))) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

/**
 * writeAuditLog
 * svc: base44.asServiceRole (RLS bypass)
 * actor: { id, email, role } - resolveHQ 결과의 user에서만 추출
 *
 * 반환: { success: true } | { success: false, error }
 * write 실패 시 mutation rollback 불가 (Base44 제약) - 호출측은 error를 무시하거나 logging한다.
 */
export async function writeAuditLog(
  svc: any,
  params: {
    actor: { id: string; email: string; role: string };
    action: string;
    targetType: string;
    targetId: string;
    targetLabel?: string;
    academyId?: string | null;
    before?: Record<string, any> | null;
    after?: Record<string, any> | null;
    metadata?: Record<string, any> | null;
  }
) {
  try {
    const { actor, action, targetType, targetId, targetLabel, academyId, before, after, metadata } = params;
    await svc.entities.AuditLog.create({
      actor_user_id: actor.id || '',
      actor_email: actor.email || '',
      actor_role: actor.role || '',
      action,
      target_type: targetType,
      target_id: targetId || '',
      target_label: targetLabel || '',
      academy_id: academyId || null,
      before_data: sanitizeData(before),
      after_data: sanitizeData(after),
      metadata: sanitizeData(metadata),
    });
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e?.message || 'audit-log-write-failed' };
  }
}