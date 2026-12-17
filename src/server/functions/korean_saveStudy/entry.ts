import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import { KOREAN_UNITS } from '../../../data/koreanWebzine.js';
import { KOREAN_STAGES } from '../../../data/koreanCourse.js';
import { KOREAN_DOMAINS } from '../../../data/koreanLevelTest.js';

/**
 * korean_saveStudy — 코리언클릭 국제교육원 학습 기록 저장 (로그인 없이 이름만 넣은 학습자 포함)
 *
 * action
 *  · enroll : 레벨테스트 결과 → 반(초급/중급) 배정          → KoreanLearner
 *  · study  : 웹진 예습·복습·게임 시간/점수               → KoreanStudyLog (하루·단원 1문서)
 *  · issue  : 학생증·수료증 발급 기록                      → KoreanDocument
 *
 * 왜 서버에 두나
 *  · 학생은 로그인 없이 이름만 넣고 배운다(카훗 방식). 그런데 원장·강사 화면에서
 *    "누가 주 3회를 안 했는지(🔴)"를 보려면 기록이 기기 밖에 있어야 한다.
 *  · 저장이 실패해도 학생 화면은 이 브라우저 기록으로 계속 동작한다(호출부가 결과를 무시).
 *
 * 안전장치
 *  · learner_id 는 브라우저가 만든 24자리 무작위(a-z0-9)만 받는다.
 *  · 이름 1~20자, 반·단원·단계 id 는 교재에 있는 값만, 시간 1~60분, 점수 0~100.
 *  · 미리보기(-P) 문서는 서버에 올리지 않는다(공개 진위 확인에 뜨면 안 됨).
 */
/**
 * kind
 *  · prep   웹진 예습(이해 확인 3문제)      → unit_id
 *  · review 단원 다시 읽기                 → unit_id
 *  · game   단계 게임                      → stage_id (KOREAN_STAGES)
 *  · drill  약점 영역 연습 3문제           → stage_id (진단 영역 id: tense·question·order·phrase·reaction)  [2026-12-17]
 *  · battle 수업 대결방 한 판              → unit_id  [2026-12-17]
 *  · speak  '하나 쌤' 아바타 말하기 연습    → 단원 없음(하루 1문서, mode=intro|talk)  [2026-12-18]
 */
const STUDY_KINDS = new Set(['prep', 'review', 'game', 'drill', 'battle', 'speak']);
const DOMAIN_IDS = new Set(KOREAN_DOMAINS.map((d) => d.id));
const LEARNER_ID = /^[a-z0-9]{12,32}$/;
const DOC_NUMBER = /^KCC(-C)?-\d{4}-[A-Z0-9]{5,10}(-P)?$/;
const LEVELS = new Set(['beginner', 'intermediate']);
const UNIT_IDS = new Set(KOREAN_UNITS.map((u) => u.id));
const STAGE_IDS = new Set(KOREAN_STAGES.map((s) => s.id));

