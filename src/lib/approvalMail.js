import { base44 } from '@/api/base44Client';
import { sendEmailjs } from './emailjs';
import { loadEmailSettings } from './emailSettings';

/**
 * approvalMail.js — 가맹 승인 안내 메일 한 통을 만드는 곳.
 *
 * 승인 버튼 한 번으로 나가는 메일과, 나중에 다시 보내는 '승인 메일 재발송'이
 * 같은 문구를 쓰도록 이 파일에서만 문구를 만든다.
 *
 * 메일에 들어가는 것 (요구사항)
 *   · 학원명 · 승인 완료 안내
 *   · 학원 공개 홈페이지 주소   https://henry88587113-tech.github.io/younggo-academy/#/a/{code}
 *   · 원장님 관리자 페이지 주소 https://henry88587113-tech.github.io/younggo-academy/#/academy/dashboard
 *   · 로그인 이메일 안내 · 초기 설정 안내
 */

export const CANONICAL_SITE_ORIGIN = 'https://henry88587113-tech.github.io/younggo-academy';

/** 메일 속 주소는 받는 사람이 여는 주소다. 로컬 검증(localhost)에서는 배포 주소를 쓴다. */
function siteOrigin() {
  if (typeof window === 'undefined') return CANONICAL_SITE_ORIGIN;
  const { protocol, hostname, origin, pathname } = window.location;
  if (!/^https?:$/.test(protocol)) return CANONICAL_SITE_ORIGIN;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(hostname)) return CANONICAL_SITE_ORIGIN;
  const base = pathname.startsWith('/younggo-academy') ? '/younggo-academy' : '';
  return `${origin}${base}`;
}

export function buildApprovalSiteUrl(academy_code) {
  return academy_code ? `${siteOrigin()}/#/a/${academy_code}` : '';
}

export function buildApprovalAdminUrl() {
  return `${siteOrigin()}/#/academy/dashboard`;
}

/** Gmail 계정은 'Google로 로그인'으로 비밀번호 없이 들어올 수 있다. */
export function isGmailAddress(email) {
  return /@(gmail|googlemail)\.com$/i.test(String(email || '').trim());
}

/** 로그인·비밀번호 안내 문구 (이메일 종류에 따라 다르게) */
export function buildLoginGuideLines(login_email) {
  if (isGmailAddress(login_email)) {
    return [
      `· 로그인 이메일: ${login_email}`,
      "· 로그인 방법: 로그인 화면에서 [Google로 로그인]을 누르고 이 Gmail 계정을 선택하시면 됩니다.",
      '  (Gmail 계정은 별도 비밀번호를 만들 필요 없이 바로 접속됩니다.)',
    ];
  }
  return [
    `· 로그인 이메일: ${login_email}`,
    '· 로그인 방법: 로그인 화면에서 [회원가입]으로 위 이메일과 비밀번호를 한 번 설정해 주세요.',
    '  (처음 가입하시면 본사에서 만들어 둔 원장님 학원 계정에 자동으로 연결됩니다. 이미 가입하셨다면 그대로 로그인하시면 됩니다.)',
  ];
}

/** 담당자에게 보여 줄 메일 본문 (줄바꿈 그대로) */
export function buildApprovalMailText({
  academy_name,
  academy_code,
  owner_name,
  login_email,
  site_url,
  admin_url,
}) {
  const name = owner_name || '원장님';
  const lines = [
    `${name}, 안녕하세요. 플레이온입니다.`,
    '',
    `'${academy_name}' 가맹점 신청이 승인되었습니다. 학원 홈페이지와 원장님 관리자 계정이 준비되었습니다.`,
    '',
    '■ 학원 정보',
    `· 학원명: ${academy_name}`,
    `· 학원 주소(코드): ${academy_code}`,
    '',
    '① 학원 공개 홈페이지 (학부모·학생에게 보여 줄 주소)',
    site_url,
    '',
    '② 원장님 관리자 페이지',
    admin_url,
    '',
    '③ 로그인 안내',
    ...buildLoginGuideLines(login_email),
    '',
    '■ 처음 5분 안에 해 보시면 좋은 것',
    '1) [홈페이지 관리]에서 학원 소개·프로그램 문구를 우리 학원 이야기로 바꿔 주세요.',
    '2) [홈페이지 관리 > 사이트 주소 · 도메인 설정]에서 원하는 영문 주소로 바꿀 수 있습니다. (예: ace-english)',
    '   보유하신 개인 도메인(예: ace-english.kr)도 같은 화면에서 접수하시면 본사가 연결을 도와드립니다.',
    '3) [학생 관리]에서 학생을 등록하고, [오늘의 학습]에서 게임 학습을 배정해 보세요.',
    '4) 학부모님께는 위 공개 홈페이지 주소만 보내 주시면 됩니다.',
    '',
    '궁금한 점은 이 메일에 회신해 주시면 도와드리겠습니다.',
    '',
    '플레이온 드림',
    site_url,
  ];
  return lines.join('\n');
}

