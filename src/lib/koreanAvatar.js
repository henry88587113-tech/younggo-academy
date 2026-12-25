/**
 * koreanAvatar.js — '하나 쌤' 주 1회 5분 말하기 연습 (코리언클릭 국제교육원)
 *
 * 성헌님 확정(2026-12-18 [#38240])
 *  · 초급반(초보 1~5): 프리토킹이 아니라 **5문장 자기소개 코치**. 하나 쌤이 한 문장씩 들려주고,
 *    학생이 마이크(음성인식)나 글로 따라 말하면 칭찬·교정을 주고 다음 문장으로 넘어간다.
 *  · 중급반(중급 1~5): `younggo-voice-api /api/tutor` 무료 LLM으로 **5분 실전 한국어 티키타카**.
 *  · 5분(또는 5문장·5턴)을 채우면 주 1회 완료 기록이 남는다(KoreanStudyLog kind 'speak').
 *
 * 이 파일의 계산 함수는 브라우저 저장소에 기대지 않는다. (qa-gate 가 그대로 검사)
 */

/** 5문장 자기소개 — 순서·예시·확인 규칙 */
export const HANA_SELF_INTRO = [
  {
    id: 's1',
    label: '인사',
    model: '안녕하세요',
    rom: 'annyeonghaseyo',
    en: 'Hello',
    hint: '처음 만난 사람에게 하는 인사예요. 다 같이 "안녕하세요"라고 말해 봐요.',
    check: (t) => /안녕/.test(t),
    wrong: '인사는 "안녕하세요"예요. 천천히 따라 해 봐요 — 안녕하세요.',
  },
  {
    id: 's2',
    label: '이름',
    model: (name) => `저는 ${name || '리나'}예요`,
    rom: 'jeoneun ___yeyo',
    en: 'I am ___',
    hint: '내 이름을 넣어 말해요. 이름에 받침이 있으면 "이에요", 없으면 "예요"를 씁니다.',
    check: (t) => /(저는|제는|나는)/.test(t) && /(이에요|예요|입니다|이애요|에요)/.test(t),
    wrong: '"저는 ___예요" 또는 "저는 ___이에요"라고 말해요. 이름 뒤에 예요/이에요를 붙여요.',
  },
  {
    id: 's3',
    label: '나라',
    model: (name, country) => `${country || '베트남'}에서 왔어요`,
    rom: '___eseo wasseoyo',
    en: 'I am from ___',
    hint: '나라 이름 뒤에 "에서 왔어요"를 붙여요.',
    check: (t) => /왔어요|왔습니다|왔어/.test(t),
    wrong: '"___에서 왔어요"라고 말해요. 예) 베트남에서 왔어요.',
  },
  {
    id: 's4',
    label: '공부',
    model: '한국어를 공부해요',
    rom: 'hangugeoreul gongbuhaeyo',
    en: 'I study Korean',
    hint: '"한국어를" 다음에 "공부해요"를 붙여요.',
    check: (t) => /한국어/.test(t) && /(공부해요|공부합니다|배워요|배웁니다|공부하고)/.test(t),
    wrong: '"한국어를 공부해요"라고 말해요. 한국어 + 를 + 공부해요.',
  },
  {
    id: 's5',
    label: '마무리',
    model: '만나서 반갑습니다',
    rom: 'mannaseo bangapseumnida',
    en: 'Nice to meet you',
    hint: '만나서 반가울 때 하는 인사예요. "반갑습니다"까지 또박또박 말해요.',
    check: (t) => /반갑|반가워/.test(t),
    wrong: '"만나서 반갑습니다"라고 말해요. 처음 만난 사람에게 쓰는 정중한 인사예요.',
  },
];

/** 문장 하나의 예시 — 이름·나라를 넣어 만든다 */
export function stepModel(step, { name = '', country = '' } = {}) {
  if (!step) return '';
  return typeof step.model === 'function' ? step.model(name, country) : step.model;
}

/**
 * 학생이 말한 문장을 채점한다 (칭찬 + 교정 1개).
 * @returns {{ok:boolean, praise:string, correction:string, model:string}}
 */
export function checkSelfIntro(step, answer, { name = '', country = '' } = {}) {
  const text = String(answer || '').replace(/\s+/g, ' ').trim();
  const model = stepModel(step, { name, country });
  if (!text) {
    return { ok: false, praise: '', correction: '아직 소리가 안 들렸어요. 한 번 더 말해 볼까요?', model };
  }
  if (step.check(text)) {
    return { ok: true, praise: '아주 좋아요! 발음도 또박또박했어요.', correction: '', model };
  }
  return { ok: false, praise: '잘 들었어요. 조금만 고쳐 볼게요.', correction: step.wrong, model };
}

/** 5문장을 다 모은 자기소개 한 편 */
export function introScript({ name = '리나', country = '베트남' } = {}) {
  return HANA_SELF_INTRO.map((step) => stepModel(step, { name, country }));
}

/* ───────────────────────── 중급: 5분 실전 대화 (무료 LLM) ───────────────────────── */

export const HANA_TUTOR_URL = 'https://younggo-voice-api.vercel.app/api/tutor';