function kstDate(date = new Date()) {
  return new Date(date.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function clampInt(value, min, max, fallback = 0) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function findAcademy(svc, code) {
  const rows = await svc.entities.Academy.filter({ academy_code: String(code || 'koreanclick').trim() });
  return (rows || [])[0] || null;
}

async function upsert(svc, entity, id, values, filterQuery) {
  const rows = filterQuery ? await svc.entities[entity].filter(filterQuery) : [];
  const row = (rows || [])[0];
  if (row) return svc.entities[entity].update(row.id, values);
  return svc.entities[entity].create({ id, ...values, created_date: new Date().toISOString() });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const action = String(body?.action || 'study');
    const learner_id = String(body?.learner_id || '').trim().toLowerCase();
    const learner_name = String(body?.learner_name || '').trim().slice(0, 20);

    if (!LEARNER_ID.test(learner_id)) return jsonResponse(fail('KOREAN-020', '학습자 id 형식이 올바르지 않습니다.'));
    const academy = await findAcademy(svc, body?.academy_code);
    if (!academy) return jsonResponse(fail('KOREAN-021', '학원을 찾을 수 없습니다.'));

    const student_id = `learner_${learner_id}`;
    const now = new Date().toISOString();

    if (action === 'enroll') {
      const level = LEVELS.has(String(body?.level)) ? String(body.level) : 'beginner';
      const values = {
        academy_id: academy.id,
        student_id,
        learner_name,
        nationality: String(body?.nationality || '').trim().slice(0, 40),
        level,
        level_score: clampInt(body?.level_score, 0, 100),
        by_section: body?.by_section && typeof body.by_section === 'object' ? body.by_section : {},
        test_at: String(body?.test_at || now),
        joined_at: now,
        updated_date: now,
      };
      const saved = await upsert(svc, 'KoreanLearner', student_id, values, { academy_id: academy.id, student_id });
      return jsonResponse({ success: true, data: { learner: saved } });
    }

    if (action === 'study') {
      const kind = STUDY_KINDS.has(String(body?.kind)) ? String(body.kind) : 'prep';
      let unit_id = String(body?.unit_id || '').trim();
      let stage_id = String(body?.stage_id || '').trim();
      if (kind === 'speak') {
        // 아바타 말하기는 단원·단계에 매이지 않는다 (주 1회 완료 판정은 kind 'speak' 으로 센다)
        unit_id = '';
        stage_id = '';
      } else if (kind === 'game') {
        if (!STAGE_IDS.has(stage_id)) return jsonResponse(fail('KOREAN-022', '없는 단계입니다.'));
      } else if (kind === 'drill') {
        if (!DOMAIN_IDS.has(stage_id)) return jsonResponse(fail('KOREAN-022', '없는 진단 영역입니다.'));
      } else if (!UNIT_IDS.has(unit_id)) {
        return jsonResponse(fail('KOREAN-023', '없는 단원입니다.'));
      }
      const date = kstDate();
      const minutes = clampInt(body?.minutes, 1, 60, 1);
      const check_score = clampInt(body?.check_score ?? body?.score, 0, 100);
      // 한 사람 · 하루 · 종류별로 한 문서에 합산한다(예: game-hangul, battle-b2, drill-tense).
      const key = kind === 'game' ? `game-${stage_id}`
        : kind === 'drill' ? `drill-${stage_id}`
          : kind === 'battle' ? `battle-${unit_id}`
            : kind === 'speak' ? `avatar-${String(body?.mode || 'intro').slice(0, 8)}`
              : unit_id;
      const docId = `${student_id}_${date}_${key}`;
      const values = {
        academy_id: academy.id,
        student_id,
        learner_name,
        level: LEVELS.has(String(body?.level)) ? String(body.level) : '',
        date,
        kind,
        unit_id: kind === 'game' || kind === 'drill' || kind === 'speak' ? '' : unit_id,
        stage_id: kind === 'game' || kind === 'drill' ? stage_id : '',
        minutes,
        check_score,
        last_at: now,
        updated_date: now,
      };
      const existing = await svc.entities.KoreanStudyLog.filter({ academy_id: academy.id, student_id, date, kind, unit_id: values.unit_id, stage_id: values.stage_id });
      const row = (existing || [])[0];
      const saved = row
        ? await svc.entities.KoreanStudyLog.update(row.id, {
          minutes: (Number(row.minutes) || 0) + minutes,
          check_score: Math.max(Number(row.check_score) || 0, check_score),
          learner_name: learner_name || row.learner_name,
          last_at: now,
        })
        : await svc.entities.KoreanStudyLog.create({ id: docId, ...values, created_date: now });
      return jsonResponse({ success: true, data: { log: saved } });
    }

    if (action === 'issue') {
      const document = body?.document && typeof body.document === 'object' ? body.document : null;
      if (!document) return jsonResponse(fail('KOREAN-024', '발급 기록이 없습니다.'));
      const number = String(document.number || '').trim();
      if (!DOC_NUMBER.test(number) || number.endsWith('-P')) {
        return jsonResponse(fail('KOREAN-025', '발급번호가 올바르지 않습니다.'));
      }
      if (!document.sig) return jsonResponse(fail('KOREAN-026', '서명이 없습니다.'));
      const values = {
        ...document,
        academy_id: academy.id,
        student_id,
        updated_date: now,
      };
      const saved = await upsert(svc, 'KoreanDocument', number, values, { number });
      return jsonResponse({ success: true, data: { document: saved } });
    }

    if (action === 'video') {
      const video = body?.video && typeof body.video === 'object' ? body.video : null;
      if (!video) return jsonResponse(fail('KOREAN-047', '영상 정보가 없습니다.'));
      if (!video.consent) return jsonResponse(fail('KOREAN-048', '학습 활용 동의가 필요합니다.'));
      const mode = video.mode === 'after' ? 'after' : 'before';
      const values = {
        academy_id: academy.id,
        student_id,
        learner_name,
        nationality: String(body?.nationality || '').trim().slice(0, 40),
        level: LEVELS.has(String(body?.level)) ? String(body.level) : '',
        mode,
        consent: true,
        consent_at: String(video.consent_at || now),
        duration_sec: clampInt(video.duration_sec, 0, 60),
        size_bytes: clampInt(video.size_bytes, 0, 60 * 1024 * 1024),
        mime: String(video.mime || 'video/webm').slice(0, 60),
        storage: video.storage === 'drive' ? 'drive' : 'local',
        drive_status: String(video.drive_status || '').slice(0, 20),
        created_at: String(video.created_at || now),
        created_date: now,
      };
      const saved = await svc.entities.KoreanVideo.create({ id: `${student_id}_${Date.now()}`, ...values });
      return jsonResponse({ success: true, data: { video: saved } });
    }

    return jsonResponse(fail('KOREAN-027', '알 수 없는 요청입니다.'));
  } catch (error) {
    return jsonResponse(fail('KOREAN-028', error.message), { status: 500 });
  }
}
