/**
 * koreanHomework.js — 약점 기반 '이번 주 내 맞춤 숙제'
 *
 * 성헌님 확정(2026-12-17 추가)
 *  · 입학진단 5영역 점수 + 게임 오답노트에서 **가장 약한 영역**을 자동으로 찾아
 *    이번 주 숙제 3개(영역 연습 · 웹진 단원 복습 · 게임 재도전)를 자동 배정한다.
 *  · 숙제는 주(월요일 시작)마다 새로 배정되고, 완료 여부가 기록에 남는다.
 *
 * 저장: playon_korean_homework_v1 = { [academyCode]: { [weekKey]: { tasks: {id:{done_at,score}}, assigned_at } } }
 */
import { KOREAN_DOMAINS } from '../data/koreanLevelTest.js';
import { getKoreanUnit } from '../data/koreanWebzine.js';
import { unitProgress, weekStart, dayKey } from './koreanStudy.js';

const HW_KEY = 'playon_korean_homework_v1';

/* ------------------------------------------------------------------ */
/* 영역 연습 문제 (각 3문제)                                          */
/* ------------------------------------------------------------------ */

export const DOMAIN_DRILLS = {
  tense: [
    { id: 't1', q: '"먹다" 의 과거형은?', options: ['먹었어요', '먹어요', '먹을 거예요', '먹다'], answer: 0, why: '-었어요 → 먹었어요 (ate).' },
    { id: 't2', q: '"가다" 의 미래형은?', options: ['갈 거예요', '갔어요', '가요', '가다'], answer: 0, why: '-ㄹ 거예요 → 갈 거예요 (will go).' },
    { id: 't3', q: '"보다" 의 과거형은?', options: ['봤어요', '봐요', '볼 거예요', '보다'], answer: 0, why: 'ㅗ 뒤에는 -았어요 → 봤어요 (saw).' },
  ],
  question: [
    { id: 'q1', q: '"가요" 의 부정문은?', options: ['안 가요', '가요 안', '못 가요?', '가요요'], answer: 0, why: '짧은 부정은 동사 앞에 "안" — 안 가요.' },
    { id: 'q2', q: '"밥을 먹어요" 를 질문으로 바꾸면?', options: ['밥을 먹어요?', '밥을 먹어요요?', '밥을 먹었어요?', '밥이 먹어요?'], answer: 0, why: '말 끝만 올려 "밥을 먹어요?" — 현재 질문입니다.' },
    { id: 'q3', q: '"학교에 가요" 의 부정문은?', options: ['학교에 안 가요', '학교에 가요 안', '학교를 안 가요', '학교에 못 가요?'], answer: 0, why: '동사 앞에 "안" — 학교에 안 가요.' },
  ],
  order: [
    { id: 'o1', q: '바른 순서는? (저는 / 한국어를 / 공부해요)', options: ['저는 한국어를 공부해요.', '한국어를 저는 공부해요요.', '공부해요 저는 한국어를.', '저는 공부해요 한국어를.'], answer: 0, why: '주어 + 목적어 + 서술어 순서입니다.' },
    { id: 'o2', q: '바른 순서는? (어제 / 친구를 / 만났어요)', options: ['어제 친구를 만났어요.', '친구를 어제 만났어요요.', '만났어요 어제 친구를.', '어제 만났어요 친구를.'], answer: 0, why: '시간 + 목적어 + 서술어가 자연스럽습니다.' },
    { id: 'o3', q: '바른 순서는? (내일 / 학교에 / 갈 거예요)', options: ['내일 학교에 갈 거예요.', '학교에 내일 갈 거예요요.', '갈 거예요 내일 학교에.', '내일 갈 거예요 학교에.'], answer: 0, why: '시간 + 장소 + 서술어 순서입니다.' },
  ],
  phrase: [
    { id: 'p1', q: '"얼마예요?" 의 뜻은?', options: ['How much is it?', 'Where is it?', 'What time is it?', 'Who is it?'], answer: 0, why: '가게에서 값을 물을 때 씁니다.' },
    { id: 'p2', q: '"만나서 반가워요" 는 언제?', options: ['처음 만났을 때', '헤어질 때', '고마울 때', '화날 때'], answer: 0, why: 'Nice to meet you.' },
    { id: 'p3', q: '"잠시만요" 의 뜻은?', options: ['Just a moment, please.', 'Good night.', 'I am hungry.', 'See you.'], answer: 0, why: '잠시만요 = one moment, please.' },
  ],
  reaction: [
    { id: 'r1', q: '친구: "주말에 뭐 했어요?" — 알맞은 대답?', options: ['친구를 만났어요.', '친구를 만나요.', '친구를 만날 거예요.', '친구를 만나고 있어요.'], answer: 0, why: '과거 질문에는 과거로 답합니다.' },
    { id: 'r2', q: '선생님: "이름이 뭐예요?" — 알맞은 대답?', options: ['제 이름은 리나예요.', '제 이름은 리나 좋아해요.', '이름이 없어요.', '네, 이름이에요.'], answer: 0, why: '제 이름은 ___이에요/예요.' },
    { id: 'r3', q: '친구: "한국어 어때요?" — 알맞은 대답?', options: ['재미있어요.', '재미있어요?', '한국어예요.', '네, 어때요.'], answer: 0, why: '재미있어요 = It is fun.' },
  ],
};

