/**
 * qa-game-language.mjs — 18종 게임의 "문제 문구 ↔ 보기/정답 언어 ↔ 규칙" 일치 전수 검사 (데이터 단위)
 *
 * 실행: node scripts/qa-game-language.mjs
 *
 * 영어 학원(플레이온) 게임은 모두 '우리말 문제 → 영어 정답' 또는 '영어 문제 → 우리말 뜻' 중
 * 한 방향으로만 물어야 한다. 문제 문구가 묻는 것과 보기·정답의 언어가 어긋나면 FAIL.
 */
import { buildLevelQuestionsAll, LEVEL_TAGS, PAIRS } from './_qa-lang-imports.mjs';

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;
const hasHangul = (s) => HANGUL.test(String(s || ''));
const hasLatin = (s) => LATIN.test(String(s || ''));
const koOnly = (s) => hasHangul(s) && !hasLatin(s);
const enOnly = (s) => hasLatin(s) && !hasHangul(s);

const rows = buildLevelQuestionsAll();
const problems = [];
const add = (row, msg) => problems.push(`${row.level_tag} ${row.id} [${row.game_code}] ${msg} :: ${String(row.question_text).slice(0, 60)}`);

const opts = (r) => [r.option_1, r.option_2, r.option_3, r.option_4].filter((v) => v != null && String(v).trim() !== '');

for (const r of rows) {
  const type = r.question_type;
  const q = String(r.question_text || '');
  const a = String(r.answer || '');

  if (!q || !a) add(r, '문제/정답 누락');

  switch (type) {
    case 'WORD_TYPING':
    case 'SPELLING':
      // 우리말 보고 영어 단어를 쓴다
      if (hasLatin(q)) add(r, `문제 문구에 영어가 섞임 (영어 단어를 그대로 보여 주면 정답 노출)`);
      if (!enOnly(a)) add(r, `정답이 영어 단어가 아님: ${a}`);
      break;

    case 'GRAMMAR_FILL':
      if (!q.includes('___')) add(r, '빈칸(___) 없음');
      if (!enOnly(a)) add(r, `정답이 영어가 아님: ${a}`);
      break;

    case 'SENTENCE_ORDER':
      if (hasLatin(q)) add(r, '우리말 문제에 영어가 섞임(정답 노출 위험)');
      if (!enOnly(a)) add(r, `정답이 영어 문장이 아님: ${a}`);
      break;

    case 'SENTENCE_BUILD':
      // GAME-013(문장 패턴 바꾸기)은 영어 패턴을 보여 주고 우리말 단어를 넣게 한다 — 정상.
      if (hasLatin(q) && !r.extra_data?.pattern) add(r, '우리말 문제에 영어가 섞임(정답 노출 위험)');
      if (!enOnly(a)) add(r, `정답이 영어 문장이 아님: ${a}`);
      break;

    case 'MULTIPLE_CHOICE':
    case 'TIMED_CHOICE':
    case 'SPEED_CHOICE':
      // '단어의 뜻은?' → 보기 우리말 / 독해·모의고사 → 지문 언어에 따른다
      if (opts(r).some((o) => hasLatin(o) && !hasHangul(o)) && !r.extra_data?.passage && /의 뜻은|뜻으로/.test(q)) {
        add(r, `뜻을 묻는데 보기가 영어: ${opts(r).join(' / ')}`);
      }
      if (/의 뜻은/.test(q) && !hasLatin(q)) add(r, `영어 단어를 물어야 하는데 문제에 영어가 없음: ${q}`);
      break;

    case 'VISUAL_CHOICE':
      if (!enOnly(a)) add(r, `정답이 영어가 아님: ${a}`);
      if (opts(r).some((o) => koOnly(o))) add(r, `그림 단어 보기에 우리말: ${opts(r).join(' / ')}`);
      break;

    case 'SYNONYM_CHOICE':
      if (!enOnly(a)) add(r, `정답이 영어가 아님: ${a}`);
      if (opts(r).some((o) => koOnly(o))) add(r, `동의어 보기에 우리말: ${opts(r).join(' / ')}`);
      if (!q.includes('___')) add(r, '문맥 빈칸(___) 없음');
      break;

    case 'CONTEXT_CHOICE':
      if (!enOnly(a)) add(r, `정답이 영어가 아님: ${a}`);
      if (!r.extra_data?.translation) add(r, '우리말 뜻(translation) 없음');
      break;

    case 'MOCK_CHOICE': {
      // 모의고사는 지문·문법·동의어·독해가 섞인다 — "정답과 보기의 언어"가 같은지만 본다
      const list = opts(r);
      const aKorean = koOnly(a);
      if (aKorean && list.some((o) => enOnly(o))) add(r, `정답은 우리말인데 영어 보기: ${list.join(' / ')}`);
      if (!aKorean && list.some((o) => koOnly(o))) add(r, `정답은 영어인데 우리말 보기: ${list.join(' / ')}`);
      break;
    }

    case 'LISTENING_CHOICE':
      if (!enOnly(r.extra_data?.speak_text || '')) add(r, '들려줄 영어 문장(speak_text) 없음');
      if (!hasHangul(a)) add(r, `정답(문장 뜻)이 우리말이 아님: ${a}`);
      if (opts(r).some((o) => enOnly(o))) add(r, `듣기 보기에 영어: ${opts(r).join(' / ')}`);
      break;

    case 'CARD_MATCH': {
      const pairs = r.extra_data?.pairs || [];
      if (pairs.length < 4) add(r, `카드 짝이 4쌍 미만: ${pairs.length}쌍`);
      if (pairs.some((p) => !enOnly(p.en) || !koOnly(p.ko))) add(r, '카드 짝의 영어/우리말이 뒤바뀜');
      // 화면에 정답 우리말을 그대로 띄우면 안 된다 — question_text 는 짝 찾기용으로만 쓴다
      if (!pairs.some((p) => p.ko === q && p.en === a)) add(r, '정답 짝이 카드에 없음');
      if (!(Number(r.extra_data?.seconds) >= 40)) add(r, `제한 시간 40초 미만: ${r.extra_data?.seconds}`);
      break;
    }

    case 'SPEAK_REPEAT':
      if (!enOnly(q)) add(r, `따라 말할 문장이 영어가 아님: ${q}`);
      break;

    default:
      add(r, `알 수 없는 유형: ${type}`);
  }

  // 보기 언어가 한 문항 안에서 뒤섞이면(영어 보기 + 우리말 보기) 정답이 둘로 보인다
  const list = opts(r);
  if (list.length) {
    const langs = new Set(list.map((o) => (koOnly(o) ? 'ko' : enOnly(o) ? 'en' : 'mix')));
    if (langs.size > 1) add(r, `보기 언어가 섞임: ${list.join(' / ')}`);
  }
}

const byGame = {};
rows.forEach((r) => { byGame[r.game_code] = (byGame[r.game_code] || 0) + 1; });
console.log(`총 ${rows.length}문항 · 코스 ${LEVEL_TAGS.length}개`);
console.log('게임별 문항:', Object.entries(byGame).map(([k, v]) => `${k.slice(5)}:${v}`).join(' '));
console.log(`\n언어·규칙 불일치: ${problems.length}건`);
const shown = problems.slice(0, 60);
shown.forEach((p) => console.log(' -', p));
if (problems.length > shown.length) console.log(` … 외 ${problems.length - shown.length}건`);
void PAIRS;
process.exit(problems.length ? 1 : 0);
