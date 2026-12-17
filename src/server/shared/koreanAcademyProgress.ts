/**
 * koreanAcademyProgress (shared) — 학원 하나의 코리언클릭 국제교육원 운영 현황
 *
 * 원장 통합관리(korean_listAcademyProgress)와 본사 직영 운영 화면(korean_hqProgress)이
 * 같은 계산을 쓰도록 한 곳에 둔다.
 *
 * 2026-12-17 확장 — 새 수업 방식(주 1회 40분 수업 · 주 3회 예습·복습)에 맞춰
 *  · 반(초급/중급) 배정·국적      ← KoreanLearner
 *  · 이번 주 3회/60분 달성·🔴 미달성 ← KoreanStudyLog
 *  · 학생증·수료증 발급번호        ← KoreanDocument
 * 를 학생 줄에 함께 붙인다. (기존 카드 진행·게임 점수는 그대로)
 */
import { KOREAN_STAGES, koreanCourseStats } from '../../data/koreanCourse.js';
import { summarizeStudent, KOREAN_STAGE_IDS } from '../../lib/koreanProgressStore.js';
import { getKoreanUnit, koreanCurriculum } from '../../data/koreanWebzine.js';
import { recommendHomework } from '../../lib/koreanHomework.js';
import { weeklyStats, weekStart, dayKey } from '../../lib/koreanStudy.js';

export type WeekLog = {
  date: string;
  kind: string;
  unit_id?: string;
  stage_id?: string;
  minutes?: number;
  check_score?: number;
  last_at?: string | null;
};

function logsThisWeek(logs: WeekLog[], now = new Date()): WeekLog[] {
  const from = dayKey(weekStart(now));
  const to = dayKey(now);
  return (logs || []).filter((l) => String(l.date || '') >= from && String(l.date || '') <= to);
}

/**
 * 이번 주 숙제 3종 상태 — 학생 화면의 [이번 주 내 맞춤 숙제]와 같은 규칙을 서버에서 다시 센다.
 *   ① 약점 영역 연습 3문제  → KoreanStudyLog kind 'drill'
 *   ② 웹진 단원 다시 읽기   → kind 'prep' | 'review' (그 단원)
 *   ③ 게임 다시 도전 80점   → kind 'game' (그 단계, 80점 이상) 또는 수업 대결방 'battle'
 */
function homeworkStatusFor(learner: any, progressRows: any[], weekLogs: WeekLog[]) {
  const level = learner?.level === 'intermediate' ? 'intermediate' : 'beginner';
  const domains = learner?.by_section && typeof learner.by_section === 'object' ? learner.by_section : {};
  const weak = Object.keys(domains)
    .filter((k) => Number(domains[k]?.total) > 0)
    .sort((a, b) => Number(domains[a]?.score ?? 100) - Number(domains[b]?.score ?? 100))
    .slice(0, 2);
  const games: Record<string, { best: number; plays: number }> = {};
  for (const row of progressRows || []) {
    const id = row?.stage_id;
    if (!id) continue;
    games[id] = {
      best: Math.max(Number(games[id]?.best) || 0, Number(row.game_best) || 0),
      plays: (Number(games[id]?.plays) || 0) + (Number(row.game_plays) || 0),
    };
  }
  let tasks: any[] = [];
  try {
    tasks = recommendHomework({ enrollment: { level, domains, weak }, study: { games, mistakes: {} } });
  } catch (e) {
    tasks = [];
  }

  const items = tasks.map((task: any) => {
    if (task.kind === 'drill') {
      const hit = weekLogs.find((l) => l.kind === 'drill' && l.stage_id === task.domain);
      return { id: task.id, kind: 'drill', title: task.title, done: !!hit, at: hit?.last_at || null, score: Number(hit?.check_score) || 0 };
    }
    if (task.kind === 'unit') {
      const hit = weekLogs.find((l) => (l.kind === 'prep' || l.kind === 'review') && l.unit_id === task.unitId);
      const unit = getKoreanUnit(task.unitId);
      return {
        id: task.id,
        kind: 'unit',
        title: unit ? `📖 웹진 「${unit.title}」 다시 읽기` : task.title,
        done: !!hit,
        at: hit?.last_at || null,
        score: Number(hit?.check_score) || 0,
      };
    }
    const gameHit = weekLogs.find((l) => l.kind === 'game' && l.stage_id === task.stageId && Number(l.check_score) >= 80);
    const battleHit = weekLogs.find((l) => l.kind === 'battle');
    const hit = gameHit || battleHit;
    return { id: task.id, kind: 'game', title: task.title, done: !!hit, at: hit?.last_at || null, score: Number(hit?.check_score) || 0 };
  });

  // 웹진 예습(이해 확인 3문제) — 이번 주에 통과한 단원
  const prepLogs = weekLogs.filter((l) => l.kind === 'prep' && l.unit_id);
  const prepScore = prepLogs.reduce((m, l) => Math.max(m, Number(l.check_score) || 0), 0);
  const prepHit = prepLogs.find((l) => Number(l.check_score) >= 60) || prepLogs[0] || null;
  const prepUnit = prepHit?.unit_id ? getKoreanUnit(prepHit.unit_id) : null;
  const doneTasks = items.filter((i: any) => i.done).length;

  const recent = [...(weekLogs || [])]
    .sort((a, b) => String(b.last_at || b.date).localeCompare(String(a.last_at || a.date)))
    .slice(0, 5)
    .map((l) => {
      const unit = l.unit_id ? getKoreanUnit(l.unit_id) : null;
      const label = l.kind === 'game' || l.kind === 'drill'
        ? (l.kind === 'game' ? '게임' : '약점 연습')
        : l.kind === 'battle' ? '수업 대결'
          : l.kind === 'review' ? '단원 복습' : '웹진 예습';
      return {
        date: l.date,
        kind: l.kind,
        label,
        title: unit ? unit.title : (l.stage_id || ''),
        minutes: Number(l.minutes) || 0,
        score: Number(l.check_score) || 0,
      };
    });

  return {
    prep: {
      done: !!prepHit && Number(prepHit.check_score) >= 60,
      any: !!prepHit,
      unit_id: prepHit?.unit_id || '',
      unit_title: prepUnit?.title || '',
      score: prepScore,
      at: prepHit?.last_at || null,
    },
    tasks: { done: doneTasks, total: items.length || 3, items },
    recent,
  };
}

