/**
 * koreanAcademyProgress (shared) — 학원 하나의 왕초보 한국어 6단계 진행을 학생별로 모아 준다.
 *
 * 원장 통합관리(korean_listAcademyProgress)와 본사 직영 운영 화면(korean_hqProgress)이
 * 같은 계산을 쓰도록 한 곳에 둔다.
 */
import { KOREAN_STAGES, koreanCourseStats } from '../../data/koreanCourse.js';
import { summarizeStudent, KOREAN_STAGE_IDS } from '../../lib/koreanProgressStore.js';

export async function buildAcademyProgress(svc, academy_id) {
  const [students, rows, classes] = await Promise.all([
    svc.entities.StudentProfile.filter({ academy_id }),
    svc.entities.KoreanProgress.filter({ academy_id }),
    svc.entities.AcademyClass.filter({ academy_id }),
  ]);

  const classById = {};
  for (const cls of classes || []) classById[cls.id] = cls;

  const byStudent = {};
  for (const row of rows || []) {
    if (!byStudent[row.student_id]) byStudent[row.student_id] = [];
    byStudent[row.student_id].push(row);
  }

  const profileById = {};
  for (const s of students || []) profileById[s.id] = s;

  const list = (students || [])
    .filter((s) => (s.status || 'ACTIVE') !== 'INACTIVE')
    .map((s) => {
      const own = byStudent[s.id] || [];
      const sum = summarizeStudent(own);
      const gameBest = own.reduce((max, r) => Math.max(max, Number(r.game_best) || 0), 0);
      const gamePlays = own.reduce((sum2, r) => sum2 + (Number(r.game_plays) || 0), 0);
      const lastAt = own.reduce((latest, r) => {
        const at = r.last_at || r.updated_date || null;
        if (!at) return latest;
        return !latest || String(at) > String(latest) ? at : latest;
      }, null);
      return {
        kind: 'student',
        student_id: s.id,
        student_name: s.student_name,
        student_number: s.student_number || '',
        class_name: classById[s.class_id]?.class_name || '',
        known: sum.known,
        total: sum.total,
        percent: sum.percent,
        by_stage: sum.by_stage,
        game_best: gameBest,
        game_plays: gamePlays,
        last_at: lastAt,
      };
    })
    .sort((a, b) => b.percent - a.percent || String(a.student_name).localeCompare(String(b.student_name)));

  // 로그인 없이 이름만 넣고 배운 학습자(게스트) — 학생 명단에 없지만 이력은 그대로 보여 준다
  const guestRows = Object.keys(byStudent)
    .filter((sid) => !profileById[sid])
    .map((sid) => {
      const own = byStudent[sid];
      const sum = summarizeStudent(own);
      const named = own.find((r) => r.learner_name);
      const lastAt = own.reduce((latest, r) => {
        const at = r.last_at || r.updated_date || null;
        if (!at) return latest;
        return !latest || String(at) > String(latest) ? at : latest;
      }, null);
      return {
        kind: 'learner',
        student_id: sid,
        student_name: named?.learner_name || '게스트 학습자',
        student_number: '',
        class_name: '게스트',
        known: sum.known,
        total: sum.total,
        percent: sum.percent,
        by_stage: sum.by_stage,
        game_best: own.reduce((max, r) => Math.max(max, Number(r.game_best) || 0), 0),
        game_plays: own.reduce((sum2, r) => sum2 + (Number(r.game_plays) || 0), 0),
        last_at: lastAt,
      };
    })
    .sort((a, b) => b.percent - a.percent);
  list.push(...guestRows);

  const totalCards = list.length ? list[0].total : koreanCourseStats().total;
  const knownSum = list.reduce((sum, s) => sum + s.known, 0);
  return {
    course_id: 'korean-beginner-6',
    stage_ids: KOREAN_STAGE_IDS,
    stages: KOREAN_STAGES.map((s) => ({ id: s.id, no: s.no, emoji: s.emoji, title: s.title, subtitle: s.subtitle, cards: s.items.length })),
    students: list,
    summary: {
      students: list.length,
      active_students: list.filter((s) => s.known > 0).length,
      known: knownSum,
      total: totalCards * Math.max(1, list.length),
      percent: list.length && totalCards ? Math.round((knownSum / (totalCards * list.length)) * 100) : 0,
    },
  };
}
