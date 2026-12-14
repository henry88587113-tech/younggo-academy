/**
 * learningHistory (shared)
 * 학습이력 원장 공통 Validation 모듈.
 * academy_id는 항상 membership에서 도출하며, 요청 body의 academy_id는 무시한다.
 *
 * 에러 코드:
 *   LEARNING-001 STUDENT-NOT-FOUND
 *   LEARNING-002 CROSS-ACADEMY-DENIED
 *   LEARNING-003 SESSION-NOT-FOUND
 *   LEARNING-004 SESSION-MISMATCH
 *   LEARNING-005 RESULT-ALREADY-EXISTS
 *   LEARNING-006 INVALID-SESSION-STATUS
 *   LEARNING-007 QUESTION-NOT-FOUND
 *   LEARNING-008 INVALID-RESULT-DATA
 *   LEARNING-012 QUESTION-NOT-ASSIGNED-TO-SESSION (006-A)
 *   LEARNING-013 SESSION-QUESTION-MISMATCH (006-A)
 *   LEARNING-014 NO-PLAYABLE-QUESTIONS (006-A)
 *   LEARNING-015 SESSION-ASSIGNMENT-MISSING (006-B)
 *   LEARNING-016 SESSION-RESULT-MISMATCH (006-B)
 *   LEARNING-017 SESSION-RESULT-DUPLICATE (006-B)
 *   LEARNING-018 SESSION-GAME-RESULT-DUPLICATE (006-C)
 *   LEARNING-019 SESSION-GAME-RESULT-MISMATCH (006-C)
 *   LEARNING-020 SESSION-GAME-RESULT-AGGREGATE-MISMATCH (006-C)
 */
import { resolveAcademy, getJsonBody, fail } from './academyPeople.ts';
import { resolveStudentPlayContext } from './studentPlayAuth.ts';
import { normalizeForCompare, isAnswerAccepted as sharedIsAnswerAccepted } from '../../lib/answerCheck.js';
import { mergeCatalog, isGameEnabled } from './gameCatalog.ts';

export { resolveAcademy, getJsonBody, fail };

/**
 * LEARNING-001 / LEARNING-002
 * 학생 존재 + academy 일치 검증.
 */
export async function validateStudent(svc, student_id, academy_id) {
  if (!student_id) {
    return { error: fail('LEARNING-001', '학생 ID가 필요합니다.') };
  }
  let student;
  try {
    student = await svc.entities.StudentProfile.get(student_id);
  } catch (e) {
    return { error: fail('LEARNING-001', '학생을 찾을 수 없습니다.') };
  }
  if (!student) {
    return { error: fail('LEARNING-001', '학생을 찾을 수 없습니다.') };
  }
  if (student.academy_id !== academy_id) {
    return { error: fail('LEARNING-002', '다른 학원 학생에 대한 접근이 거부되었습니다.') };
  }
  return { student };
}

/**
 * LEARNING-003 / LEARNING-002
 * 세션 존재 + academy 일치 검증.
 */
export async function validateSession(svc, session_id, academy_id) {
  if (!session_id) {
    return { error: fail('LEARNING-003', '세션 ID가 필요합니다.') };
  }
  let session;
  try {
    session = await svc.entities.GameSession.get(session_id);
  } catch (e) {
    return { error: fail('LEARNING-003', '세션을 찾을 수 없습니다.') };
  }
  if (!session) {
    return { error: fail('LEARNING-003', '세션을 찾을 수 없습니다.') };
  }
  if (session.academy_id !== academy_id) {
    return { error: fail('LEARNING-002', '다른 학원 세션에 대한 접근이 거부되었습니다.') };
  }
  return { session };
}

/**
 * LEARNING-004
 * 세션의 student_id / academy_id / game_code 일치 검증.
 * mismatch가 있으면 fail 객체 반환, 정상이면 null 반환.
 */
export function assertSessionMatch(session, expected) {
  if (expected.student_id && session.student_id !== expected.student_id) {
    return fail('LEARNING-004', '세션의 학생 정보가 일치하지 않습니다.');
  }
  if (expected.academy_id && session.academy_id !== expected.academy_id) {
    return fail('LEARNING-004', '세션의 학원 정보가 일치하지 않습니다.');
  }
  if (expected.game_code && session.game_code !== expected.game_code) {
    return fail('LEARNING-004', '세션의 게임 코드가 일치하지 않습니다.');
  }
  return null;
}

