/**
 * extraGames.js — 영고(speak-young-go)에만 있던 게임 10종의 코스별 콘텐츠.
 *
 * 영고의 게임 15종 중 플레이온에 없던 게임을 같은 문제 은행 구조로 옮기면서,
 * 문제 은행의 기존 풀(words · sentences · grammar · reading)로 만들 수 없는
 * 콘텐츠(동의어 · 문맥 · 문장 패턴 · 문장 늘리기)만 이 파일에 모았다.
 *
 *  - synonyms   동의어 찾기        (GAME-011)
 *  - context    문맥에 맞는 단어    (GAME-012)
 *  - patterns   문장 패턴 바꾸기    (GAME-013)
 *  - expansions 문장 패턴 훈련/늘리기 (GAME-014 · GAME-015)
 *
 * 카드 뒤집기(008) · 시간 제한 퀴즈(010) · 모의고사(016) · 따라 말하기(017) ·
 * 단어 빠르게(018)는 기존 풀에서 그대로 만든다(questionBank.js).
 *
 * 표기 원칙
 *  · 보기(distractors)는 정답과 뜻이 겹치지 않게 고른다 — 정답이 둘로 보이면 안 된다.
 *  · 모든 우리말은 띄어쓰기를 지킨다. (예: 자신감 있는, 전례 없는, 지속 가능한)
 */

/** 교재 코스는 같은 학교 급의 콘텐츠를 쓴다. */
export const BASE_LEVEL_OF = {
  초등: '초등',
  '초등 교재용': '초등',
  중등: '중등',
  고등: '고등',
  수능: '수능',
  '수능시험 교재용': '수능',
};

