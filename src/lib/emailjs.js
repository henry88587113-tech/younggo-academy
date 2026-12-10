import { EMAILJS_ENDPOINT, isEmailjsConfigured, loadEmailSettings, missingEmailjsFields } from './emailSettings';

/**
 * emailjs.js — EmailJS REST API 발송 (브라우저에서 직접 호출)
 *
 * POST https://api.emailjs.com/api/v1.0/email/send
 *   { service_id, template_id, user_id(Public Key), template_params }
 * 성공: 200 "OK" · 실패: 4xx + 사유 문자열
 */

/** EmailJS·Gmail 쪽에서 자주 나오는 실패 사유를 본사가 바로 고칠 수 있는 말로 바꾼다. */
export function explainEmailjsError(status, rawBody) {
  const body = String(rawBody || '').trim();
  const lower = body.toLowerCase();

  if (!status) return '메일 서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';

  if (/service/.test(lower) && /(invalid|not found|does not exist)/.test(lower)) {
    return 'Service ID 가 올바르지 않습니다. EmailJS > Email Services 의 ID 를 다시 확인해 주세요.';
  }
  if (/template/.test(lower) && /(invalid|not found|does not exist)/.test(lower)) {
    return 'Template ID 가 올바르지 않습니다. EmailJS > Email Templates 의 ID 를 다시 확인해 주세요.';
  }
  if (/public key|user_id|access token|api key/.test(lower)) {
    return 'Public Key 가 올바르지 않습니다. EmailJS > Account > General 의 Public Key 를 다시 확인해 주세요.';
  }
  if (/gmail|google/.test(lower) && /(not connected|disconnected|authoriz|expired|revoked|invalid grant)/.test(lower)) {
    return 'Gmail 연결이 끊겼습니다. EmailJS > Email Services 에서 Gmail 서비스를 다시 연결(Reconnect)해 주세요.';
  }
  if (/recipient|to email|address is corrupted/.test(lower)) {
    return '받는 사람 이메일 주소가 올바르지 않습니다. 신청서의 이메일을 확인해 주세요.';
  }
  if (/limit|quota|too many|exceeded|rate/.test(lower)) {
    return '발송 한도를 넘었거나 요청이 너무 잦습니다. 무료 플랜은 월 200통이며, 1초에 1통까지 보낼 수 있습니다.';
  }
  if (status === 401 || status === 403) {
    return 'EmailJS 가 이 요청을 거부했습니다. Public Key 와 서비스 연결 상태를 확인해 주세요.';
  }
  if (status === 400 || status === 422) {
    return `EmailJS 가 요청을 거부했습니다.${body ? ` (${body.slice(0, 160)})` : ''}`;
  }
  return `메일 발송에 실패했습니다 (HTTP ${status}).${body ? ` ${body.slice(0, 160)}` : ''}`;
}

/**
 * EmailJS 로 한 통 발송한다.
 * @returns {{ok:boolean, status?:number, code:string, message:string, raw?:string, to?:string}}
 */
export async function sendEmailjs(templateParams, settingsOverride) {
  const settings = settingsOverride || (await loadEmailSettings());
  const to = templateParams?.to_email || '';

  if (!isEmailjsConfigured(settings)) {
    const missing = missingEmailjsFields(settings);
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: `EmailJS 설정이 아직 없습니다. (${missing.join(', ') || '3개 값'} 입력 필요)`,
      to,
    };
  }

  const payload = {
    service_id: settings.service_id,
    template_id: settings.template_id,
    user_id: settings.public_key,
    template_params: templateParams || {},
  };

  let res;
  try {
    res = await fetch(EMAILJS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return {
      ok: false,
      code: 'NETWORK',
      message: explainEmailjsError(0, ''),
      to,
    };
  }

  let raw = '';
  try {
    raw = await res.text();
  } catch (e) {
    raw = '';
  }

  if (res.ok) {
    return { ok: true, status: res.status, code: 'SENT', message: '발송되었습니다.', raw, to };
  }
  return {
    ok: false,
    status: res.status,
    code: `EMAILJS_${res.status}`,
    message: explainEmailjsError(res.status, raw),
    raw,
    to,
  };
}
