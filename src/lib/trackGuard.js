/**
 * trackGuard.js — 트랙(언어) 분리 가드. 플레이온의 유일한 '영어/한국어' 경계선.
 *
 * 성헌님 확정 조건 (2026-12-17): **영어 가맹점에는 한국어 문제가 단 1건도 나오면 안 되고,
 * 한국어 트랙에도 영어 전용 문제가 섞이면 안 된다.**
 *
 * 그래서 문항마다 트랙 표식을 붙인다.
 *   · track: 'en' — 영어 문제은행(questionBank.js), 영어 가맹점 업로드 세트 (표식이 없으면 en 으로 본다)
 *   · track: 'ko' — 말문클릭에서 이식한 한국어 문제(koreanBank), 한국어 가맹점 업로드 세트
 *
 * 이 파일은 화면(React) 없이 순수 함수만 둔다 — qa-gate·2중 검수 스크립트·서버가 같이 쓴다.
 */

export const TRACK = { EN: 'en', KO: 'ko' };
export const TRACK_LABEL = { en: '영어 트랙', ko: '한국어 트랙' };

const HANGUL = /[\u1100-\u11FF\u3131-\u318E\uAC00-\uD7A3]/;
const LATIN = /[A-Za-z]/;

/** 글자에 한글이 들어 있는가 */
export function hasHangul(value) {
  return HANGUL.test(String(value ?? ''));
}

/** 글자에 라틴 알파벳이 들어 있는가 */
export function hasLatin(value) {
  return LATIN.test(String(value ?? ''));
}

/**
 * 학원(Academy)의 트랙 — 한국어 트랙이면 'ko', 그 밖에는 'en'.
 * Academy.track === 'KOREAN' 이 정본이고, 코드가 koreanclick 인 직영 학원도 한국어 트랙이다.
 * (lib/koreanCourse.js 의 isKoreanTrack 과 같은 기준 — 이 파일은 그 함수를 import 하지 않는다)
 */
export function trackOfAcademy(academy) {
  if (!academy) return TRACK.EN;
  const t = String(academy.track || '').toUpperCase();
  if (t === 'KOREAN' || t === 'KO') return TRACK.KO;
  const code = String(academy.academy_code || academy.code || academy.id || '').trim().toLowerCase();
  return code === 'koreanclick' ? TRACK.KO : TRACK.EN;
}

/** 문항의 트랙 — 표식이 없으면 영어 문제은행으로 본다(기존 문항 호환) */
export function trackOfQuestion(question) {
  return String(question?.track || '').toLowerCase() === 'ko' ? TRACK.KO : TRACK.EN;
}

/** 문항 한 건 → { pass, reason, where } 형태로 트랙 위반을 돌려준다 */
function inspect(question, where) {
  const track = trackOfQuestion(question);
  // 문제은행 문항(question_text)과 업로드 세트 한 줄(prompt)을 같은 규칙으로 본다.
  const text = String(question?.question_text ?? question?.prompt ?? '');
  const answer = String(question?.answer ?? '');
  const options = [
    question?.option_1, question?.option_2, question?.option_3, question?.option_4,
    ...(Array.isArray(question?.options) ? question.options : []),
  ].filter((v) => v != null && v !== '');
  const passage = String(question?.extra_data?.passage ?? question?.passage ?? '');
  if (track === TRACK.KO) {
    if (!hasHangul(text) && !hasHangul(passage)) {
      return { where, reason: '한국어 문제인데 문제 문장에 한글이 없음', track };
    }
    if (!hasHangul(answer)) {
      return { where, reason: `한국어 문제인데 정답이 한국어가 아님: ${answer.slice(0, 30)}`, track };
    }
    return null;
  }
  // 영어 트랙 — 어딘가에 영어가 있어야 한다(한국어만 있는 문항이 영어 학원으로 새는 것을 막는다)
  const blob = [
    text, answer, ...options, question?.explanation, passage,
    question?.extra_data?.speak_text, question?.en,
  ].filter(Boolean).join(' ');
  if (!hasLatin(blob)) {
    return { where, reason: '영어 문제인데 영어가 한 글자도 없음(한국어 문항이 섞였을 수 있음)', track };
  }
  return null;
}