export const EXTRA = {
  초등: {
    // ── 동의어 찾기 ──────────────────────────────────────────────
    synonyms: [
      { word: 'happy', ko: '행복한', answer: 'glad', distractors: ['sad', 'angry', 'tired'], sentence: "The children were ___ to see the snow." },
      { word: 'big', ko: '큰', answer: 'large', distractors: ['small', 'short', 'thin'], sentence: "They live in a ___ house with ten rooms." },
      { word: 'small', ko: '작은', answer: 'little', distractors: ['huge', 'tall', 'wide'], sentence: "She has a ___ dog that fits in her bag." },
      { word: 'fast', ko: '빠른', answer: 'quick', distractors: ['slow', 'late', 'heavy'], sentence: "He gave a ___ answer before the teacher finished." },
      { word: 'smart', ko: '똑똑한', answer: 'clever', distractors: ['silly', 'lazy', 'shy'], sentence: "The ___ student solved the puzzle in a minute." },
      { word: 'pretty', ko: '예쁜', answer: 'beautiful', distractors: ['ugly', 'dirty', 'old'], sentence: "The garden looks ___ in spring." },
      { word: 'sad', ko: '슬픈', answer: 'unhappy', distractors: ['glad', 'excited', 'proud'], sentence: "He looked ___ after losing his wallet." },
      { word: 'noisy', ko: '시끄러운', answer: 'loud', distractors: ['quiet', 'calm', 'silent'], sentence: "The ___ music kept the neighbors awake." },
      { word: 'easy', ko: '쉬운', answer: 'simple', distractors: ['hard', 'busy', 'long'], sentence: "The test was ___, so everyone finished early." },
      { word: 'near', ko: '가까운', answer: 'close', distractors: ['far', 'deep', 'high'], sentence: "The station is ___ to my house — only two minutes." },
    ],

    // ── 문맥에 맞는 단어 찾기 ────────────────────────────────────
    context: [
      { sentence: 'I ___ an apple every day.', answer: 'eat', distractors: ['drink', 'read', 'draw'], ko: '나는 매일 사과를 먹는다.' },
      { sentence: 'She ___ the bus to school.', answer: 'takes', distractors: ['eats', 'reads', 'draws'], ko: '그녀는 버스를 타고 학교에 간다.' },
      { sentence: 'The ___ is shining brightly.', answer: 'sun', distractors: ['rain', 'snow', 'wind'], ko: '태양이 밝게 빛나고 있다.' },
      { sentence: 'My ___ is very cute.', answer: 'cat', distractors: ['desk', 'bus', 'pen'], ko: '내 고양이는 아주 귀엽다.' },
      { sentence: 'We drink ___ every morning.', answer: 'milk', distractors: ['bread', 'rice', 'cake'], ko: '우리는 매일 아침 우유를 마신다.' },
      { sentence: 'He lives in a big ___.', answer: 'house', distractors: ['star', 'bird', 'fish'], ko: '그는 큰 집에 산다.' },
      { sentence: 'The ___ is singing in the tree.', answer: 'bird', distractors: ['fish', 'egg', 'pen'], ko: '새가 나무에서 노래하고 있다.' },
      { sentence: 'I write with a ___.', answer: 'pencil', distractors: ['egg', 'milk', 'star'], ko: '나는 연필로 글을 쓴다.' },
      { sentence: 'The ___ is in the pond.', answer: 'fish', distractors: ['book', 'bag', 'snow'], ko: '물고기가 연못에 있다.' },
      { sentence: 'It is ___ today, so take an umbrella.', answer: 'rainy', distractors: ['sunny', 'windy', 'snowy'], ko: '오늘은 비가 오니 우산을 챙기세요.' },
    ],

    // ── 문장 패턴 바꾸기 (패턴 + 단어 → 문장) ───────────────────
    patterns: [
      {
        pattern: 'I will ___.',
        words: [
          { en: 'sleep', ko: '자다' },
          { en: 'eat', ko: '먹다' },
          { en: 'study', ko: '공부하다' },
          { en: 'run', ko: '달리다' },
          { en: 'swim', ko: '수영하다' },
          { en: 'read', ko: '읽다' },
        ],
      },
      {
        pattern: 'She likes ___.',
        words: [
          { en: 'apples', ko: '사과' },
          { en: 'books', ko: '책' },
          { en: 'music', ko: '음악' },
          { en: 'dogs', ko: '개' },
          { en: 'cake', ko: '케이크' },
          { en: 'milk', ko: '우유' },
        ],
      },
    ],

    // ── 문장 패턴 훈련 · 문장 늘리기 (5단계) ────────────────────
    expansions: [
      {
        steps: [
          { en: 'I eat.', ko: '나는 먹는다.' },
          { en: 'I eat rice.', ko: '나는 밥을 먹는다.' },
          { en: 'I eat rice every day.', ko: '나는 매일 밥을 먹는다.' },
          { en: 'I eat rice with my mom every day.', ko: '나는 매일 엄마와 밥을 먹는다.' },
          { en: 'I ate rice with my mom yesterday.', ko: '나는 어제 엄마와 밥을 먹었다.' },
        ],
      },
      {
        steps: [
          { en: 'I go.', ko: '나는 간다.' },
          { en: 'I go to school.', ko: '나는 학교에 간다.' },
          { en: 'I go to school by bus.', ko: '나는 버스를 타고 학교에 간다.' },
          { en: 'I go to school by bus every morning.', ko: '나는 매일 아침 버스를 타고 학교에 간다.' },
          { en: 'I went to school by bus this morning.', ko: '나는 오늘 아침 버스를 타고 학교에 갔다.' },
        ],
      },
      {
        steps: [
          { en: 'I like dogs.', ko: '나는 개를 좋아한다.' },
          { en: 'I like big dogs.', ko: '나는 큰 개를 좋아한다.' },
          { en: 'I like big dogs very much.', ko: '나는 큰 개를 아주 좋아한다.' },
          { en: 'I like big dogs very much at the park.', ko: '나는 공원에서 큰 개를 아주 좋아한다.' },
          { en: 'I liked big dogs very much when I was young.', ko: '나는 어렸을 때 큰 개를 아주 좋아했다.' },
        ],
      },
    ],
  },

  중등: {
    synonyms: [
      { word: 'achieve', ko: '성취하다', answer: 'accomplish', distractors: ['fail', 'avoid', 'delay'], sentence: "She worked hard to ___ her goal." },
      { word: 'decide', ko: '결정하다', answer: 'determine', distractors: ['hesitate', 'doubt', 'refuse'], sentence: "We must ___ the date before Friday." },
      { word: 'explain', ko: '설명하다', answer: 'clarify', distractors: ['confuse', 'hide', 'ignore'], sentence: "Could you ___ this rule in simple words for the new students?" },
      { word: 'improve', ko: '향상시키다', answer: 'enhance', distractors: ['worsen', 'reduce', 'damage'], sentence: "Reading every day will ___ your English skills, so you will be able to speak more confidently." },
      { word: 'protect', ko: '보호하다', answer: 'safeguard', distractors: ['attack', 'harm', 'ignore'], sentence: "Our first duty is to keep children safe, so we must ___ children from danger." },
      { word: 'require', ko: '요구하다', answer: 'demand', distractors: ['offer', 'donate', 'allow'], sentence: "This job will ___ strong communication skills." },
      { word: 'suggest', ko: '제안하다', answer: 'propose', distractors: ['reject', 'forbid', 'deny'], sentence: "The team wants to start the project early, so it will ___ a new plan at the meeting." },
      { word: 'create', ko: '창조하다', answer: 'produce', distractors: ['destroy', 'repeat', 'break'], sentence: "This factory uses robots to ___ 500 new cars a day from steel and plastic." },
      { word: 'discover', ko: '발견하다', answer: 'find', distractors: ['lose', 'hide', 'forget'], sentence: "Scientists often ___ new species in this forest." },
      { word: 'increase', ko: '증가하다', answer: 'grow', distractors: ['decrease', 'reduce', 'shrink'], sentence: "Online sales ___ by 20% every year." },
      { word: 'understand', ko: '이해하다', answer: 'comprehend', distractors: ['confuse', 'ignore', 'forget'], sentence: "Students must ___ the passage before answering." },
    ],

    context: [
      { sentence: 'We must ___ the environment for future generations.', answer: 'protect', distractors: ['destroy', 'pollute', 'ignore'], ko: '우리는 다음 세대를 위해 환경을 보호해야 한다.' },
      { sentence: 'The teacher ___ the grammar rule again in simple words, so everyone understood it.', answer: 'explained', distractors: ['forgot', 'hid', 'ignored'], ko: '선생님은 모두가 이해하도록 문법 규칙을 쉬운 말로 다시 설명했다.' },
      { sentence: 'Regular exercise can ___ your health.', answer: 'improve', distractors: ['damage', 'reduce', 'ignore'], ko: '규칙적인 운동은 건강을 향상시킬 수 있다.' },
      { sentence: 'She ___ her goals every year by planning step by step.', answer: 'achieves', distractors: ['avoids', 'refuses', 'forgets'], ko: '그녀는 단계별로 계획을 세워 매년 목표를 성취한다.' },
      { sentence: 'The company will ___ a new product at its factory next month and sell it in stores.', answer: 'produce', distractors: ['destroy', 'remove', 'hide'], ko: '그 회사는 다음 달 공장에서 신제품을 생산해 가게에서 팔 것이다.' },
      { sentence: 'He ___ the plan to the class.', answer: 'introduced', distractors: ['refused', 'forgot', 'denied'], ko: '그는 반 친구들에게 그 계획을 소개했다.' },
      { sentence: 'Many students ___ in the school festival.', answer: 'participate', distractors: ['refuse', 'forget', 'avoid'], ko: '많은 학생이 학교 축제에 참여한다.' },
      { sentence: 'Washing your hands can ___ illness.', answer: 'prevent', distractors: ['cause', 'spread', 'increase'], ko: '손을 씻으면 병을 예방할 수 있다.' },
      { sentence: 'The museum will ___ the painting to the public for the first time.', answer: 'reveal', distractors: ['conceal', 'cover', 'fold'], ko: '박물관은 그 그림을 처음으로 대중에게 공개할 것이다.' },
      { sentence: 'He ___ to the question politely.', answer: 'responded', distractors: ['ignored', 'refused', 'forgot'], ko: '그는 그 질문에 정중하게 응답했다.' },
    ],

    patterns: [
      {
        pattern: 'Can you ___?',
        words: [
          { en: 'help', ko: '돕다' },
          { en: 'wait', ko: '기다리다' },
          { en: 'sing', ko: '노래하다' },
          { en: 'cook', ko: '요리하다' },
          { en: 'drive', ko: '운전하다' },
          { en: 'swim', ko: '수영하다' },
        ],
      },
      {
        pattern: 'I have been ___ for two years.',
        words: [
          { en: 'studying', ko: '공부하는' },
          { en: 'working', ko: '일하는' },
          { en: 'learning', ko: '배우는' },
          { en: 'teaching', ko: '가르치는' },
          { en: 'traveling', ko: '여행하는' },
          { en: 'practicing', ko: '연습하는' },
        ],
      },
    ],

    expansions: [
      {
        steps: [
          { en: 'I study English.', ko: '나는 영어를 공부한다.' },
          { en: 'I study English every day.', ko: '나는 매일 영어를 공부한다.' },
          { en: 'I study English at the library every day.', ko: '나는 매일 도서관에서 영어를 공부한다.' },
          { en: 'I study English at the library with my friend every day.', ko: '나는 매일 친구와 도서관에서 영어를 공부한다.' },
          { en: 'I studied English at the library with my friend yesterday.', ko: '나는 어제 친구와 도서관에서 영어를 공부했다.' },
        ],
      },
      {
        steps: [
          { en: 'She is reading a book.', ko: '그녀는 책을 읽고 있다.' },
          { en: 'She is reading an interesting book.', ko: '그녀는 재미있는 책을 읽고 있다.' },
          { en: 'She is reading an interesting book in her room.', ko: '그녀는 자기 방에서 재미있는 책을 읽고 있다.' },
          { en: 'She is reading an interesting book in her room quietly.', ko: '그녀는 자기 방에서 재미있는 책을 조용히 읽고 있다.' },
          { en: 'She was reading an interesting book in her room quietly.', ko: '그녀는 자기 방에서 재미있는 책을 조용히 읽고 있었다.' },
        ],
      },
      {
        steps: [
          { en: 'He plays soccer.', ko: '그는 축구를 한다.' },
          { en: 'He plays soccer every weekend.', ko: '그는 주말마다 축구를 한다.' },
          { en: 'He plays soccer with his teammates every weekend.', ko: '그는 주말마다 팀 동료들과 축구를 한다.' },
          { en: 'He plays soccer with his teammates at the school field every weekend.', ko: '그는 주말마다 학교 운동장에서 팀 동료들과 축구를 한다.' },
          { en: 'He played soccer with his teammates at the school field last weekend.', ko: '그는 지난 주말 학교 운동장에서 팀 동료들과 축구를 했다.' },
        ],
      },
    ],
  },

  고등: {
    synonyms: [
      { word: 'undermine', ko: '약화시키다', answer: 'weaken', distractors: ['strengthen', 'support', 'improve'], sentence: "Constant criticism can ___ a child's confidence." },
      { word: 'ambiguous', ko: '모호한', answer: 'unclear', distractors: ['obvious', 'certain', 'precise'], sentence: "The instructions were so ___ that we did not know where to start." },
      { word: 'apparent', ko: '분명한', answer: 'evident', distractors: ['hidden', 'doubtful', 'vague'], sentence: "It was ___ from the data that sales had fallen." },
      { word: 'crucial', ko: '결정적인', answer: 'critical', distractors: ['minor', 'optional', 'trivial'], sentence: "Sleep is ___ for healthy brain function." },
      { word: 'diminish', ko: '감소시키다', answer: 'reduce', distractors: ['increase', 'expand', 'raise'], sentence: "Higher prices ___ demand for luxury goods." },
      { word: 'diverse', ko: '다양한', answer: 'varied', distractors: ['uniform', 'identical', 'limited'], sentence: "The city has a ___ population from over 60 countries." },
      { word: 'eliminate', ko: '제거하다', answer: 'remove', distractors: ['add', 'include', 'keep'], sentence: "The new filter can ___ 99% of dust from the air." },
      { word: 'emphasize', ko: '강조하다', answer: 'highlight', distractors: ['ignore', 'hide', 'reduce'], sentence: "Reports like this ___ the need for better safety training." },
      { word: 'inevitable', ko: '불가피한', answer: 'unavoidable', distractors: ['optional', 'unlikely', 'harmless'], sentence: "With that much rain, flooding was ___." },
      { word: 'obtain', ko: '얻다', answer: 'acquire', distractors: ['lose', 'give', 'miss'], sentence: "You need to ___ permission before entering the site." },
      { word: 'significant', ko: '중요한', answer: 'important', distractors: ['trivial', 'minor', 'useless'], sentence: "This study offers ___ evidence that the drug works." },
    ],

    context: [
      { sentence: 'The new policy may ___ the company\'s growth.', answer: 'undermine', distractors: ['promote', 'support', 'increase'], ko: '그 새 정책은 회사의 성장을 약화시킬 수 있다.' },
      { sentence: 'Her argument was so ___ that nobody could follow it.', answer: 'ambiguous', distractors: ['clear', 'obvious', 'precise'], ko: '그녀의 주장은 너무 모호해서 아무도 따라갈 수 없었다.' },
      { sentence: 'The evidence seems to ___ his claim.', answer: 'contradict', distractors: ['support', 'confirm', 'approve'], ko: '그 증거는 그의 주장을 반박하는 것 같다.' },
      { sentence: 'Scientists ___ the data carefully before publishing.', answer: 'analyzed', distractors: ['ignored', 'hid', 'destroyed'], ko: '과학자들은 발표 전에 그 자료를 주의 깊게 분석했다.' },
      { sentence: 'The committee will ___ the proposal next week.', answer: 'assess', distractors: ['ignore', 'cancel', 'hide'], ko: '위원회는 다음 주에 그 제안을 평가할 것이다.' },
      { sentence: 'The results ___ widely across regions, from 10% to 80%.', answer: 'vary', distractors: ['agree', 'match', 'remain'], ko: '결과는 지역에 따라 크게 다르다.' },
      { sentence: 'It is ___ to submit the form before Friday.', answer: 'essential', distractors: ['optional', 'useless', 'harmless'], ko: '금요일 전에 서식을 제출하는 것은 필수다.' },
      { sentence: 'The medicine can ___ the symptoms completely.', answer: 'eliminate', distractors: ['cause', 'increase', 'spread'], ko: '그 약은 증상을 완전히 없앨 수 있다.' },
      { sentence: 'He tried to ___ his mistake to the class.', answer: 'justify', distractors: ['deny', 'forget', 'repeat'], ko: '그는 반 친구들에게 자기 실수를 정당화하려 했다.' },
      { sentence: 'The two studies ___ each other on several points.', answer: 'contradict', distractors: ['support', 'confirm', 'approve'], ko: '그 두 연구는 여러 점에서 서로 모순된다.' },
    ],

    patterns: [
      {
        pattern: 'If I had more time, I would ___.',
        words: [
          { en: 'travel', ko: '여행하다' },
          { en: 'study', ko: '공부하다' },
          { en: 'exercise', ko: '운동하다' },
          { en: 'read', ko: '읽다' },
          { en: 'volunteer', ko: '봉사하다' },
          { en: 'paint', ko: '그리다' },
        ],
      },
      {
        pattern: 'It is important to ___.',
        words: [
          { en: 'practice', ko: '연습하다' },
          { en: 'prepare', ko: '준비하다' },
          { en: 'focus', ko: '집중하다' },
          { en: 'review', ko: '복습하다' },
          { en: 'communicate', ko: '소통하다' },
          { en: 'collaborate', ko: '협력하다' },
        ],
      },
    ],

    expansions: [
      {
        steps: [
          { en: 'The study found a difference.', ko: '그 연구는 차이를 발견했다.' },
          { en: 'The study found a significant difference.', ko: '그 연구는 중요한 차이를 발견했다.' },
          { en: 'The study found a significant difference between the two groups.', ko: '그 연구는 두 집단 사이에서 중요한 차이를 발견했다.' },
          { en: 'The recent study found a significant difference between the two groups.', ko: '최근 연구는 두 집단 사이에서 중요한 차이를 발견했다.' },
          { en: 'The recent study found no significant difference between the two groups.', ko: '최근 연구는 두 집단 사이에서 중요한 차이를 발견하지 못했다.' },
        ],
      },
      {
        steps: [
          { en: 'The company developed a plan.', ko: '그 회사는 계획을 세웠다.' },
          { en: 'The company developed a plan to reduce costs.', ko: '그 회사는 비용을 줄일 계획을 세웠다.' },
          { en: 'The company developed a detailed plan to reduce costs.', ko: '그 회사는 비용을 줄일 구체적인 계획을 세웠다.' },
          { en: 'The company developed a detailed plan to reduce costs last year.', ko: '그 회사는 작년에 비용을 줄일 구체적인 계획을 세웠다.' },
          { en: 'The company had developed a detailed plan to reduce costs before the meeting.', ko: '그 회사는 회의 전에 비용을 줄일 구체적인 계획을 세워 두었다.' },
        ],
      },
      {
        steps: [
          { en: 'The report was published.', ko: '그 보고서는 발표되었다.' },
          { en: 'The report was published online.', ko: '그 보고서는 온라인에 공개되었다.' },
          { en: 'The report was published online last week.', ko: '그 보고서는 지난주 온라인에 공개되었다.' },
          { en: 'The detailed report was published online last week.', ko: '자세한 보고서가 지난주 온라인에 공개되었다.' },
          { en: 'The detailed report, published online last week, attracted much attention.', ko: '지난주 온라인에 공개된 자세한 보고서는 큰 주목을 받았다.' },
        ],
      },
    ],
  },

  수능: {
    synonyms: [
      { word: 'ubiquitous', ko: '어디에나 있는', answer: 'omnipresent', distractors: ['rare', 'scarce', 'absent'], sentence: "Smartphones are ___ in modern cities." },
      { word: 'meticulous', ko: '꼼꼼한', answer: 'careful', distractors: ['careless', 'lazy', 'sloppy'], sentence: "The editor did a ___ check of every footnote." },
      { word: 'pragmatic', ko: '실용적인', answer: 'practical', distractors: ['idealistic', 'useless', 'abstract'], sentence: "She took a ___ approach and solved what could be solved today." },
      { word: 'arbitrary', ko: '자의적인', answer: 'random', distractors: ['planned', 'fixed', 'certain'], sentence: "The rules seem ___ — there is no clear principle behind them." },
      { word: 'arduous', ko: '힘든', answer: 'difficult', distractors: ['easy', 'simple', 'pleasant'], sentence: "The ___ climb left them exhausted." },
      { word: 'candid', ko: '솔직한', answer: 'frank', distractors: ['secretive', 'shy', 'rude'], sentence: "For once, the politician gave a ___ answer about his mistakes." },
      { word: 'detrimental', ko: '해로운', answer: 'harmful', distractors: ['helpful', 'harmless', 'useful'], sentence: "Too much screen time is ___ to children's eyesight." },
      { word: 'diligent', ko: '근면한', answer: 'hardworking', distractors: ['lazy', 'idle', 'careless'], sentence: "The ___ student reviewed her notes every night." },
      { word: 'exacerbate', ko: '악화시키다', answer: 'worsen', distractors: ['improve', 'ease', 'solve'], sentence: "Cutting the training budget would only ___ the shortage of nurses." },
      { word: 'futile', ko: '헛된', answer: 'useless', distractors: ['effective', 'fruitful', 'helpful'], sentence: "Trying to change his mind is ___ — he never listens." },
      { word: 'obsolete', ko: '구식의', answer: 'outdated', distractors: ['modern', 'current', 'essential'], sentence: "Fax machines are ___ in most offices now." },
      { word: 'notorious', ko: '악명 높은', answer: 'infamous', distractors: ['respected', 'praised', 'unknown'], sentence: "The street is ___ for its pickpockets." },
    ],

    context: [
      { sentence: 'Working from home has become ___ in many industries; nearly every company now offers it.', answer: 'ubiquitous', distractors: ['rare', 'illegal', 'temporary'], ko: '재택근무는 많은 산업에서 어디에나 있는 일이 되었다.' },
      { sentence: 'Her ___ attention to detail impressed the reviewers.', answer: 'meticulous', distractors: ['careless', 'casual', 'vague'], ko: '그녀의 꼼꼼한 세부 사항 관심은 심사자들을 감탄하게 했다.' },
      { sentence: 'The decision seemed ___ rather than based on clear rules.', answer: 'arbitrary', distractors: ['planned', 'logical', 'fair'], ko: '그 결정은 분명한 규칙에 근거하기보다 자의적으로 보였다.' },
      { sentence: 'The hike was so ___ that many gave up halfway.', answer: 'arduous', distractors: ['easy', 'short', 'pleasant'], ko: '그 등반은 너무 힘들어서 많은 사람이 중간에 포기했다.' },
      { sentence: 'The new regulation proved ___ to small businesses.', answer: 'detrimental', distractors: ['helpful', 'harmless', 'useful'], ko: '그 새 규정은 소상공인에게 해로운 것으로 드러났다.' },
      { sentence: 'His ___ effort over many years finally paid off.', answer: 'diligent', distractors: ['lazy', 'careless', 'brief'], ko: '그의 근면한 노력이 마침내 결실을 맺었다.' },
      { sentence: 'Cutting the budget would only ___ the problem, making it far worse.', answer: 'exacerbate', distractors: ['solve', 'ease', 'improve'], ko: '예산을 줄이면 문제를 악화시킬 뿐이다.' },
      { sentence: 'His efforts to persuade her proved ___, because she never changed her mind.', answer: 'futile', distractors: ['successful', 'fruitful', 'useful'], ko: '그들의 모든 시도는 헛된 것으로 드러났다.' },
      { sentence: 'Typewriters are now almost ___. No one uses them anymore.', answer: 'obsolete', distractors: ['modern', 'popular', 'essential'], ko: '타자기는 이제 거의 구식이 되었다.' },
      { sentence: 'The area is ___ for its frequent robberies.', answer: 'notorious', distractors: ['respected', 'praised', 'unknown'], ko: '그 지역은 잦은 강도 사건으로 악명이 높다.' },
    ],

    patterns: [
      {
        pattern: 'She is known to ___.',
        words: [
          { en: 'exaggerate', ko: '과장하다' },
          { en: 'negotiate', ko: '협상하다' },
          { en: 'emphasize', ko: '강조하다' },
          { en: 'analyze', ko: '분석하다' },
          { en: 'preserve', ko: '보존하다' },
          { en: 'predict', ko: '예측하다' },
        ],
      },
      {
        pattern: 'We need more data in order to ___.',
        words: [
          { en: 'validate', ko: '검증하다' },
          { en: 'interpret', ko: '해석하다' },
          { en: 'modify', ko: '수정하다' },
          { en: 'establish', ko: '확립하다' },
          { en: 'justify', ko: '정당화하다' },
          { en: 'illustrate', ko: '예시를 들다' },
        ],
      },
    ],

    expansions: [
      {
        steps: [
          { en: 'The theory was accepted.', ko: '그 이론은 받아들여졌다.' },
          { en: 'The theory was widely accepted.', ko: '그 이론은 널리 받아들여졌다.' },
          { en: 'The theory was widely accepted by scholars.', ko: '그 이론은 학자들에게 널리 받아들여졌다.' },
          { en: 'The theory was widely accepted by scholars until recently.', ko: '그 이론은 최근까지 학자들에게 널리 받아들여졌다.' },
          { en: 'The theory, once widely accepted by scholars, is now questioned.', ko: '한때 학자들에게 널리 받아들여졌던 그 이론은 이제 의문을 받고 있다.' },
        ],
      },
      {
        steps: [
          { en: 'The findings were published.', ko: '그 연구 결과는 발표되었다.' },
          { en: 'The findings were published in a journal.', ko: '그 연구 결과는 학술지에 발표되었다.' },
          { en: 'The unexpected findings were published in a leading journal.', ko: '예상 밖의 연구 결과가 주요 학술지에 발표되었다.' },
          { en: 'The unexpected findings were published in a leading journal last month.', ko: '예상 밖의 연구 결과가 지난달 주요 학술지에 발표되었다.' },
          { en: 'The unexpected findings, published in a leading journal last month, contradict earlier studies.', ko: '지난달 주요 학술지에 발표된 예상 밖의 연구 결과는 이전 연구와 모순된다.' },
        ],
      },
      {
        steps: [
          { en: 'The experiment was conducted.', ko: '그 실험은 수행되었다.' },
          { en: 'The experiment was conducted carefully.', ko: '그 실험은 신중하게 수행되었다.' },
          { en: 'The experiment was conducted carefully over three months.', ko: '그 실험은 석 달에 걸쳐 신중하게 수행되었다.' },
          { en: 'The experiment was conducted carefully over three months by the research team.', ko: '그 실험은 연구팀이 석 달에 걸쳐 신중하게 수행했다.' },
          { en: 'The experiment, conducted carefully over three months by the research team, produced unexpected results.', ko: '연구팀이 석 달에 걸쳐 신중하게 수행한 그 실험은 예상 밖의 결과를 낳았다.' },
        ],
      },
    ],
  },
};

export default EXTRA;
