/**
 * pictureCards.js — GAME-007(그림 보고 단어 고르기) 그림 카드 사전.
 *
 * 왜 필요한가
 *  · 문제 은행에는 그림 카드가 이모지인 문항(초등·교재용)과, 유의어 문항이라 카드가 영어 단어였던
 *    문항(중등·고등·수능·수능 교재용)이 섞여 있었다. 그래서 상위 코스에서는 "그림이 하나도 안 보이는"
 *    문제만 나왔다.
 *  · 이 파일은 카드(개념)마다 화면에 크게 보여 줄 그림(이모지)을 정해 둔다.
 *    → 모든 코스의 GAME-007 이 "그림 + 보기" 형태로 나온다.
 *
 * 고르는 기준
 *  · 보기 4개 중 정답에만 어울리는 그림이어야 한다(반의어·무관한 말과 헷갈리지 않게).
 *  · 휴대폰에서도 색이 살아 있는 이모지를 쓴다(외부 이미지 없이 번들 안에서 끝난다 → 깨진 이미지 0).
 */

/** 개념(카드 원문 소문자) → 그림 이모지 */
export const PICTURE_CARDS = {
  /* ── 중등: 유의어 카드 ── */
  achieve: '🏆', // succeed — 트로피를 든 성취
  avoid: '⛔', // stay away from — 들어가지 말라는 표지
  attend: '🎫', // go to — 행사 입장권
  improve: '📈', // make better — 올라가는 그래프
  protect: '🛡️', // keep safe — 방패
  require: '📋', // need — 꼭 필요한 목록
  suggest: '💡', // recommend — 아이디어 전구
  survive: '🚑', // stay alive — 구조된 생존자
  compare: '⚖️', // examine differences — 저울로 견주기
  discover: '🔍', // find out — 찾아낸 발견
  encourage: '💪', // give courage — 힘을 북돋기
  manage: '🎮', // control — 조종하는 손
  observe: '👀', // watch carefully — 자세히 보기
  prevent: '🛑', // stop — 정지 표지
  reduce: '📉', // make less / make smaller — 내려가는 그래프
  support: '🤝', // help — 도움의 악수
  allow: '✅', // let — 허락 체크
  refuse: '🙅', // say no — 손사래
  purchase: '🛒', // buy — 장바구니
  obtain: '🎁', // get — 받은 선물
  rapid: '⚡', // very fast — 번개
  ancient: '🏺', // very old — 고대 유물
  generous: '💝', // giving freely — 나눠 주는 마음

  /* ── 고등: 유의어 카드 ── */
  undermine: '⛏️', // weaken — 밑을 파서 약하게
  facilitate: '🛠️', // make easier — 일을 쉽게 하는 공구
  persistent: '⏳', // continuing — 계속 흐르는 모래시계
  coherent: '🧩', // logically consistent — 맞춰진 퍼즐
  indifferent: '😐', // unconcerned — 무관심한 표정
  ambiguous: '❓', // unclear — 모호한 물음표
  apparent: '👁️', // obvious — 누구나 보이는 눈
  assess: '📊', // evaluate — 평가 막대그래프
  comprehensive: '🗂️', // complete — 빠짐없이 담은 서류함
  contradict: '↔️', // deny — 반대 방향
  crucial: '⭐', // essential — 꼭 필요한 별
  demonstrate: '🎬', // show — 보여 주는 장면
  eliminate: '🗑️', // remove — 없애는 휴지통
  inevitable: '⏰', // unavoidable / certain to happen — 피할 수 없는 때
  prohibit: '🚭', // forbid — 금지 표지
  reveal: '🔓', // make known — 열린 자물쇠
  reluctant: '😒', // unwilling — 내키지 않는 표정
  feasible: '👍', // possible — 해낼 수 있다
  redundant: '🔁', // unnecessary repetition — 반복 화살표
  scrutinize: '🔬', // examine closely — 현미경으로 관찰
  advocate: '📣', // support — 외치는 확성기
  precarious: '⚠️', // unsafe — 위험 경고
  concise: '✂️', // brief and clear — 잘라 낸 짧은 글

  /* ── 수능: 유의어 카드 ── */
  ubiquitous: '🌍', // everywhere — 어디에나 있는 지구
  resilient: '🌱', // able to recover — 다시 자라는 새싹
  meticulous: '🔎', // very careful — 돋보기로 꼼꼼히
  pragmatic: '🧰', // practical — 실용적인 공구함
  profound: '🌊', // deep — 깊은 바다
  plausible: '🤔', // believable — 그럴듯하다고 생각
  arbitrary: '🎲', // random — 주사위
  arduous: '⛰️', // difficult — 힘겨운 산
  benevolent: '💗', // kind — 따뜻한 마음
  candid: '😊', // honest / honest and direct — 솔직한 얼굴
  compelling: '📢', // convincing — 설득하는 확성기
  cynical: '🤨', // distrustful — 못 믿겠는 표정
  detrimental: '☠️', // harmful — 해로운 표시
  diligent: '📚', // hardworking — 열심히 공부
  scarce: '🏜️', // not enough / hard to find — 메마른 사막
  stagnant: '💤', // not growing — 멈춰 버린 상태
  deteriorate: '📉', // get worse — 떨어지는 그래프
  impartial: '⚖️', // fair — 한쪽으로 기울지 않은 저울
  tedious: '🥱', // boring — 지루한 하품
  lucrative: '💰', // profitable — 돈이 되는
  vital: '❤️', // essential — 꼭 필요한 심장

  /* ── 수능 교재용: 유의어 카드 ── */
  adhere: '📜', // follow — 규칙을 따르는 문서
  alleviate: '🩹', // ease — 아픔을 덜어 주는 반창고
  articulate: '🗣️', // express clearly — 또렷하게 말하기
  augment: '➕', // increase — 더하기
  bolster: '🏋️', // strengthen — 힘을 키우기
  curtail: '✂️', // reduce — 줄여 자르기
  deter: '🚧', // discourage — 막는 차단봉
  distort: '🪞', // misrepresent — 비뚤어진 거울
  elicit: '🎣', // draw out — 끌어내는 낚싯대
  endorse: '👍', // approve — 좋다고 인정
  erode: '🌊', // wear away — 깎아 내는 파도
  foster: '🌻', // encourage — 키워 주는 해바라기
  implement: '⚙️', // put into practice — 실제로 돌리는 톱니
  prone: '🤕', // likely — 잘 다치는
  yield: '🌾', // produce — 거둬들인 곡식
};

/**
 * 카드 원문에 알맞은 그림을 돌려준다.
 * @param {string} card 문제의 card 값 (이모지이거나 영어 개념어)
 * @returns {{emoji:string, fromEmoji:boolean}}
 */
export function pictureFor(card) {
  const value = String(card || '').trim();
  if (!value) return { emoji: '🖼️', fromEmoji: false };
  // 이미 이모지(글자 없음)면 그대로 쓴다.
  if (!/[a-z]/i.test(value)) return { emoji: value, fromEmoji: true };
  const emoji = PICTURE_CARDS[value.toLowerCase()];
  return { emoji: emoji || '🖼️', fromEmoji: false };
}

/** 그림 카드가 그림으로 보이는지 (사전에 없는 개념어인지 확인용) */
export function hasPicture(card) {
  const value = String(card || '').trim();
  if (!value) return false;
  if (!/[a-z]/i.test(value)) return true;
  return !!PICTURE_CARDS[value.toLowerCase()];
}
