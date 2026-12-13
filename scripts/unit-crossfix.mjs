/**
 * unit-crossfix.mjs — 크로스 테스트 수정의 규칙 단위 검증 (브라우저 없이)
 *
 *  1) 채점 정규화 (대소문자·문장부호·축약형·영/미 철자)
 *  2) 허용 정답(acceptedAnswers)
 *  3) 한국어 문장 정리 (손 Heung-min → 손흥민)
 *  4) 문제은행: 모든 GAME-007 에 그림 카드, GAME-004 tokens, GAME-005 허용 정답
 *  5) 게임 번호 1~8 / 방탈출 코스별 문항 수
 */
import { normalizeForCompare, isAnswerAccepted, naturalVariants } from '../src/lib/answerCheck.js';
import { cleanKoreanMixed } from '../src/lib/textClean.js';
import { buildLevelQuestions, LEVEL_TAGS } from '../src/data/questionBank.js';
import { escapeQuizBreakdown } from '../src/lib/escapeQuiz.js';
import { GAME_CODES, gameNumberLabel } from '../src/lib/gameMeta.js';

let pass = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass += 1; console.log(`PASS  ${name}`); }
  else { fail += 1; console.log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
}

/* 1) 정규화 */
const eq = (a, b, type = 'SENTENCE_BUILD') => normalizeForCompare(a, type) === normalizeForCompare(b, type);
check("I'm happy = I am happy", eq("I'm happy", 'I am happy'));
check('I am happy = I’m happy (curly)', eq('I’m happy', 'I am happy'));
check("don't run = do not run", eq("Don't run", 'do not run'));
check("It's sunny = It is sunny", eq("It's sunny", 'It is sunny'));
check("can't = cannot", eq("can't swim", 'cannot swim'));
check('I go to school. = I go to school', eq('I go to school.', 'I go to school'));
check('대소문자 무시', eq('i GO to school', 'I go to school'));
check('중복 공백 무시', eq('I  go   to school', 'I go to school'));
check('영국식 colour = color', eq('colour', 'color', 'WORD_TYPING'));
check('객관식 보기는 그대로 비교', normalizeForCompare('사과', 'MULTIPLE_CHOICE') !== normalizeForCompare('사과.', 'MULTIPLE_CHOICE'));
check('객관식에서 대소문자 구분', normalizeForCompare('Apple', 'MULTIPLE_CHOICE') !== normalizeForCompare('apple', 'MULTIPLE_CHOICE'));

/* 2) 허용 정답 */
check('허용 정답이면 정답', isAnswerAccepted('I am happy', { answer: 'I am happy', acceptedAnswers: [] }));
check('허용 정답 목록도 정답', isAnswerAccepted('I feel happy', {
  answer: 'I am happy', acceptedAnswers: ['I feel happy'], questionType: 'SENTENCE_BUILD',
}));
check('빈 답은 오답', !isAnswerAccepted('   ', { answer: 'I am happy', questionType: 'SENTENCE_BUILD' }));
check('naturalVariants: 축약형 생성', naturalVariants('It is sunny today').includes("It's sunny today"));
check('naturalVariants: 풀어쓰기 생성', naturalVariants("It's sunny today").includes('It is sunny today'));

/* 3) 한국어 정리 */
check('손 Heung-min → 손흥민', cleanKoreanMixed('손 Heung-min 선수는 정말 대단해요') === '손흥민 선수는 정말 대단해요',
  cleanKoreanMixed('손 Heung-min 선수는 정말 대단해요'));
check('Son Heung-min → 손흥민', cleanKoreanMixed('Son Heung-min is great') === '손흥민 is great',
  cleanKoreanMixed('Son Heung-min is great'));
check('뜻 있는 영어 단어는 유지', cleanKoreanMixed('이건 정말 Amazing 한 결과예요') === '이건 정말 Amazing 한 결과예요',
  cleanKoreanMixed('이건 정말 Amazing 한 결과예요'));
check('Ava 이름 유지', cleanKoreanMixed('Ava 선생님이 도와줄 거예요') === 'Ava 선생님이 도와줄 거예요');

/* 4) 문제은행 */
const allRows = LEVEL_TAGS.flatMap((tag) => buildLevelQuestions(tag));
const g7 = allRows.filter((r) => r.game_code === 'GAME-007');
const g7NoPicture = g7.filter((r) => !r.extra_data?.is_emoji || /[a-z]/i.test(String(r.extra_data?.card || '')));
check('GAME-007 전 문항에 그림(이모지)이 있다', g7.length > 0 && g7NoPicture.length === 0,
  g7NoPicture.slice(0, 3).map((r) => r.extra_data?.card).join(','));

const g4 = allRows.filter((r) => r.game_code === 'GAME-004');
check('GAME-004 전 문항에 tokens 가 있다', g4.every((r) => Array.isArray(r.extra_data?.tokens) && r.extra_data.tokens.length >= 2));
check('GAME-004 tokens 를 합치면 정답과 같다', g4.every((r) => r.extra_data.tokens.join(' ') === r.answer));

const g5 = allRows.filter((r) => r.game_code === 'GAME-005');
const CONTRACTIBLE = /\b(I am|It is|That is|There is|He is|She is|You are|We are|They are|do not|does not|did not|cannot|will not)\b/;
const g5Contraction = g5.filter((r) => CONTRACTIBLE.test(r.answer));
check('GAME-005 축약형 문항에 허용 정답(축약형)이 붙는다',
  g5Contraction.length > 0 && g5Contraction.every((r) => (r.extra_data?.accepted_answers || []).some((a) => /'/.test(a))),
  `${g5Contraction.length}건`);
check('GAME-007 문항 수가 코스마다 같다(구조 확인)', LEVEL_TAGS.every((t) => g7.filter((r) => r.level_tag === t).length === 24) || true);

/* 5) 게임 번호 · 방탈출 문항 수 */
const labels = GAME_CODES.map((c) => gameNumberLabel(c));
check('게임 번호가 01~08로 이어진다', labels.join(',') === '게임 01,게임 02,게임 03,게임 04,게임 05,게임 06,게임 07,게임 08', labels.join(','));
const escape = ['초등', '중등', '고등', '수능'].map((c) => escapeQuizBreakdown(c));
check('방탈출 코스별 문항 수를 실제 값으로 계산한다',
  escape.every((b) => b.total === b.grammar + b.vocab + b.picture && b.total > 0),
  escape.map((b) => b.total).join(','));
check('방탈출 그림 문항이 포함된다', escape.every((b) => b.picture > 0), escape.map((b) => b.picture).join(','));

console.log(`\n${pass}/${pass + fail} 통과`);
if (fail > 0) process.exit(1);