/**
 * LEARNING-005
 * 동일 session_id에 대해 GameResult가 이미 존재하는지 확인.
 */
export async function checkDuplicateResult(svc, session_id) {
  const existing = await svc.entities.GameResult.filter({ session_id });
  if (existing && existing.length > 0) {
    return { error: fail('LEARNING-005', '이미 완료된 게임 결과가 존재합니다.') };
  }
  return { ok: true };
}

/**
 * LEARNING-018 / LEARNING-019 / LEARNING-020 (006-C)
 * session_id 기준 기존 GameResult 조회 (0건 / 1건 / 2건 이상).
 * checkDuplicateResult와 다르게 error를 반환하지 않고
 * finishGameSession이 상태를 판단할 수 있도록 결과 목록을 반환한다.
 */
export async function getExistingGameResults(svc, session_id) {
  const existing = await svc.entities.GameResult.filter({ session_id });
  return existing || [];
}

/**
 * LEARNING-006
 * 세션 상태가 완료 가능한 상태인지 확인.
 */
export function assertCompletable(session) {
  if (session.session_status === 'COMPLETED') {
    return fail('LEARNING-006', '이미 완료된 세션입니다.');
  }
  if (session.session_status === 'ABANDONED' || session.session_status === 'ERROR') {
    return fail('LEARNING-006', '완료할 수 없는 세션 상태입니다.');
  }
  return null;
}

/**
 * LEARNING-007
 * 문제 존재 확인. Archive되어도 기존 기록은 유지하므로
 * 여기서는 존재 여부만 확인하고 status는 검사하지 않는다.
 */
export async function validateQuestion(svc, question_id) {
  if (!question_id) {
    return { error: fail('LEARNING-007', '문제 ID가 필요합니다.') };
  }
  let question;
  try {
    question = await svc.entities.Question.get(question_id);
  } catch (e) {
    return { error: fail('LEARNING-007', '문제를 찾을 수 없습니다.') };
  }
  if (!question) {
    return { error: fail('LEARNING-007', '문제를 찾을 수 없습니다.') };
  }
  return { question };
}

/**
 * 학생 플레이 컨텍스트를 서버에서 결정한다.
 * student_id, academy_id 모두 서버에서 도출하며 body/URL 값을 신뢰하지 않는다.
 * 반환: { svc, student_id, academy_id, profile, academy } 또는 { error }
 */
export async function resolveStudentForLearning(base44) {
  const result = await resolveStudentPlayContext(base44);
  if (result.error_code) {
    return { error: fail('LEARNING-001', result.error_message) };
  }
  return {
    svc: base44.asServiceRole,
    student_id: result.profile.id,
    academy_id: result.academy.id,
    profile: result.profile,
    academy: result.academy,
  };
}

/**
 * LEARNING-010 / LEARNING-011
 * 게임 사용 가능 검증: GameCatalog ACTIVE + AcademyGameConfig enabled.
 */
export async function validateGameAvailable(svc, academy_id, game_code) {
  const games = await svc.entities.GameCatalog.filter({ game_code });
  // 새로 추가된 게임은 Firestore GameCatalog 에 아직 행이 없을 수 있다 → 기본 카탈로그로 보완
  const merged = mergeCatalog(games || []).filter((g) => g.game_code === game_code);
  if (merged.length === 0) {
    return { error: fail('LEARNING-010', '게임을 찾을 수 없습니다.') };
  }
  const game = merged[0];
  if (game.status !== 'ACTIVE') {
    return { error: fail('LEARNING-010', '비활성화된 게임입니다.') };
  }
  const configs = await svc.entities.AcademyGameConfig.filter({ academy_id, game_code });
  // 설정 행이 없으면 새 게임으로 보고 켜진 것으로 본다 (원장이 끈 게임은 false 행이 남는다)
  if (!isGameEnabled(configs || [], game_code)) {
    return { error: fail('LEARNING-011', '해당 학원에서 사용할 수 없는 게임입니다.') };
  }
  return { game };
}

