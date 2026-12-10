import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { findAcademyByCode } from '../../shared/academySiteAuth.ts';

/**
 * academySite_getPublicRanking
 * 학원 공개 홈페이지용 랭킹 (인증 불필요).
 *
 * - 이름은 개인정보 보호를 위해 가운데를 마스킹한다 (박주은 → 박*은)
 * - 학원 전체 TOP 5 + 반 이름 기준 초등/중등/고등 TOP 5
 * - config.show_ranking=false 이면 빈 결과
 */

const LEVEL_GROUPS = ['초등', '중등', '고등'];

function maskName(name) {
  const s = String(name || '').trim();
  if (!s) return '-';
  if (s.length === 1) return s;
  if (s.length === 2) return `${s[0]}*`;
  return `${s[0]}${'*'.repeat(s.length - 2)}${s[s.length - 1]}`;
}

function levelGroupOf(className) {
  const name = String(className || '');
  for (const g of LEVEL_GROUPS) {
    if (name.includes(g)) return g;
  }
  return '전체';
}

function buildBoard(rows, limit = 5) {
  const map = {};
  for (const r of rows) {
    if (!r.student_id) continue;
    const row = map[r.student_id] || {
      student_id: r.student_id,
      total_questions: 0,
      total_correct: 0,
      total_plays: 0,
      total_score: 0,
      total_time: 0,
      last_completed_at: null,
    };
    row.total_questions += Number(r.total_questions) || 0;
    row.total_correct += Number(r.correct_count) || 0;
    row.total_plays += 1;
    row.total_score += Number(r.score) || 0;
    row.total_time += Number(r.duration_seconds) || 0;
    const done = r.completed_at || r.finished_at;
    if (done && (!row.last_completed_at || done > row.last_completed_at)) row.last_completed_at = done;
    map[r.student_id] = row;
  }
  return Object.values(map)
    .map((row) => ({
      ...row,
      accuracy: row.total_questions ? Math.round((row.total_correct / row.total_questions) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return b.total_questions - a.total_questions;
    })
    .map((row, i) => ({ ...row, rank: i + 1 }))
    .slice(0, limit);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }
    const academy_code = body.academy_code;
    if (!academy_code) {
      return jsonResponse({ success: false, error_code: 'SITE-020', error_message: '학원 코드가 필요합니다.' });
    }

    const academy = await findAcademyByCode(svc, academy_code);
    if (!academy) {
      return jsonResponse({ success: false, error_code: 'SITE-021', error_message: '학원을 찾을 수 없습니다.' });
    }

    const configs = await svc.entities.AcademySiteConfig.filter({ academy_id: academy.id });
    const config = configs && configs[0];
    if (!config || !config.published) {
      return jsonResponse({ success: false, error_code: 'SITE-022', error_message: '공개된 사이트가 아닙니다.' });
    }
    if (config.show_ranking === false) {
      return jsonResponse({ success: true, data: { overall: [], levels: {}, has_data: false } });
    }

    const [results, students, classes] = await Promise.all([
      svc.entities.GameResult.filter({ academy_id: academy.id }, '-completed_at', 3000),
      svc.entities.StudentProfile.filter({ academy_id: academy.id }),
      svc.entities.AcademyClass.filter({ academy_id: academy.id }),
    ]);

    const studentMap = {};
    (students || []).forEach((s) => { studentMap[s.id] = s; });
    const classMap = {};
    (classes || []).forEach((c) => { classMap[c.id] = c; });

    const decorated = (results || []).map((r) => {
      const s = studentMap[r.student_id] || {};
      const cls = classMap[s.class_id] || {};
      return {
        ...r,
        student_name: s.student_name || '',
        student_number: s.student_number || '',
        class_name: cls.class_name || '',
        level_group: levelGroupOf(cls.class_name),
      };
    });

    const toPublic = (row) => ({
      rank: row.rank,
      student_name: maskName(row.student_name),
      class_name: row.class_name,
      accuracy: row.accuracy,
      total_plays: row.total_plays,
      total_questions: row.total_questions,
      total_score: row.total_score,
      total_time: row.total_time,
    });

    // 학원 전체
    const overall = buildBoard(decorated).map((row) => {
      const s = (students || []).find((x) => x.id === row.student_id) || {};
      const cls = classMap[s.class_id] || {};
      return toPublic({ ...row, student_name: s.student_name, class_name: cls.class_name });
    });

    // 레벨(반 이름 기준)별
    const levels = {};
    LEVEL_GROUPS.forEach((group) => {
      const subset = decorated.filter((r) => r.level_group === group);
      levels[group] = buildBoard(subset).map((row) => {
        const s = (students || []).find((x) => x.id === row.student_id) || {};
        const cls = classMap[s.class_id] || {};
        return toPublic({ ...row, student_name: s.student_name, class_name: cls.class_name });
      });
    });

    return jsonResponse({
      success: true,
      data: {
        overall,
        levels,
        total_students: (students || []).length,
        total_sessions: (results || []).length,
        has_data: overall.length > 0,
        updated_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    return jsonResponse({ success: false, error_code: 'SITE-025', error_message: error.message }, { status: 500 });
  }
}