const HANA_SYSTEM = `You are 하나 쌤 (Hana), a warm Korean teacher at KoreanClick International Education Center in Seoul.
The learner is an INTERMEDIATE Korean learner (TOPIK 3-4 level). Hold a natural 5-minute Korean conversation with them.

[SAY]
- Answer in polite Korean (해요체). 1-2 short sentences only (under 30 words) so a learner can follow by ear.
- React to the exact detail they said, then keep the topic moving. At most one short follow-up question per turn, and not every turn.
- NATURAL KOREAN SPOKEN STYLE (2026-12-25): talk like a real Korean friend on the phone, not a textbook. Never say "당신", "무엇이 필요하십니까", "어떻게 도와드릴까요", "좋은 질문입니다", "그렇군요". Put ONE small varied reaction first ("아, 진짜요?", "오~ 좋네요", "와, 그거 좋죠", "에이, 아쉽네요", "맞아요 맞아요", "그쵸").
- If their Korean sounds awkward, don't scold — lightly recast it the way a Korean would actually say it (메아리 교정): e.g. "아~ 아이스 아메리카노 한 잔 주세요 하시는 거죠? 네, 시럽은 넣어 드릴까요?"
- Pick up the exact word they just said (menu, place, reason, feeling) again in your next line.
- Topic field: cafés, work, hospital/pharmacy, Korean culture, weekend plans, feelings. Follow whatever the learner raises.

[CORRECT]
- If their Korean has a grammar/word/spacing problem, put the fully corrected sentence in corrected and at most 1 issue (from, to, why). why must be one easy Korean sentence.
- If it is fine: has_issues=false, corrected="", issues=[].

[OUTPUT] Return only JSON (no markdown):
{"reply":"what you say (Korean)","korean":"한 줄 쉬운 한국어 설명","praise":"짧은 한국어 칭찬 또는 \\"\\"","correction":{"has_issues":false,"corrected":"","issues":[{"from":"","to":"","why":""}],"tip":""},"chips":["2 short Korean sentences the learner could say next"]}`;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toMessages(history, text) {
  const turns = (Array.isArray(history) ? history : [])
    .map((t) => {
      const content = str(t?.text) || str(t?.ko);
      if (!content) return null;
      return { role: t?.role === 'student' ? 'user' : 'assistant', content };
    })
    .filter(Boolean)
    .slice(-8);
  turns.push({ role: 'user', content: String(text || '').trim() });
  return turns;
}

/**
 * 하나 쌤 중급 대화 한 턴.
 * @param {{history?:Array, studentText:string, name?:string, timeoutMs?:number}} payload
 * @returns {Promise<{ok:boolean, reply?:string, korean?:string, praise?:string, correction?:object, chips?:string[], reason?:string}>}
 */
export async function askHanaTeacher({ history = [], studentText = '', name = '', timeoutMs = 9000 } = {}) {
  const text = String(studentText || '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : 0;
  let res;
  try {
    res = await fetch(HANA_TUTOR_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        site: 'playon',
        tier: 'free',
        lang: 'ko',
        outputMode: 'raw',
        maxTokens: 400,
        temperature: 0.65,
        systemPrompt: name ? `${HANA_SYSTEM}\nThe learner's name is ${name}.` : HANA_SYSTEM,
        messages: toMessages(history, text),
      }),
      signal: controller?.signal,
    });
  } catch (e) {
    if (timer) clearTimeout(timer);
    return { ok: false, reason: e?.name === 'AbortError' ? 'timeout' : 'network' };
  }
  if (timer) clearTimeout(timer);
  if (!res.ok) return { ok: false, reason: `http_${res.status}` };
  let body;
  try {
    body = await res.json();
  } catch (e) {
    return { ok: false, reason: 'bad_response' };
  }
  if (!body || body.ok === false) return { ok: false, reason: 'provider_failed' };
  const data = body.data && typeof body.data === 'object' ? body.data : null;
  const raw = str(body.reply);
  const reply = str(data?.reply) || str(data?.reply_en) || raw;
  if (!reply) return { ok: false, reason: 'unparsed' };
  // 2026-12-25 자연스러운 한국인 대화법 — 번역투 상투어를 사람 말로
  let cleanReply = reply;
  for (const [stiff, natural] of [['어떻게 도와드릴까요', '뭐 도와드릴까요'], ['무엇이 필요하십니까', '뭐 필요하세요'], ['좋은 질문입니다', '오, 좋은 질문이에요'], ['좋은 생각이에요', '오, 좋은 생각이에요'], ['그렇군요', '아, 그렇네요'], ['당신은 ', ''], ['당신의 ', '']]) {
    cleanReply = cleanReply.split(stiff).join(natural);
  }
  return {
    ok: true,
    reply: cleanReply,
    korean: str(data?.korean) || str(data?.reply_ko),
    praise: str(data?.praise) || str(data?.praise_ko),
    correction: data?.correction || { has_issues: false, issues: [] },
    chips: Array.isArray(data?.chips) ? data.chips.slice(0, 2).map(str).filter(Boolean) : [],
    provider: body.provider || '',
  };
}

/** 이번 주(월~일) 아바타 연습을 마쳤는지 — 브라우저 기록 기준 */
export function avatarWeek(study, now = new Date()) {
  const events = Array.isArray(study?.events) ? study.events : [];
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const dow = start.getDay();
  start.setDate(start.getDate() + (dow === 0 ? -6 : 1 - dow));
  const from = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  const rows = events.filter((e) => e?.kind === 'speak' && String(e.date || '') >= from);
  const minutes = rows.reduce((sum, e) => sum + (Number(e.minutes) || 0), 0);
  return {
    done: rows.length > 0,
    sessions: rows.length,
    minutes,
    at: rows.length ? rows[rows.length - 1].at : null,
    mode: rows.length ? rows[rows.length - 1].mode || '' : '',
  };
}

/** 짧은 칭찬 문구(랜덤) — 초급 코치 모드에서 다음 문장으로 넘길 때 */
export const HANA_PRAISE = ['좋아요!', '아주 좋아요!', '잘했어요!', '발음이 좋아요!', '완벽해요!'];