/**
 * LEARNING-007 (student play)
 * 학생 플레이용 문제 접근 검증.
 * - ACTIVE 상태만 허용
 * - TEST owner_type 제외
 * - GLOBAL: 모든 학원 접근 가능
 * - ACADEMY: 자기 학원만 접근 가능
 */
export async function validateQuestionForStudent(svc, question_id, academy_id) {
  let question;
  try {
    question = await svc.entities.Question.get(question_id);
  } catch (e) {
    return { error: fail('LEARNING-007', '문제를 찾을 수 없습니다.') };
  }
  if (!question) {
    return { error: fail('LEARNING-007', '문제를 찾을 수 없습니다.') };
  }
  if (question.status !== 'ACTIVE') {
    return { error: fail('LEARNING-007', '사용할 수 없는 문제입니다.') };
  }
  if (question.owner_type === 'TEST') {
    return { error: fail('LEARNING-007', '사용할 수 없는 문제입니다.') };
  }
  if (question.owner_type === 'GLOBAL') {
    return { question };
  }
  if (question.owner_type === 'ACADEMY' && question.academy_id === academy_id) {
    return { question };
  }
  return { error: fail('LEARNING-007', '사용할 수 없는 문제입니다.') };
}

/**
 * 정답 normalization.
 * WORD_TYPING(GAME-001 등)은 trim + 대소문자 무시.
 * SENTENCE_ORDER(GAME-004)는 공백 정규화 + 대소문자 무시.
 * 객관식(GAME-006 등)은 trim만 적용 (선택지 원본과 정확 매칭).
 */
export function normalizeAnswer(answer, questionType) {
  // 화면(demoTrial·GamePlay)과 서버가 같은 규칙을 쓴다 (lib/answerCheck.js 한 곳).
  //  · 대소문자·문장부호·축약형(I'm ↔ I am, don't ↔ do not)·영/미 철자 차이를 모두 흡수한다.
  return normalizeForCompare(answer, questionType);
}

/**
 * 정답 판정 — 정답 1개 또는 허용 정답(acceptedAnswers) 중 하나와 같으면 정답.
 * (영작·어순에서 뜻이 같은 다른 표현도 정답으로 인정하기 위한 공용 판정)
 */
export function isAnswerAccepted(submitted, { answer = '', acceptedAnswers = [], questionType = '' }) {
  return sharedIsAnswerAccepted(submitted, { answer, acceptedAnswers, questionType });
}

/**
 * 배열 셔플 (Fisher-Yates).
 */
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 학생 플레이용 문제 sanitization.
 * answer 필드를 제거하여 정답 사전 노출을 방지한다.
 * explanation, options 등 플레이에 필요한 필드는 유지한다.
 * SENTENCE_ORDER(GAME-004): extra_data.tokens을 검증 후 셔플하여
 * 정답 순서가 노출되지 않도록 한다. tokens이 유효하지 않으면 null 반환.
 */
export function sanitizeQuestionForPlay(question) {
  if (!question) return question;
  const { answer, ...rest } = question;
  if (rest.question_type === 'SENTENCE_ORDER') {
    const tokens = rest.extra_data?.tokens;
    if (!Array.isArray(tokens) || tokens.length < 2) {
      return null;
    }
    let shuffled = shuffleArray(tokens);
    let attempts = 0;
    while (shuffled.join('\u0001') === tokens.join('\u0001') && attempts < 10) {
      shuffled = shuffleArray(tokens);
      attempts++;
    }
    rest.extra_data = { ...rest.extra_data, tokens: shuffled };
  }
  // LISTENING_CHOICE(GAME-009): 오디오 파일 또는 TTS 발화문이 있어야 재생 가능
  if (rest.question_type === 'LISTENING_CHOICE') {
    const hasAudio = rest.audio_url && typeof rest.audio_url === 'string' && rest.audio_url.trim() !== '';
    const speakText = rest.extra_data?.speak_text;
    const hasTts = speakText && typeof speakText === 'string' && speakText.trim() !== '';
    if (!hasAudio && !hasTts) {
      return null;
    }
  }
  return rest;
}

/**
 * 중복 답변 확인: 같은 session_id + question_id에 이미 QuestionResult가 있으면 반환.
 * 더블클릭 등으로 인한 중복 생성을 방지한다.
 */