/**
 * 승인 결과(또는 승인 완료된 신청서)에서 메일 발송에 필요한 값만 뽑는다.
 * 두 화면(승인 직후 창 · 승인 완료 카드)이 같은 모양의 target 을 쓰게 한다.
 */
export function mailTargetFromResult(result) {
  const academy = result?.academy || {};
  const owner = result?.owner || {};
  const academy_code = academy.academy_code || result?.inquiry?.assigned_code || '';
  return {
    inquiry_id: result?.inquiry?.id || '',
    academy_name: academy.academy_name || result?.inquiry?.academy_name || '',
    academy_code,
    owner_name: owner.full_name || result?.inquiry?.owner_name || '',
    login_email: owner.email || result?.inquiry?.email || '',
  };
}

export function mailTargetFromInquiry(row) {
  return {
    inquiry_id: row?.id || '',
    academy_name: row?.academy_name || '',
    academy_code: row?.assigned_code || row?.academy_code_linked || '',
    owner_name: row?.owner_name || '',
    login_email: row?.email || '',
  };
}

export function buildApprovalMail(target) {
  const academy_name = target?.academy_name || '';
  const academy_code = target?.academy_code || '';
  const login_email = String(target?.login_email || '').trim();
  const site_url = buildApprovalSiteUrl(academy_code);
  const admin_url = buildApprovalAdminUrl();
  const subject = `[플레이온] ${academy_name} 가맹 승인 안내`;
  const message = buildApprovalMailText({
    academy_name,
    academy_code,
    owner_name: target?.owner_name,
    login_email,
    site_url,
    admin_url,
  });
  return {
    subject,
    site_url,
    admin_url,
    message,
    to_email: login_email,
    to_name: target?.owner_name || academy_name,
    params: {
      to_email: login_email,
      to_name: target?.owner_name || academy_name,
      academy_name,
      academy_code,
      site_url,
      admin_url,
      login_email,
      subject,
      message,
    },
  };
}

/** Gmail 작성 창으로 바로 보내기 — 메일 발송이 실패해도 업무가 끊기지 않게 하는 폴백 */
export function buildGmailComposeUrl({ to, subject, body }) {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: String(to || ''),
    su: String(subject || ''),
    body: String(body || ''),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/**
 * 승인 안내 메일 발송 (EmailJS)
 * @returns {{ok:boolean, message:string, code:string, to:string, subject:string, text:string, gmail_url:string, sent_at?:string}}
 */
export async function sendApprovalMail(target, settingsOverride) {
  const mail = buildApprovalMail(target);
  const gmail_url = buildGmailComposeUrl({
    to: mail.to_email,
    subject: mail.subject,
    body: mail.message,
  });

  if (!mail.to_email) {
    return {
      ok: false,
      code: 'NO_RECIPIENT',
      message: '받는 사람(원장님) 이메일이 없습니다. 신청서의 이메일을 확인해 주세요.',
      to: '',
      subject: mail.subject,
      text: mail.message,
      gmail_url,
    };
  }

  const settings = settingsOverride || (await loadEmailSettings());
  const res = await sendEmailjs(mail.params, settings);

  return {
    ...res,
    to: mail.to_email,
    subject: mail.subject,
    text: mail.message,
    gmail_url,
    sent_at: res.ok ? new Date().toISOString() : undefined,
  };
}

/**
 * 승인 신청서에 메일 발송 결과를 남긴다. (본사가 나중에 '나갔는지' 바로 확인)
 * 실패해도 승인·발송 자체를 막지 않는다.
 */
export async function markInquiryMailStatus(inquiry_id, { status, message, to, sent_at }) {
  if (!inquiry_id) return null;
  const patch = {
    approval_email_status: status, // SENT | FAILED | SKIPPED
    approval_email_to: to || '',
    approval_email_error: status === 'SENT' ? '' : String(message || '').slice(0, 300),
    approval_email_sent_at: sent_at || new Date().toISOString(),
  };
  try {
    return await base44.entities.FranchiseInquiry.update(inquiry_id, patch);
  } catch (e) {
    return null;
  }
}

export const MAIL_STATUS_LABEL = {
  SENT: { label: '승인 메일 발송됨', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED: { label: '메일 발송 실패', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  SKIPPED: { label: '메일 미발송', className: 'bg-slate-100 text-slate-500 border-slate-200' },
};
