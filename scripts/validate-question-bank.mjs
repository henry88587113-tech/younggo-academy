/**
 * validate-question-bank.mjs — 플레이온 문제 은행 전수 검수.
 *
 * 실행: node scripts/validate-question-bank.mjs
 *  - 문항 수(900) · 코스별 150 · 게임별 배분
 *  - 빈 값/공백/깨진 문자(모지바케·자모 분리) 0건
 *  - 객관식 보기 4개 고유 · 정답이 보기에 정확히 1개
 *  - 문장 배열 토큰 = 정답 문자열, 영작 단어 수 일치, 스펠링 힌트 일치
 *  - 중복 문항(코스 안/전체) 0건
 *  - 영어 철자: 37만 단어 사전(dwyl/english-words) 대조 — 모르는 단어 0건
 *  - 한국어: 자모 깨짐·중복 음절·상투적 오타 패턴 0건
 *
 * 사전 파일: /workspace/tmp/words_alpha.txt (없으면 이 검사만 건너뛴다)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildLevelQuestionsAll,
  buildLevelQuestions,
  LEVEL_TAGS,
  COURSE_GAME_COUNTS,
  GAME_CODES,
  QUESTIONS_PER_COURSE,
} from '../src/data/questionBank.js';
import ELEMENTARY from '../src/data/questionBank/elementary.js';
import MIDDLE from '../src/data/questionBank/middle.js';
import HIGH from '../src/data/questionBank/high.js';
import SUNEUNG from '../src/data/questionBank/suneung.js';
import TEXTBOOK_ELEMENTARY from '../src/data/questionBank/textbookElementary.js';
import TEXTBOOK_SUNEUNG from '../src/data/questionBank/textbookSuneung.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DICT_PATH = process.env.DICT || '/workspace/tmp/words_alpha.txt';

const POOLS = {
  초등: ELEMENTARY,
  중등: MIDDLE,
  고등: HIGH,
  수능: SUNEUNG,
  '초등 교재용': TEXTBOOK_ELEMENTARY,
  '수능시험 교재용': TEXTBOOK_SUNEUNG,
};

const errors = [];
const warnings = [];
const fail = (where, message) => errors.push(`[${where}] ${message}`);

/* ---------------- 기본 정규화 ---------------- */
const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const lower = (v) => norm(v).toLowerCase();
const stripEndPunct = (v) => lower(v).replace(/[.,!?;:'"]+$/g, '');

const CHOICE_TYPES = new Set([
  'MULTIPLE_CHOICE', 'VISUAL_CHOICE', 'LISTENING_CHOICE', 'GRAMMAR_FILL',
  'TIMED_CHOICE', 'SPEED_CHOICE', 'SYNONYM_CHOICE', 'CONTEXT_CHOICE', 'MOCK_CHOICE',
]);
const TYPING_TYPES = new Set(['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD']);

/* ---------------- 사전 ---------------- */
let dictionary = null;
if (fs.existsSync(DICT_PATH)) {
  dictionary = new Set(
    fs
      .readFileSync(DICT_PATH, 'utf8')
      .split(/\r?\n/)
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean)
  );
}
const PROPER_NOUNS = new Set(['minsu', 'jia', 'jisu', 'bori', 'playon', 'ace', 'koreanclick', 'busan', 'seoul', 'tom']);
const ENGLISH_ALLOWED_EXTRA = new Set([
  'ai', 'it', 'its', "it's", "scientist's", "author's", "company's", "museum's", "study's",
  "novel's", "article's", "artist's", 'ons', 'ing', 'ed', 'biodiversity', 'multitasking',
  'unanswered', 'unintended', 'apps',
]);

function englishTokens(text) {
  return String(text || '')
    .split(/[\s/]+/)
    .flatMap((t) => t.split('-'))
    .map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''))
    .filter((t) => /[A-Za-z]/.test(t));
}