/**
 * 카드형 웹진 10단계(초보 1~5 · 중급 1~5) 진도 — 학생 한 명의 기록에서 바로 센다.
 *  · 원장·본사 화면이 "어느 단계까지 마쳤는지"를 칸으로 보여 주기 위한 값.
 *  · done 은 웹진 이해 확인(3문제)을 통과한 단원 id 입니다. (kind 'prep' | 'review')
 */
function webzineFor(logs: any, level: string) {
  const done: Record<string, any> = {};
  for (const log of logs || []) {
    if (log?.kind !== 'prep' && log?.kind !== 'review') continue;
    const id = String(log.unit_id || '');
    if (!id) continue;
    const prev = done[id];
    const at = log.last_at || log.created_date || log.date || null;
    done[id] = { at: prev?.at || at, score: Math.max(Number(prev?.score) || 0, Number(log.check_score) || 0) };
  }
  const own = level === 'intermediate' ? 'intermediate' : 'beginner';
  const steps = koreanCurriculum().map((step) => ({
    id: step.id,
    step: step.step,
    level: step.level,
    title: step.title,
    done: !!done[step.id],
    at: done[step.id]?.at || null,
  }));
  const ownSteps = steps.filter((s) => s.level === own);
  const otherSteps = steps.filter((s) => s.level !== own);
  const current = ownSteps.find((s) => !s.done) || otherSteps.find((s) => !s.done) || null;
  return {
    steps,
    done_count: steps.filter((s) => s.done).length,
    total: steps.length,
    by_level: {
      beginner: { done: steps.filter((s) => s.level === 'beginner' && s.done).length, total: 5 },
      intermediate: { done: steps.filter((s) => s.level === 'intermediate' && s.done).length, total: 5 },
    },
    current_id: current?.id || '',
    current_step: current?.step || '',
    current_title: current?.title || '',
    last_at: Object.values(done).reduce((latest: any, row: any) => (!latest || String(row?.at) > String(latest) ? row?.at : latest), null),
  };
}

function latestOf(rows) {
  return rows.reduce((latest, r) => {
    const at = r.last_at || r.updated_date || null;
    if (!at) return latest;
    return !latest || String(at) > String(latest) ? at : latest;
  }, null);
}

function buildStudyFor(logs) {
  const events = [];
  const units = {};
  for (const log of logs || []) {
    events.push({
      date: log.date,
      minutes: Number(log.minutes) || 0,
      kind: log.kind,
      unit_id: log.unit_id || '',
      stage_id: log.stage_id || '',
    });
    if ((log.kind === 'prep' || log.kind === 'review') && log.unit_id) {
      const prev = units[log.unit_id] || { prep_at: null, check_score: 0, minutes: 0 };
      units[log.unit_id] = {
        prep_at: prev.prep_at || log.last_at || log.created_date || null,
        check_score: Math.max(prev.check_score, Number(log.check_score) || 0),
        minutes: prev.minutes + (Number(log.minutes) || 0),
      };
    }
  }
  return { events, units, games: {} };
}

