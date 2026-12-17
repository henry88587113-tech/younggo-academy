import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import { rankingScore } from '../../../lib/koreanStudy.js';

/**
 * korean_ranking — 코리언클릭 국제교육원 학원 랭킹 (공개)
 *
 * 점수 = 웹진 이해 확인(최대 40) + 게임 최고점 합(최대 60).
 * 학생 화면(#/a/{code}/korean → 내 기록)과 학원 홈 랭킹이 같은 계산을 쓴다.
 * 개인정보를 최소로: 이름과 점수만 돌려준다(연락처·국적 등은 내보내지 않는다).
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const code = String(body?.academy_code || 'koreanclick').trim();

    const academies = await svc.entities.Academy.filter({ academy_code: code });
    const academy = (academies || [])[0];
    if (!academy) return jsonResponse({ success: true, data: { rows: [] } });

    const [learners, logs, progress] = await Promise.all([
      svc.entities.KoreanLearner.filter({ academy_id: academy.id }),
      svc.entities.KoreanStudyLog.filter({ academy_id: academy.id }),
      svc.entities.KoreanProgress.filter({ academy_id: academy.id }),
    ]);

    const byStudent = {};
    const ensure = (sid, name, level) => {
      if (!byStudent[sid]) byStudent[sid] = { sid, name: name || '', level: level || 'beginner', events: [], units: {}, games: {} };
      if (name) byStudent[sid].name = name;
      if (level) byStudent[sid].level = level;
      return byStudent[sid];
    };

    for (const row of learners || []) ensure(row.student_id, row.learner_name, row.level);

    for (const log of logs || []) {
      const bucket = ensure(log.student_id, log.learner_name, log.level);
      bucket.events.push({
        date: log.date,
        minutes: Number(log.minutes) || 0,
        kind: log.kind,
        unit_id: log.unit_id || '',
        stage_id: log.stage_id || '',
      });
      if ((log.kind === 'prep' || log.kind === 'review') && log.unit_id) {
        const prev = bucket.units[log.unit_id] || { prep_at: null, check_score: 0, minutes: 0 };
        bucket.units[log.unit_id] = {
          prep_at: prev.prep_at || log.last_at || log.created_date,
          check_score: Math.max(prev.check_score, Number(log.check_score) || 0),
          minutes: prev.minutes + (Number(log.minutes) || 0),
        };
      }
      // 수업 대결방(battle) — 단원별 최고 점수를 랭킹에 반영한다(최대 10점)
      if (log.kind === 'battle' && log.unit_id) {
        if (!bucket.battles) bucket.battles = {};
        const prev = bucket.battles[log.unit_id] || { best: 0, plays: 0 };
        bucket.battles[log.unit_id] = {
          best: Math.max(prev.best, Number(log.check_score) || 0),
          plays: prev.plays + 1,
        };
      }
      if (log.kind === 'game' && log.stage_id) {
        const prev = bucket.games[log.stage_id] || { best: 0, plays: 0 };
        bucket.games[log.stage_id] = {
          best: Math.max(prev.best, Number(log.check_score) || 0),
          plays: prev.plays + 1,
        };
      }
    }

    // 게임만 하고 웹진 기록이 없는 학생(기존 KoreanProgress)도 랭킹에 넣는다
    for (const row of progress || []) {
      const bucket = ensure(row.student_id, row.learner_name, '');
      const stageId = row.stage_id;
      if (!stageId) continue;
      const prev = bucket.games[stageId] || { best: 0, plays: 0 };
      bucket.games[stageId] = {
        best: Math.max(prev.best, Number(row.game_best) || 0),
        plays: prev.plays + (Number(row.game_plays) || 0),
      };
    }

    const seen = new Set();
    const rows = Object.values(byStudent)
      .filter((b) => {
        const name = String(b.name || '').trim();
        if (!name || seen.has(name.toLowerCase())) return false;
        seen.add(name.toLowerCase());
        return true;
      })
      .map((b) => ({
        name: String(b.name).slice(0, 20),
        level: b.level || 'beginner',
        points: rankingScore({ events: b.events, units: b.units, games: b.games, battles: b.battles || {} }, { level: b.level || 'beginner' }),
      }))
      .filter((row) => row.points > 0)
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
      .slice(0, 20);

    return jsonResponse({ success: true, data: { rows } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-032', error.message), { status: 500 });
  }
}