/* ------------------------------------------------------------------ */
/* 숙제 추천                                                           */
/* ------------------------------------------------------------------ */

function unitForDomain(domain, level) {
  // 초보 1~5 · 중급 1~5 — 약점 영역이 실제로 나오는 단계로 보낸다 (2026-12-18 10단계 개편)
  const map = level === 'intermediate'
    ? { tense: 'i1', question: 'i3', order: 'i1', phrase: 'i2', reaction: 'i3' }
    : { tense: 'b4', question: 'b5', order: 'b2', phrase: 'b2', reaction: 'b3' };
  return map[domain] || (level === 'intermediate' ? 'i1' : 'b1');
}

function stageForWeakness(study) {
  const games = study?.games || {};
  const stages = ['hangul', 'numbers', 'days-time', 'colors', 'words', 'verbs'];
  const scored = stages.map((id) => ({ id, best: Number(games[id]?.best) || 0, plays: Number(games[id]?.plays) || 0 }));
  const played = scored.filter((s) => s.plays > 0);
  if (played.length) return played.sort((a, b) => a.best - b.best)[0].id;
  const mistakes = study?.mistakes || {};
  const top = Object.entries(mistakes).sort((a, b) => (b[1]?.length || 0) - (a[1]?.length || 0))[0];
  return top?.[0] || 'verbs';
}

/** 이번 주 숙제 3개를 만든다 (결정적 — 같은 주·같은 점수면 같은 숙제) */
export function recommendHomework(profile) {
  const level = profile?.enrollment?.level || 'beginner';
  const domains = profile?.enrollment?.domains || {};
  const exhausted = KOREAN_DOMAINS
    .map((d) => ({ id: d.id, label: d.label, emoji: d.emoji, score: Number(domains[d.id]?.score ?? 100), total: Number(domains[d.id]?.total || 0) }))
    .filter((d) => d.total > 0)
    .sort((a, b) => a.score - b.score);
  const weak = (profile?.enrollment?.weak || []).slice(0, 2);
  const targets = (weak.length ? weak : exhausted.slice(0, 1).map((d) => d.id)).slice(0, 2);
  const primary = targets[0] || 'tense';

  const drillDomain = KOREAN_DOMAINS.find((d) => d.id === primary) || KOREAN_DOMAINS[0];
  const unitId = unitForDomain(primary, level);
  const unit = getKoreanUnit(unitId);
  const stageId = stageForWeakness(profile?.study);

  return [
    {
      id: `drill-${drillDomain.id}`,
      kind: 'drill',
      domain: drillDomain.id,
      title: `${drillDomain.emoji} ${drillDomain.label} 3문제`,
      desc: `${drillDomain.desc} — 약점 영역을 짧게 잡습니다.`,
      cta: '연습 시작',
      questions: DOMAIN_DRILLS[drillDomain.id] || [],
    },
    {
      id: `unit-${unitId}`,
      kind: 'unit',
      unitId,
      title: `📖 웹진 ${unit ? unit.title : '단원'} 다시 읽기`,
      desc: '이해 확인 3문제까지 다시 통과하면 완료됩니다.',
      cta: '웹진 열기',
    },
    {
      id: `game-${stageId}`,
      kind: 'game',
      stageId,
      target: 80,
      title: '🎮 게임 다시 도전 · 80점',
      desc: '틀린 카드가 나온 단원입니다. 80점을 넘으면 완료.',
      cta: '게임 시작',
    },
  ];
}

