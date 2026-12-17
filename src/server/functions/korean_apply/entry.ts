import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import { readApplyCounter, bumpApplyCounter } from '../../../lib/koreanApplyCounter.js';
import {
  KOREAN_RECRUIT,
  KOREAN_RECRUIT_CLASS_IDS,
  cleanDomains,
  cleanPhone,
  digitsOnly,
  isRecruitOpen,
  validateApplication,
  whatsappLink,
} from '../../../data/koreanRecruit2027.js';

/**
 * korean_apply — 2027년 1년 과정 수강 신청 (로그인 없이 신청하는 공개 창구)
 *
 * action
 *  · counts : 반별 신청 인원 (공개) — 모집공고에 "현재 X / 20명 신청"으로 보여 준다
 *  · submit : 수강 신청서 저장 → KoreanApplication
 *
 * 왜 서버 함수를 거치나
 *  · 신청서에는 전화번호·이메일·왓츠앱이 들어간다. 화면에서 바로 쓰지 않고 서버에서
 *    값 검사(이름·국적·전화·왓츠앱·이메일·성별·반)를 한 번 더 한다.
 *  · 모집 기간·정원(반별 20명)을 서버가 마지막에 다시 확인한다.
 *
 * 저장 모양 (KoreanApplication)
 *   cohort '2027' · class_id beginner|intermediate · status received
 *   name · nationality · phone · whatsapp · whatsapp_link · email · gender
 *   level_score · domains{5} · part_a · part_b · source(test|direct)
 *   application_no · applied_at · academy_id
 */
const NAME_MAX = 20;
const NATIONALITY_MAX = 40;
const WHATSAPP_MAX = 40;
const EMAIL_MAX = 80;

function applicationNo() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 6; i += 1) tail += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `KC27-${tail}`;
}

function clampScore(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

async function findAcademy(svc, code) {
  const rows = await svc.entities.Academy.filter({ academy_code: String(code || 'koreanclick').trim() });
  return (rows || [])[0] || null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const action = String(body?.action || 'counts');

    const academy = await findAcademy(svc, body?.academy_code);
    if (!academy) return jsonResponse(fail('KOREAN-030', '학원을 찾을 수 없습니다.'));

    if (action === 'counts') {
      // 공개 인원은 KoreanApplyCounter 문서만 읽는다(신청서 본문은 원장·본사만 읽을 수 있다).
      const counter = await readApplyCounter(academy.id, KOREAN_RECRUIT.cohort);
      const counts = counter?.counts || { beginner: 0, intermediate: 0 };
      const total = counter ? counter.total : 0;
      return jsonResponse({
        success: true,
        data: {
          cohort: KOREAN_RECRUIT.cohort,
          capacity: KOREAN_RECRUIT.capacity_per_class,
          classes: KOREAN_RECRUIT_CLASS_IDS.reduce((out, id) => {
            const cap = KOREAN_RECRUIT.classes[id];
            out[id] = {
              id,
              label: cap.label,
              time_label: cap.time_label,
              capacity: KOREAN_RECRUIT.capacity_per_class,
              applied: counts[id] || 0,
              left: Math.max(0, KOREAN_RECRUIT.capacity_per_class - (counts[id] || 0)),
              full: (counts[id] || 0) >= KOREAN_RECRUIT.capacity_per_class,
            };
            return out;
          }, {}),
          total,
          open: isRecruitOpen(),
          starts_at: KOREAN_RECRUIT.starts_at,
          ends_at: KOREAN_RECRUIT.ends_at,
        },
      });
    }

    if (action === 'submit') {
      if (!isRecruitOpen()) {
        return jsonResponse(fail('KOREAN-031', '2027년 모집 기간이 아닙니다. (2026. 12. 17. ~ 2027. 1. 2.)'));
      }

      const name = String(body?.name || '').trim().slice(0, NAME_MAX);
      const nationality = String(body?.nationality || '').trim().slice(0, NATIONALITY_MAX);
      const phone = cleanPhone(body?.phone);
      const whatsapp = String(body?.whatsapp || '').trim().slice(0, WHATSAPP_MAX);
      const email = String(body?.email || '').trim().toLowerCase().slice(0, EMAIL_MAX);
      const gender = String(body?.gender || '').trim();
      const classId = String(body?.class_id || '').trim();

      const checked = validateApplication({ name, nationality, phone, whatsapp, email, gender, class_id: classId });
      if (!checked.ok) {
        const first = Object.values(checked.errors)[0];
        return jsonResponse({
          success: false,
          error_code: 'KOREAN-032',
          error_message: first,
          data: { errors: checked.errors },
        });
      }

      const counter = await readApplyCounter(academy.id, KOREAN_RECRUIT.cohort);
      const counts = counter?.counts || { beginner: 0, intermediate: 0 };
      if ((counts[classId] || 0) >= KOREAN_RECRUIT.capacity_per_class) {
        const label = KOREAN_RECRUIT.classes[classId].label;
        return jsonResponse(fail('KOREAN-033', `${label} 정원(${KOREAN_RECRUIT.capacity_per_class}명)이 마감되었습니다.`));
      }

      const now = new Date().toISOString();
      const no = applicationNo();
      const values = {
        academy_id: academy.id,
        academy_code: academy.academy_code,
        cohort: KOREAN_RECRUIT.cohort,
        cohort_label: KOREAN_RECRUIT.label,
        application_no: no,
        name,
        nationality,
        phone,
        phone_digits: digitsOnly(phone),
        whatsapp,
        whatsapp_link: whatsappLink(whatsapp) || '',
        email,
        gender,
        class_id: classId,
        class_label: KOREAN_RECRUIT.classes[classId].label,
        class_time: `${KOREAN_RECRUIT.day} ${KOREAN_RECRUIT.classes[classId].time_label}`,
        level_score: clampScore(body?.level_score),
        domains: cleanDomains(body?.domains),
        part_a: body?.part_a && typeof body.part_a === 'object'
          ? { correct: clampScore(body.part_a.correct), total: clampScore(body.part_a.total) }
          : null,
        part_b: body?.part_b && typeof body.part_b === 'object'
          ? { correct: clampScore(body.part_b.correct), total: clampScore(body.part_b.total), taken: !!body.part_b.taken }
          : null,
        source: body?.source === 'direct' ? 'direct' : 'test',
        status: 'received',
        applied_at: now,
        created_date: now,
        updated_date: now,
      };

      const saved = await svc.entities.KoreanApplication.create({ id: `kapp_${no}`, ...values });
      // 공개 인원 카운트(+1) — 신청서 본문을 읽지 않고도 모집공고가 인원을 보여 줄 수 있게
      await bumpApplyCounter(academy.id, KOREAN_RECRUIT.cohort, classId);
      return jsonResponse({
        success: true,
        data: {
          application: saved,
          application_no: no,
          class_id: classId,
          class_label: values.class_label,
          class_time: values.class_time,
        },
      });
    }

    return jsonResponse(fail('KOREAN-034', '알 수 없는 요청입니다.'));
  } catch (error) {
    return jsonResponse(fail('KOREAN-035', error.message), { status: 500 });
  }
}