/**
 * 문항 한 건이 트랙 조건에 맞는지 본다.
 * @returns {string} '' 이면 통과, 아니면 이유
 */
export function questionTrackProblem(question, track = TRACK.EN) {
  if (!question) return '문항 없음';
  const own = trackOfQuestion(question);
  if (own !== track) return `${TRACK_LABEL[own]} 문항이 ${TRACK_LABEL[track]}에 들어옴`;
  const bad = inspect(question, '');
  return bad ? bad.reason : '';
}

/**
 * 문항 목록을 트랙에 맞는 것만 남긴다.
 * 영어 가맹점이면 한국어 문항(track:'ko')은 **한 건도 남지 않는다.**
 * @returns {{ questions: Array, dropped: Array<{ id:string, reason:string }> }}
 */
export function filterQuestionsByTrack(questions, track = TRACK.EN) {
  const list = Array.isArray(questions) ? questions : [];
  const keep = [];
  const dropped = [];
  for (const q of list) {
    const reason = questionTrackProblem(q, track);
    if (reason) dropped.push({ id: String(q?.id ?? ''), reason });
    else keep.push(q);
  }
  return { questions: keep, dropped };
}

/**
 * 학원 업로드 세트(우리 학원 문제)가 이 학원 트랙에 낼 수 있는지 검사한다.
 * 교사 업로드 저장 전 자동 체크와 학생 화면이 같은 함수를 쓴다.
 * @returns {{ ok: boolean, problems: Array<{ index:number, where:string, message:string }>, usable: number }}
 */
export function reviewSetTrack(items, track = TRACK.EN) {
  const list = Array.isArray(items) ? items : [];
  const problems = [];
  let usable = 0;
  list.forEach((item, index) => {
    // 업로드 세트의 한 줄 — { kind, prompt, answer, options, en, ko, tokens, imageUrl … }
    const prompt = String(item?.prompt ?? '');
    const answer = String(item?.answer ?? '');
    const options = Array.isArray(item?.options) ? item.options : [];
    const where = `문항 ${index + 1}`;
    if (!prompt.trim()) problems.push({ index, where, message: '문제 문장이 비어 있음' });
    if (!answer.trim()) problems.push({ index, where, message: '정답이 비어 있음' });
    options.forEach((opt, oi) => {
      if (!String(opt ?? '').trim()) problems.push({ index, where, message: `보기 ${oi + 1}가 비어 있음` });
    });
    if (track === TRACK.KO) {
      // 한국어 세트 — 정답이 한국어여야 하고, 문제에 한글이 있어야 한다
      if (answer.trim() && !hasHangul(answer)) {
        problems.push({ index, where, message: `한국어 학원 세트인데 정답이 한국어가 아님: "${answer.slice(0, 20)}"` });
      }
      if (prompt.trim() && !hasHangul(prompt) && hasLatin(prompt) && !hasHangul(item?.ko)) {
        problems.push({ index, where, message: '한국어 학원 세트인데 문제가 영어뿐임' });
      }
    } else {
      // 영어 세트 — 정답·보기에 한글이 섞이면(영어 단어를 기대하는 자리) 막는다
      const target = `${answer} ${options.join(' ')} ${item?.en ?? ''}`;
      if (answer.trim() && hasHangul(answer) && !hasLatin(target)) {
        problems.push({ index, where, message: `영어 학원 세트인데 영어가 없음: "${answer.slice(0, 20)}"` });
      }
    }
    if (problems.every((p) => p.index !== index)) usable += 1;
  });
  return { ok: problems.length === 0, problems, usable };
}

/** 화면에서 조용히 쓰는 요약 문구 */
export function trackDropSummary(dropped) {
  if (!dropped?.length) return '';
  return `${dropped.length}문항이 트랙(언어)이 달라 제외됐습니다.`;
}