/* ------------------------------------------------------------------ */
/* 저장                                                                */
/* ------------------------------------------------------------------ */

function readAll() {
  try {
    const raw = localStorage.getItem(HW_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

function writeAll(value) {
  try { localStorage.setItem(HW_KEY, JSON.stringify(value)); } catch { /* noop */ }
}

export function weekKeyOf(date = new Date()) {
  return dayKey(weekStart(date));
}

export function loadHomeworkState(academyCode = 'koreanclick') {
  const all = readAll();
  const weekKey = weekKeyOf();
  const bucket = all[String(academyCode)] || {};
  return { weekKey, tasks: (bucket[weekKey]?.tasks) || {}, assigned_at: bucket[weekKey]?.assigned_at || null };
}

function saveHomeworkState(academyCode, state) {
  const all = readAll();
  const bucket = { ...(all[String(academyCode)] || {}) };
  bucket[state.weekKey] = { tasks: state.tasks, assigned_at: state.assigned_at || new Date().toISOString() };
  all[String(academyCode)] = bucket;
  writeAll(all);
  return state;
}

/** 이번 주 숙제 목록 + 완료 여부 (처음 열면 자동 배정) */
export function homeworkWithProgress(profile, academyCode = 'koreanclick') {
  const tasks = recommendHomework(profile);
  const state = loadHomeworkState(academyCode);
  const study = profile?.study || {};
  const events = Array.isArray(study.events) ? study.events : [];
  // 처음 연 주에 배정 시각을 남긴다 — 이 시각 뒤에 한 웹진 단원은 '이번 숙제'로 인정된다.
  let assignedAt = state.assigned_at;
  if (!assignedAt) {
    assignedAt = new Date().toISOString();
    saveHomeworkState(academyCode, { ...state, assigned_at: assignedAt });
  }
  const result = tasks.map((task) => {
    const row = state.tasks[task.id] || null;
    let done = !!row?.done_at;
    if (task.kind === 'unit') {
      const p = unitProgress(study, task.unitId);
      // 이번 주에 그 단원을 읽고 이해 확인 3문제를 통과했으면 바로 완료 —
      // 웹진에서 단원을 끝내는 순간 아래 맞춤 숙제 배지도 같이 바뀐다.
      const passedThisWeek = events.some((e) => e.kind === 'prep' && e.unit_id === task.unitId && String(e.date) >= state.weekKey);
      done = done || passedThisWeek
        || (!!p.done && (p.prep_at >= assignedAt || p.review_at >= assignedAt));
    }
    if (task.kind === 'game') {
      const best = Number(study.games?.[task.stageId]?.best) || 0;
      done = done || best >= (task.target || 80);
    }
    return { ...task, done, done_at: row?.done_at || null, score: row?.score || null };
  });
  return { weekKey: state.weekKey, tasks: result, assigned_at: assignedAt };
}

/** 영역 연습 완료 기록 */
export function completeDrill(academyCode, taskId, score) {
  const state = loadHomeworkState(academyCode);
  const tasks = { ...state.tasks, [taskId]: { done_at: new Date().toISOString(), score } };
  return saveHomeworkState(academyCode, { ...state, tasks });
}

export function markHomeworkDone(academyCode, taskId, score = null) {
  const state = loadHomeworkState(academyCode);
  const tasks = { ...state.tasks, [taskId]: { done_at: new Date().toISOString(), score } };
  return saveHomeworkState(academyCode, { ...state, tasks });
}