export async function checkDuplicateAnswer(svc, session_id, question_id) {
  const existing = await svc.entities.QuestionResult.filter({ session_id, question_id });
  if (existing && existing.length > 0) {
    return { existing: existing[0] };
  }
  return { ok: true };
}

/**
 * LEARNING-012 / LEARNING-013 (006-A)
 * 세션에 배정된 문제인지 검증.
 * - session_id + question_id 조합이 GameSessionQuestion에 존재하는지 확인
 * - academy_id, student_id, game_code, session_id 무결성 검사
 * - correct_answer_snapshot, question_type 반환 (정답 판정 기준)
 *
 * 반환: { assignment } 또는 { error }
 */
export async function validateSessionQuestionAssignment(svc, session, question_id, student_id, academy_id) {
  if (!question_id) {
    return { error: fail('LEARNING-012', '현재 게임 세션에 포함되지 않은 문제입니다. 게임을 다시 시작해 주세요.') };
  }
  const assignments = await svc.entities.GameSessionQuestion.filter({
    session_id: session.id,
    question_id,
  });
  if (!assignments || assignments.length === 0) {
    return {
      error: fail('LEARNING-012', '현재 게임 세션에 포함되지 않은 문제입니다. 게임을 다시 시작해 주세요.'),
    };
  }
  const assignment = assignments[0];

  // 무결성 검사 (SESSION-QUESTION-MISMATCH)
  if (assignment.academy_id !== academy_id ||
      assignment.student_id !== student_id ||
      assignment.game_code !== session.game_code ||
      assignment.session_id !== session.id) {
    return { error: fail('LEARNING-013', '세션 문제 정보가 일치하지 않습니다.') };
  }

  return { assignment };
}

/**
 * LEARNING-015 / LEARNING-016 / LEARNING-017 (006-B)
 * 세션 결과 무결성 검증 (finishGameSession용).
 * - GameSessionQuestion 존재 및 무결성 검증 (006-A 이전 세션 차단)
 * - QuestionResult 무결성 검증 (academy_id, student_id, game_code, session_id, question_id)
 * - Duplicate QuestionResult (session_id + question_id 중복) 검증
 *
 * 반환: { results } 또는 { error }
 */
export async function validateSessionResults(svc, session, student_id, academy_id) {
  // 1. GameSessionQuestion 조회 — 006-A 이전 세션은 GameSessionQuestion이 없음
  const assignments = await svc.entities.GameSessionQuestion.filter({ session_id: session.id });
  if (!assignments || assignments.length === 0) {
    return { error: fail('LEARNING-015', '게임 세션 정보를 확인할 수 없습니다. 게임을 다시 시작해 주세요.') };
  }

  // 2. Assignment 무결성 검증 (모든 assignment가 session과 일치)
  for (const a of assignments) {
    if (a.academy_id !== academy_id ||
        a.student_id !== student_id ||
        a.game_code !== session.game_code ||
        a.session_id !== session.id) {
      return { error: fail('LEARNING-016', '세션 문제 배정 정보가 일치하지 않습니다.') };
    }
  }

  // 3. Assignment question_id set 생성
  const assignedQuestionIds = new Set(assignments.map((a) => a.question_id));

  // 4. QuestionResult 조회
  const results = await svc.entities.QuestionResult.filter({ session_id: session.id });

  // 5. QuestionResult 무결성 검증 + Duplicate 검증
  const seenQuestionIds = new Set();
  for (const r of results || []) {
    // 5a. academy_id, student_id, game_code, session_id 일치
    if (r.academy_id !== academy_id ||
        r.student_id !== student_id ||
        r.game_code !== session.game_code ||
        r.session_id !== session.id) {
      return { error: fail('LEARNING-016', '세션 결과 정보가 일치하지 않습니다.') };
    }
    // 5b. question_id가 Assignment에 존재
    if (!assignedQuestionIds.has(r.question_id)) {
      return { error: fail('LEARNING-016', '세션 결과 정보가 일치하지 않습니다.') };
    }
    // 5c. Duplicate question_id (session_id + question_id 중복)
    if (seenQuestionIds.has(r.question_id)) {
      return { error: fail('LEARNING-017', '세션 결과에 중복된 문제가 존재합니다.') };
    }
    seenQuestionIds.add(r.question_id);
  }

  return { results: results || [] };
}