export async function buildAcademyProgress(svc, academy_id) {
  const [students, rows, classes, learners, logs, documents, videoRows] = await Promise.all([
    svc.entities.StudentProfile.filter({ academy_id }),
    svc.entities.KoreanProgress.filter({ academy_id }),
    svc.entities.AcademyClass.filter({ academy_id }),
    svc.entities.KoreanLearner.filter({ academy_id }),
    svc.entities.KoreanStudyLog.filter({ academy_id }),
    svc.entities.KoreanDocument.filter({ academy_id }),
    svc.entities.KoreanVideo.filter({ academy_id }),
  ]);

  const classById = {};
  for (const cls of classes || []) classById[cls.id] = cls;

  const byStudent = {};
  for (const row of rows || []) {
    if (!byStudent[row.student_id]) byStudent[row.student_id] = [];
    byStudent[row.student_id].push(row);
  }

  const learnerById = {};
  for (const row of learners || []) learnerById[row.student_id] = row;

  const logsByStudent = {};
  for (const row of logs || []) {
    if (!logsByStudent[row.student_id]) logsByStudent[row.student_id] = [];
    logsByStudent[row.student_id].push(row);
  }

  const docByStudent = {};
  for (const row of documents || []) {
    if (!docByStudent[row.student_id]) docByStudent[row.student_id] = {};
    if (row.kind === 'card') docByStudent[row.student_id].card = row.number;
    if (row.kind === 'certificate') docByStudent[row.student_id].certificate = row.number;
  }

  const profileById = {};
  for (const s of students || []) profileById[s.id] = s;

  function extrasFor(student_id, known, progressRows = []) {
    const learner = learnerById[student_id] || null;
    const ownLogs = logsByStudent[student_id] || [];
    const study = buildStudyFor(ownLogs);
    const week = weeklyStats(study, new Date());
    const weekLogs = logsThisWeek(ownLogs);
    const homework = homeworkStatusFor(learner, progressRows, weekLogs);
    const docs = docByStudent[student_id] || {};
    const tracked = !!learner || ownLogs.length > 0 || known > 0;
    return {
      level: learner?.level || '',
      level_label: learner?.level === 'intermediate' ? '중급반' : learner?.level === 'beginner' ? '초급반' : '',
      level_score: Number(learner?.level_score) || 0,
      nationality: learner?.nationality || '',
      joined_at: learner?.joined_at || null,
      study_minutes: week.totalMinutes,
      homework,
      // '하나 쌤' 아바타 말하기 — 이번 주(월~일)에 kind 'speak' 기록이 있으면 완료 (주 1회)
      avatar: (() => {
        const speak = weekLogs.filter((l) => l.kind === 'speak');
        const minutes = speak.reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);
        const last = speak.length ? speak[speak.length - 1] : null;
        return { done: speak.length > 0, sessions: speak.length, minutes, at: last?.last_at || last?.date || null, mode: last?.mode || '' };
      })(),
      week: {
        achievedDays: week.achievedDays,
        goalDays: week.goalDays,
        totalMinutes: week.totalMinutes,
        goalMinutes: week.goalMinutes,
        metDays: week.metDays,
        metMinutes: week.metMinutes,
        red: week.red,
        days: week.days.map((d) => ({ key: d.key, label: d.label, minutes: d.minutes, achieved: d.achieved })),
      },
      tracked,
      status: tracked ? (week.red ? 'red' : 'ok') : 'untracked',
      card_no: docs.card || '',
      cert_no: docs.certificate || '',
      webzine: webzineFor(ownLogs, learner?.level || ''),
    };
  }

  const list = (students || [])
    .filter((s) => (s.status || 'ACTIVE') !== 'INACTIVE')
    .map((s) => {
      const own = byStudent[s.id] || [];
      const sum = summarizeStudent(own);
      const gameBest = own.reduce((max, r) => Math.max(max, Number(r.game_best) || 0), 0);
      const gamePlays = own.reduce((sum2, r) => sum2 + (Number(r.game_plays) || 0), 0);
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
        last_at: latestOf(own) || latestOf(logsByStudent[s.id] || []),
        ...extrasFor(s.id, sum.known, own),
      };
    })
    .sort((a, b) => (b.status === 'red' ? 1 : 0) - (a.status === 'red' ? 1 : 0) || b.percent - a.percent)
    ;

  // 로그인 없이 이름만 넣고 배운 학습자(게스트) — 학생 명단에 없지만 이력은 그대로 보여 준다
  const guestRows = Object.keys({ ...byStudent, ...logsByStudent, ...learnerById })
    .filter((sid) => !profileById[sid])
    .map((sid) => {
      const own = byStudent[sid] || [];
      const sum = summarizeStudent(own);
      const named = own.find((r) => r.learner_name);
      const learner = learnerById[sid];
      return {
        kind: 'learner',
        student_id: sid,
        student_name: named?.learner_name || learner?.learner_name || '게스트 학습자',
        student_number: '',
        class_name: learner?.level === 'intermediate' ? '중급반' : learner?.level === 'beginner' ? '초급반' : '게스트',
        known: sum.known,
        total: sum.total,
        percent: sum.percent,
        by_stage: sum.by_stage,
        game_best: own.reduce((max, r) => Math.max(max, Number(r.game_best) || 0), 0),
        game_plays: own.reduce((sum2, r) => sum2 + (Number(r.game_plays) || 0), 0),
        last_at: latestOf(own) || latestOf(logsByStudent[sid] || []),
        ...extrasFor(sid, sum.known, own),
      };
    })
    .sort((a, b) => (b.status === 'red' ? 1 : 0) - (a.status === 'red' ? 1 : 0) || b.percent - a.percent);

  list.push(...guestRows);

  const videos = (videoRows || [])
    .map((row) => ({
      name: row.learner_name || '',
      level: row.level || '',
      mode: row.mode === 'after' ? 'after' : 'before',
      consent: !!row.consent,
      consent_at: row.consent_at || null,
      duration_sec: Number(row.duration_sec) || 0,
      storage: row.storage || 'local',
      drive_status: row.drive_status || '',
      created_at: row.created_at || row.created_date || null,
    }))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  const totalCards = list.length ? list[0].total : koreanCourseStats().total;
  const knownSum = list.reduce((sum, s) => sum + s.known, 0);
  const tracked = list.filter((s) => s.tracked);
  const redCount = tracked.filter((s) => s.status === 'red').length;
  const homeworkDone = list.filter((s: any) => s.homework?.prep?.done && s.homework?.tasks?.done >= s.homework?.tasks?.total && !s.week?.red).length;
  /* 40명 1년 실증 성과 리포트 — 원장·본사 화면이 그대로 인쇄/PDF 로 쓰는 숫자 (2026-12-18) */
  const curriculum = koreanCurriculum();
  const stepRows = curriculum.map((step) => {
    const done = list.filter((s: any) => (s.webzine?.steps || []).some((x: any) => x.id === step.id && x.done)).length;
    return { id: step.id, step: step.step, level: step.level, done, percent: list.length ? Math.round((done / list.length) * 100) : 0 };
  });
  const withIntake = list.filter((s: any) => Number(s.level_score) > 0);
  const withGame = list.filter((s: any) => Number(s.game_best) > 0);
  const avgOf = (rows: any[], pick: (s: any) => number) => (rows.length ? Math.round(rows.reduce((sum, s) => sum + pick(s), 0) / rows.length) : 0);
  const intakeAvg = avgOf(withIntake, (s) => Number(s.level_score) || 0);
  const gameAvg = avgOf(withGame, (s) => Number(s.game_best) || 0);
  const proof = {
    target: 40,
    students: list.length,
    tracked: list.filter((s: any) => s.tracked).length,
    weekly: {
      met: redCount === 0 ? tracked.length : tracked.length - redCount,
      rate: tracked.length ? Math.round(((tracked.length - redCount) / tracked.length) * 100) : 0,
    },
    avatar: {
      done: list.filter((s: any) => s.avatar?.done).length,
      rate: list.length ? Math.round((list.filter((s: any) => s.avatar?.done).length / list.length) * 100) : 0,
    },
    intake_avg: intakeAvg,
    game_avg: gameAvg,
    delta: gameAvg - intakeAvg,
    steps: stepRows,
    generated_at: new Date().toISOString(),
  };

  return {
    course_id: 'korean-beginner-6',
    stage_ids: KOREAN_STAGE_IDS,
    stages: KOREAN_STAGES.map((s) => ({ id: s.id, no: s.no, emoji: s.emoji, title: s.title, subtitle: s.subtitle, cards: s.items.length })),
    proof,
    students: list,
    videos,
    summary: {
      students: list.length,
      active_students: list.filter((s) => s.known > 0 || s.study_minutes > 0).length,
      known: knownSum,
      total: totalCards * Math.max(1, list.length),
      percent: list.length && totalCards ? Math.round((knownSum / (totalCards * list.length)) * 100) : 0,
      tracked: tracked.length,
      red_students: redCount,
      met_students: tracked.length - redCount,
      homework_done: homeworkDone,
      homework_incomplete: Math.max(0, list.length - homeworkDone),
      avg_minutes: tracked.length ? Math.round(tracked.reduce((sum, s) => sum + s.study_minutes, 0) / tracked.length) : 0,
      cards_issued: tracked.filter((s) => s.card_no).length,
    },
  };
}