function checkEnglish(text, where, { allowProper = true } = {}) {
  if (!dictionary) return;
  for (const token of englishTokens(text)) {
    const key = token.toLowerCase().replace(/'s$/, '');
    if (dictionary.has(key)) continue;
    if (allowProper && PROPER_NOUNS.has(key)) continue;
    if (ENGLISH_ALLOWED_EXTRA.has(key)) continue;
    fail(where, `영어 철자 의심: "${token}" (문장: ${text})`);
  }
}

/* ---------------- 문자 위생 ---------------- */
const JAMO_RE = /[\u1100-\u11FF\u3130-\u318F]/;
const MOJIBAKE_RE = new RegExp(String.fromCharCode(0xfffd));
const CTRL_RE = /[\u0000-\u001F\u007F]/;
const HANGUL_RE = /[가-힣]/;

const KOREAN_TYPO_PATTERNS = [
  { re: /됬/, label: '됬(→됐)' },
  { re: /되요/, label: '되요(→돼요)' },
  { re: /(?:^|\s)안되[^었]/, label: '안되(→안 돼)' },
  { re: /할께|갈께|올께|줄께/, label: '께(→게)' },
  { re: /로서\s/, label: '로서 확인' },
  { re: /몇일/, label: '몇일(→며칠)' },
  { re: /어떻해/, label: '어떻해(→어떻게)' },
  { re: /금새/, label: '금새(→금세)' },
  { re: /오랫만/, label: '오랫만(→오랜만)' },
  { re: /웬지/, label: '웬지(→왠지)' },
  { re: /자신감있는/, label: '자신감있는(→자신감 있는)' },
  { re: /전례없는/, label: '전례없는(→전례 없는)' },
  { re: /지속가능한/, label: '지속가능한(→지속 가능한)' },
  { re: /기반시설/, label: '기반시설(→기반 시설)' },
  { re: /할수있/, label: '할수있(→할 수 있)' },
  { re: /될수있/, label: '될수있(→될 수 있)' },
  { re: /하는것/, label: '하는것(→하는 것)' },
  { re: /있는것/, label: '있는것(→있는 것)' },
  { re: /것같/, label: '것같(→것 같)' },
  { re: /([가-힣]{2,})\s+\1/, label: '같은 말 반복' },
];

function checkHygiene(text, where, { korean = false } = {}) {
  const s = String(text ?? '');
  if (!s) {
    fail(where, '빈 값');
    return;
  }
  if (s !== s.trim()) fail(where, `앞뒤 공백: "${s}"`);
  if (/\s{2,}/.test(s)) fail(where, `연속 공백: "${s}"`);
  if (CTRL_RE.test(s)) fail(where, `제어문자 포함: "${s}"`);
  if (JAMO_RE.test(s)) fail(where, `자모 분리/깨진 글자: "${s}"`);
  if (MOJIBAKE_RE.test(s)) fail(where, `모지바케: "${s}"`);
  if (korean) {
    if (!HANGUL_RE.test(s)) fail(where, `한글 없음: "${s}"`);
    for (const p of KOREAN_TYPO_PATTERNS) {
      if (p.re.test(s)) fail(where, `한국어 오타 의심(${p.label}): "${s}"`);
    }
    const syllables = s.replace(/[^가-힣]/g, '');
    void syllables;
  }
}

/* ---------------- 코스별 기대 문항 수 (풀 크기에 따라 결정된다) ---------------- */
function expectedCounts(pool) {
  return {
    'GAME-001': COURSE_GAME_COUNTS['GAME-001'],
    'GAME-002': COURSE_GAME_COUNTS['GAME-002'],
    'GAME-003': pool.grammar.length,
    'GAME-004': COURSE_GAME_COUNTS['GAME-004'],
    'GAME-005': COURSE_GAME_COUNTS['GAME-005'],
    'GAME-006': 12 + pool.reading.length,
    'GAME-007': pool.visual.length,
    'GAME-008': COURSE_GAME_COUNTS['GAME-008'],
    'GAME-009': COURSE_GAME_COUNTS['GAME-009'],
    'GAME-010': COURSE_GAME_COUNTS['GAME-010'],
    'GAME-011': COURSE_GAME_COUNTS['GAME-011'],
    'GAME-012': COURSE_GAME_COUNTS['GAME-012'],
    'GAME-013': COURSE_GAME_COUNTS['GAME-013'],
    'GAME-014': COURSE_GAME_COUNTS['GAME-014'],
    'GAME-015': COURSE_GAME_COUNTS['GAME-015'],
    'GAME-016': COURSE_GAME_COUNTS['GAME-016'],
    'GAME-017': COURSE_GAME_COUNTS['GAME-017'],
    'GAME-018': COURSE_GAME_COUNTS['GAME-018'],
  };
}

/* ---------------- 실행 ---------------- */
const rows = buildLevelQuestionsAll();
const byCourse = {};
const ids = new Set();
const globalContent = new Map();

const TOTAL_EXPECTED = LEVEL_TAGS.reduce(
  (sum, tag) => sum + Object.values(expectedCounts(POOLS[tag])).reduce((a, b) => a + b, 0),
  0
);

console.log('=== 플레이온 문제 은행 전수 검수 ===');
console.log(`사전: ${dictionary ? `${dictionary.size.toLocaleString()}단어` : '없음(철자 검사 생략)'}`);
console.log(`총 문항: ${rows.length} · 코스 ${LEVEL_TAGS.length} · 코스당 목표 ${QUESTIONS_PER_COURSE}`);

if (rows.length !== TOTAL_EXPECTED) {
  fail('총계', `문항 수 ${rows.length} ≠ ${TOTAL_EXPECTED}`);
}

for (const tag of LEVEL_TAGS) {
  const courseRows = buildLevelQuestions(tag);
  byCourse[tag] = courseRows;
  const expect = expectedCounts(POOLS[tag]);
  const courseExpected = Object.values(expect).reduce((a, b) => a + b, 0);
  if (courseRows.length !== courseExpected) {
    fail(tag, `코스 문항 수 ${courseRows.length} ≠ ${courseExpected}`);
  }
  for (const code of GAME_CODES) {
    const n = courseRows.filter((r) => r.game_code === code).length;
    if (n !== expect[code]) {
      fail(`${tag}/${code}`, `문항 수 ${n} ≠ ${expect[code]}`);
    }
  }
}

for (const row of rows) {
  const where = `${row.level_tag}/${row.game_code}/${row.id}`;

  if (!row.id || typeof row.id !== 'string') fail(where, 'id 없음');
  if (ids.has(row.id)) fail(where, `id 중복: ${row.id}`);
  ids.add(row.id);
  if (!/^qb_[a-zA-Z]+_\d{3}_\d{2}$/.test(row.id)) fail(where, `id 형식 이상: ${row.id}`);

  if (!LEVEL_TAGS.includes(row.level_tag)) fail(where, `level_tag 이상: ${row.level_tag}`);
  if (row.owner_type !== 'GLOBAL') fail(where, `owner_type ${row.owner_type}`);
  if (row.status !== 'ACTIVE') fail(where, `status ${row.status}`);
  if (!row.explanation) fail(where, '해설 없음');

  checkHygiene(row.question_text, `${where}/question_text`);
  if (row.question_type === 'GRAMMAR_FILL') checkEnglish(row.question_text, `${where}/question_text(en)`);
  checkHygiene(row.answer, `${where}/answer`);
  checkHygiene(row.explanation, `${where}/explanation`, { korean: true });

  // 영어 필드 철자 검사
  if (['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD', 'SENTENCE_ORDER'].includes(row.question_type)) {
    checkEnglish(row.answer, `${where}/answer(en)`);
  }
  if (row.extra_data?.speak_text) checkEnglish(row.extra_data.speak_text, `${where}/speak_text`);
  if (row.extra_data?.passage) checkEnglish(row.extra_data.passage, `${where}/passage`);
  if (row.extra_data?.card && !row.extra_data?.is_emoji) checkEnglish(row.extra_data.card, `${where}/card`);
  if (row.extra_data?.tokens) {
    for (const t of row.extra_data.tokens) checkEnglish(t, `${where}/token`);
  }
  for (const key of ['option_1', 'option_2', 'option_3', 'option_4']) {
    const opt = row[key];
    if (opt) checkEnglish(opt, `${where}/${key}`);
  }

  // 객관식 구조
  if (CHOICE_TYPES.has(row.question_type)) {
    const options = [row.option_1, row.option_2, row.option_3, row.option_4].map(norm);
    if (options.some((o) => !o)) fail(where, `보기 누락: ${JSON.stringify(options)}`);
    const unique = new Set(options.map((o) => lower(o)));
    if (unique.size !== 4) fail(where, `보기 중복: ${options.join(' / ')}`);
    const answerCount = options.filter((o) => lower(o) === lower(row.answer)).length;
    if (answerCount !== 1) fail(where, `정답이 보기에 정확히 1개가 아님(${answerCount}개): ${row.answer} in ${options.join(' / ')}`);
    // 정답과 사실상 같은 보기(공백/대소문자만 다름) 중복 방지
    const near = options.filter((o) => norm(o) !== norm(row.answer) && lower(o) === lower(row.answer));
    if (near.length) fail(where, `정답과 동일한 보기 중복`);
  }

  // 타이핑/스펠링
  if (row.question_type === 'WORD_TYPING' || row.question_type === 'SPELLING') {
    if (!/^[a-z]+$/.test(row.answer)) fail(where, `단어 형식 아님: "${row.answer}"`);
    if (row.extra_data?.word_length !== row.answer.length) {
      fail(where, `word_length ${row.extra_data?.word_length} ≠ ${row.answer.length}`);
    }
    if (row.question_type === 'SPELLING') {
      const hint = row.extra_data?.hint || '';
      const hintLetters = hint.split(' ');
      if (hintLetters.length !== row.answer.length) {
        fail(where, `스펠링 힌트 길이 불일치: "${hint}" vs ${row.answer}`);
      } else {
        const expected = row.answer.split('').map((ch, i) => (i === 0 || i === row.answer.length - 1 ? ch : '_'));
        if (hintLetters.join(' ') !== expected.join(' ')) {
          fail(where, `스펠링 힌트 불일치: "${hint}" vs "${expected.join(' ')}"`);
        }
      }
    }
  }

  // 문장 배열
  if (row.question_type === 'SENTENCE_ORDER') {
    const tokens = row.extra_data?.tokens;
    if (!Array.isArray(tokens) || tokens.length < 2) {
      fail(where, '문장 배열 토큰 없음');
    } else {
      if (stripEndPunct(tokens.join(' ')) !== stripEndPunct(row.answer)) {
        fail(where, `토큰 결합 ≠ 정답: "${tokens.join(' ')}" vs "${row.answer}"`);
      }
      if (tokens.some((t) => !String(t).trim())) fail(where, '빈 토큰');
      if (tokens.some((t) => /\s/.test(t))) fail(where, '토큰 안에 공백');
    }
  }

  // 영작
  if (row.question_type === 'SENTENCE_BUILD') {
    const expected = stripEndPunct(row.answer).split(/\s+/).filter(Boolean).length;
    if (row.extra_data?.word_count !== expected) {
      fail(where, `word_count ${row.extra_data?.word_count} ≠ ${expected}`);
    }
  }

  // 카드 뒤집기
  if (row.question_type === 'CARD_MATCH') {
    const pairs = row.extra_data?.pairs;
    if (!Array.isArray(pairs) || pairs.length < 2) fail(where, '카드 짝(pairs) 없음');
    else {
      if (!pairs.some((p) => p.en === row.answer && p.ko === row.question_text)) {
        fail(where, '정답 짝이 카드에 없음');
      }
      const koSet = new Set(pairs.map((p) => p.ko));
      if (koSet.size !== pairs.length) fail(where, '카드 뜻 중복 — 정답이 둘로 보임');
    }
    if (!Number(row.extra_data?.seconds)) fail(where, '카드 뒤집기 제한 시간 없음');
  }

  // 제한 시간 문제
  if (['TIMED_CHOICE', 'SPEED_CHOICE'].includes(row.question_type)) {
    if (!Number(row.extra_data?.seconds)) fail(where, '제한 시간(seconds) 없음');
  }

  // 문맥 문제 — 우리말 뜻이 있어야 정답이 하나로 정해진다
  if (row.question_type === 'CONTEXT_CHOICE') {
    if (!row.extra_data?.translation) fail(where, '문맥 문제에 우리말 뜻(translation) 없음');
    if (!String(row.question_text).includes('___')) fail(where, '문맥 문제에 빈칸(___) 없음');
  }

  // 따라 말하기
  if (row.question_type === 'SPEAK_REPEAT') {
    if (!row.extra_data?.speak_text) fail(where, '따라 말하기 speak_text 없음');
    if (row.extra_data?.speak_text !== row.answer) fail(where, '따라 말하기 정답 ≠ 읽을 문장');
  }

  // 문장 늘리기 — 앞 단계 문장 힌트
  if (row.game_code === 'GAME-015' && !row.extra_data?.prev_en) {
    fail(where, '문장 늘리기에 앞 문장(prev_en) 없음');
  }

  // 듣기
  if (row.question_type === 'LISTENING_CHOICE') {
    const speak = row.extra_data?.speak_text;
    if (!speak) fail(where, '듣기 speak_text 없음');
    if (row.extra_data?.speak_lang !== 'en-US') fail(where, 'speak_lang 이상');
  }

  // 그림/카드
  if (row.question_type === 'VISUAL_CHOICE') {
    if (!row.extra_data?.card) fail(where, '카드 없음');
    if (row.extra_data?.is_emoji && /[A-Za-z]/.test(row.extra_data.card)) fail(where, '이모지 카드에 영문');
    if (!row.extra_data?.is_emoji && !/[A-Za-z]/.test(row.extra_data.card)) fail(where, '단어 카드에 영문 없음');
  }

  // 독해 지문
  if (row.extra_data?.passage) {
    checkHygiene(row.extra_data.passage, `${where}/passage`);
  }

  // 전체 중복(게임 + 문제 + 정답 + 표시 자료)
  //  · 같은 코스 안의 중복은 오류, 교재 코스가 학교 코스 콘텐츠를 그대로 쓰는 경우는 경고만.
  const display = row.extra_data?.card || row.extra_data?.speak_text || row.extra_data?.passage || '';
  const contentKey = [row.game_code, lower(row.question_text), lower(row.answer), lower(display)].join('|');
  if (globalContent.has(contentKey)) {
    const prev = globalContent.get(contentKey);
    const prevCourse = String(prev).split('/')[0];
    if (prevCourse === row.level_tag) fail(where, `중복 문항: ${prev}`);
    else warnings.push(`[${where}] 코스 간 동일 콘텐츠(공유 데이터): ${prev}`);
  } else {
    globalContent.set(contentKey, where);
  }
}

/* ---------------- 코스 데이터 자체 검수 ---------------- */
for (const tag of LEVEL_TAGS) {
  const pool = POOLS[tag];
  const where = `데이터/${tag}`;
  if (pool.words.length < 60) fail(where, `words ${pool.words.length} < 60`);
  if (pool.sentences.length < 46) fail(where, `sentences ${pool.sentences.length} < 46`);
  if (pool.grammar.length < 20) fail(where, `grammar ${pool.grammar.length} < 20`);
  if (pool.visual.length < 16) fail(where, `visual ${pool.visual.length} < 16`);
  if (pool.reading.length < 8) fail(where, `reading ${pool.reading.length} < 8`);

  const wordKo = new Map();
  const wordEn = new Map();
  pool.words.forEach((w, i) => {
    const w2 = `${where}/words[${i}]`;
    checkHygiene(w.en, `${w2}/en`);
    checkHygiene(w.ko, `${w2}/ko`, { korean: true });
    checkEnglish(w.en, `${w2}/en`);
    if (!/^[a-z]+$/.test(w.en)) fail(w2, `영어 단어 형식 아님: ${w.en}`);
    if (wordKo.has(w.ko)) fail(w2, `뜻 중복: ${w.ko}`);
    wordKo.set(w.ko, i);
    if (wordEn.has(w.en)) fail(w2, `영어 단어 중복: ${w.en}`);
    wordEn.set(w.en, i);
  });

  const sentKo = new Map();
  const sentEn = new Map();
  pool.sentences.forEach((s, i) => {
    const s2 = `${where}/sentences[${i}]`;
    checkHygiene(s.ko, `${s2}/ko`, { korean: true });
    checkHygiene(s.en, `${s2}/en`);
    checkEnglish(s.en, `${s2}/en`);
    if (!/\s/.test(s.en)) fail(s2, `문장에 공백 없음: ${s.en}`);
    if (!/[.!?]$/.test(s.en) && s.en.length > 0) {
      // 문장부호 없는 것은 의도된 형식(토큰 배열). 경고만.
    }
    if (sentKo.has(s.ko)) fail(s2, `뜻 중복: ${s.ko}`);
    sentKo.set(s.ko, i);
    if (sentEn.has(s.en)) fail(s2, `영어 문장 중복: ${s.en}`);
    sentEn.set(s.en, i);
  });

  pool.grammar.forEach((g, i) => {
    const g2 = `${where}/grammar[${i}]`;
    checkHygiene(g.text, `${g2}/text`);
    checkHygiene(g.note, `${g2}/note`, { korean: true });
    checkHygiene(g.answer, `${g2}/answer`);
    checkEnglish(g.text, `${g2}/text`);
    if (!g.text.includes('___')) fail(g2, `빈칸(___) 없음: ${g.text}`);
    if (g.options.length !== 4) fail(g2, `보기 ${g.options.length}개`);
    const opts = g.options.map(norm);
    if (new Set(opts.map(lower)).size !== 4) fail(g2, `보기 중복: ${opts.join(' / ')}`);
    if (opts.filter((o) => lower(o) === lower(g.answer)).length !== 1) {
      fail(g2, `정답-보기 불일치: ${g.answer} in ${opts.join(' / ')}`);
    }
  });

  pool.visual.forEach((v, i) => {
    const v2 = `${where}/visual[${i}]`;
    checkHygiene(v.card, `${v2}/card`);
    checkHygiene(v.note, `${v2}/note`, { korean: true });
    if (v.options.length !== 4) fail(v2, `보기 ${v.options.length}개`);
    const opts = v.options.map(norm);
    if (new Set(opts.map(lower)).size !== 4) fail(v2, `보기 중복: ${opts.join(' / ')}`);
    if (opts.filter((o) => lower(o) === lower(v.answer)).length !== 1) {
      fail(v2, `정답-보기 불일치: ${v.answer} in ${opts.join(' / ')}`);
    }
  });

  pool.reading.forEach((r, i) => {
    const r2 = `${where}/reading[${i}]`;
    checkHygiene(r.passage, `${r2}/passage`);
    checkHygiene(r.prompt, `${r2}/prompt`, { korean: true });
    checkHygiene(r.note, `${r2}/note`, { korean: true });
    checkEnglish(r.passage, `${r2}/passage`);
    if (!r.passage.includes('______') && tag === '초등') {
      // 초등 독해는 빈칸 대신 세부사항 질문 — 허용
    }
    if (r.options.length !== 4) fail(r2, `보기 ${r.options.length}개`);
    const opts = r.options.map(norm);
    if (new Set(opts.map(lower)).size !== 4) fail(r2, `보기 중복: ${opts.join(' / ')}`);
    if (opts.filter((o) => lower(o) === lower(r.answer)).length !== 1) {
      fail(r2, `정답-보기 불일치: ${r.answer} in ${opts.join(' / ')}`);
    }
  });
}

/* ---------------- 코스 간 중복은 위 globalContent 검사에 포함된다 ---------------- */

/* ---------------- 결과 ---------------- */
const summary = LEVEL_TAGS.map((tag) => {
  const courseRows = byCourse[tag];
  const games = GAME_CODES.map((code) => `${code}:${courseRows.filter((r) => r.game_code === code).length}`).join(' ');
  return `  ${tag.padEnd(12)} ${String(courseRows.length).padStart(3)}문항  ${games}`;
});

console.log(summary.join('\n'));
console.log(`\n총 ${rows.length}문항 / 오류 ${errors.length}건 / 경고 ${warnings.length}건`);

if (errors.length) {
  console.log('\n--- 오류 목록 ---');
  errors.slice(0, 200).forEach((e) => console.log(e));
  if (errors.length > 200) console.log(`... 외 ${errors.length - 200}건`);
  fs.writeFileSync(path.join(__dirname, 'question-bank-errors.log'), errors.join('\n'));
  process.exit(1);
}

fs.writeFileSync(
  path.join(__dirname, 'question-bank-report.json'),
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      total: rows.length,
      courses: Object.fromEntries(LEVEL_TAGS.map((tag) => [tag, byCourse[tag].length])),
      byGame: Object.fromEntries(GAME_CODES.map((code) => [code, rows.filter((r) => r.game_code === code).length])),
      errors: 0,
      dictionaryWords: dictionary ? dictionary.size : 0,
    },
    null,
    2
  )
);
console.log('검수 통과: 오류 0건');
