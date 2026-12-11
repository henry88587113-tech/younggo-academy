/**
 * readingShadowing.js — 읽기 쉐도잉(가사 싱크형 따라 읽기) 연습 지문.
 *
 * · 코스: 초등 · 중등 · 고등 · 수능 (학교 레벨 4코스)
 * · 각 코스마다 대화 2편 + 짧은 지문 1편
 * · 각 줄: en(영어 원문) · hint(한국어 읽기 힌트) · ko(짧은 뜻)
 *
 * 서버 비용 0원 — 음성은 브라우저 Web Speech(TTS/STT)만 사용한다.
 */

export const READING_COURSES = [
  {
    key: '초등',
    label: '초등',
    desc: '짧은 문장 · 생활 대화',
    accent: 'emerald',
    pieces: [
      {
        id: 'el-new-friend',
        title: 'A New Friend',
        type: '대화',
        scene: '새 학기 아침, 교실 앞',
        lines: [
          { en: 'Hi! Are you new here?', hint: '하이! 아 유 뉴 히어?', ko: '안녕! 여기 새로 왔어?' },
          { en: 'Yes, I am. My name is Emma.', hint: '예스, 아이 앰. 마이 네임 이즈 에마.', ko: '응, 맞아. 내 이름은 에마야.' },
          { en: "Nice to meet you, Emma. I'm Jinu.", hint: '나이스 투 밋 유, 에마. 아임 지누.', ko: '만나서 반가워, 에마. 나는 지누야.' },
          { en: 'Nice to meet you, too. Is this your class?', hint: '나이스 투 밋 유, 투. 이즈 디스 유어 클래스?', ko: '나도 반가워. 여기가 네 반이야?' },
          { en: 'Yes. We have art class today.', hint: '예스. 위 해브 아트 클래스 투데이.', ko: '응. 오늘 미술 수업이 있어.' },
          { en: 'Great! I love drawing.', hint: '그레이트! 아이 러브 드로잉.', ko: '좋아! 나는 그림 그리는 걸 좋아해.' },
          { en: 'Then you will love our teacher.', hint: '덴 유 윌 러브 아워 티처.', ko: '그럼 우리 선생님도 좋아하게 될 거야.' },
        ],
      },
      {
        id: 'el-my-dog',
        title: 'My Dog Bomi',
        type: '지문',
        scene: '우리 집 강아지 이야기',
        lines: [
          { en: 'I have a small dog. Her name is Bomi.', hint: '아이 해브 어 스몰 도그. 허 네임 이즈 보미.', ko: '나는 작은 강아지가 있어. 이름은 보미야.' },
          { en: 'Bomi is white and very soft.', hint: '보미 이즈 화이트 앤 베리 소프트.', ko: '보미는 하얗고 아주 부드러워.' },
          { en: 'She likes to run in the park.', hint: '시 라익스 투 런 인 더 파크.', ko: '그녀는 공원에서 뛰는 걸 좋아해.' },
          { en: 'Every morning, we walk together.', hint: '에브리 모닝, 위 워크 투게더.', ko: '매일 아침 우리는 함께 걸어.' },
          { en: 'She can jump very high.', hint: '시 캔 점프 베리 하이.', ko: '그녀는 아주 높이 뛸 수 있어.' },
          { en: 'When I come home, she wags her tail.', hint: '웬 아이 컴 홈, 시 왜그즈 허 테일.', ko: '내가 집에 오면 그녀는 꼬리를 흔들어.' },
          { en: 'Bomi is my best friend.', hint: '보미 이즈 마이 베스트 프렌드.', ko: '보미는 나의 가장 친한 친구야.' },
        ],
      },
      {
        id: 'el-lunch',
        title: 'Lunch Time',
        type: '대화',
        scene: '점심시간, 급식실',
        lines: [
          { en: "It's twelve o'clock. Time for lunch!", hint: '잇츠 트웰브 어클락. 타임 포 런치!', ko: '12시야. 점심시간!' },
          { en: 'What did you bring today?', hint: '왓 디드 유 브링 투데이?', ko: '오늘 뭐 가져왔어?' },
          { en: 'I brought rice and eggs.', hint: '아이 브로트 라이스 앤 에그즈.', ko: '난 밥이랑 달걀을 가져왔어.' },
          { en: 'It smells good. Can I try some?', hint: '잇 스멜즈 굿. 캔 아이 트라이 썸?', ko: '냄새 좋다. 조금 먹어 봐도 돼?' },
          { en: 'Sure. Here you are.', hint: '슈어. 히어 유 아.', ko: '그럼. 여기 있어.' },
          { en: "Thank you! It's delicious.", hint: '땡큐! 잇츠 딜리셔스.', ko: '고마워! 맛있어.' },
          { en: "Let's eat together again tomorrow.", hint: '렛츠 잇 투게더 어게인 투모로우.', ko: '내일도 같이 먹자.' },
        ],
      },
    ],
  },
  {
    key: '중등',
    label: '중등',
    desc: '일상 대화 · 짧은 편지글',
    accent: 'sky',
    pieces: [
      {
        id: 'mid-festival',
        title: 'The School Festival',
        type: '대화',
        scene: '축제 전날, 음악실',
        lines: [
          { en: 'Are you ready for the school festival?', hint: '아 유 레디 포 더 스쿨 페스티벌?', ko: '학교 축제 준비됐어?' },
          { en: 'Almost. We still need to practice our song.', hint: '얼모스트. 위 스틸 니드 투 프랙티스 아워 송.', ko: '거의. 우리는 아직 노래 연습이 필요해.' },
          { en: 'How long have you been practicing?', hint: '하우 롱 해브 유 빈 프랙티싱?', ko: '얼마나 연습했어?' },
          { en: 'For two weeks. The chorus is still difficult.', hint: '포 투 윅스. 더 코러스 이즈 스틸 디피컬트.', ko: '2주 동안. 후렴이 아직 어려워.' },
          { en: 'Do not worry. You sounded great yesterday.', hint: '돈트 워리. 유 사운디드 그레이트 예스터데이.', ko: '걱정 마. 어제 아주 좋았어.' },
          { en: 'Thanks. Will you come to watch us?', hint: '땡스. 윌 유 컴 투 와치 어스?', ko: '고마워. 우리 공연 보러 올 거야?' },
          { en: 'Of course. I will be in the front row.', hint: '오브 코스. 아일 비 인 더 프론트 로우.', ko: '당연하지. 맨 앞줄에 있을게.' },
        ],
      },
      {
        id: 'mid-letter',
        title: 'A Letter from Grandma',
        type: '지문',
        scene: '할머니의 손편지',
        lines: [
          { en: 'Last week, I received a letter from my grandmother.', hint: '라스트 윅, 아이 리시브드 어 레터 프롬 마이 그랜드마더.', ko: '지난주에 할머니께 편지를 받았다.' },
          { en: 'She still writes with a pen, not a phone.', hint: '시 스틸 라이츠 위드 어 펜, 낫 어 폰.', ko: '할머니는 아직도 휴대폰이 아니라 펜으로 쓴다.' },
          { en: 'Her handwriting is small and neat.', hint: '허 핸드라이팅 이즈 스몰 앤 니트.', ko: '할머니의 글씨는 작고 단정하다.' },
          { en: 'She asked how my studies were going.', hint: '시 애스크트 하우 마이 스터디즈 워 고잉.', ko: '할머니는 내 공부가 어떻게 되어 가는지 물으셨다.' },
          { en: 'She also told me to eat breakfast every day.', hint: '시 올소 톨드 미 투 잇 브렉퍼스트 에브리 데이.', ko: '또 매일 아침을 먹으라고 하셨다.' },
          { en: 'I wrote back right away.', hint: '아이 로트 백 라이트 어웨이.', ko: '나는 바로 답장을 썼다.' },
          { en: 'Some words feel warmer on paper.', hint: '썸 워즈 필 워머 온 페이퍼.', ko: '어떤 말은 종이 위에서 더 따뜻하게 느껴진다.' },
        ],
      },
      {
        id: 'mid-book',
        title: 'Choosing a Book',
        type: '대화',
        scene: '도서관, 책을 고르며',
        lines: [
          { en: 'I need a book for my book report.', hint: '아이 니드 어 북 포 마이 북 리포트.', ko: '독후감 쓸 책이 필요해.' },
          { en: 'What kind of stories do you like?', hint: '왓 카인드 오브 스토리즈 두 유 라이크?', ko: '어떤 이야기를 좋아해?' },
          { en: 'I enjoy mysteries with a clever ending.', hint: '아이 인조이 미스터리즈 위드 어 클레버 엔딩.', ko: '반전이 있는 추리 소설이 좋아.' },
          { en: 'Then try this one. The last chapter surprised me.', hint: '덴 트라이 디스 원. 더 라스트 챕터 서프라이즈드 미.', ko: '그럼 이걸 읽어 봐. 마지막 장에 놀랐어.' },
          { en: 'Is it difficult to read?', hint: '이즈 잇 디피컬트 투 리드?', ko: '읽기 어려워?' },
          { en: 'Not really. The sentences are short.', hint: '낫 리얼리. 더 센텐시즈 아 숏.', ko: '그렇게 어렵지 않아. 문장이 짧아.' },
          { en: 'Perfect. I will borrow it this afternoon.', hint: '퍼펙트. 아일 바로우 잇 디스 애프터눈.', ko: '완벽해. 오늘 오후에 빌릴게.' },
        ],
      },
    ],
  },
  {
    key: '고등',
    label: '고등',
    desc: '설명 지문 · 진로 대화',
    accent: 'violet',
    pieces: [
      {
        id: 'high-habits',
        title: 'Small Habits, Big Change',
        type: '지문',
        scene: '습관에 대한 짧은 설명문',
        lines: [
          { en: 'Most people believe that success requires one huge decision.', hint: '모스트 피플 빌리브 댓 석세스 리콰이어즈 원 휴지 디시전.', ko: '대부분의 사람들은 성공에 한 번의 거대한 결심이 필요하다고 믿는다.' },
          { en: 'In reality, it is usually the result of small habits repeated daily.', hint: '인 리얼리티, 잇 이즈 유주얼리 더 리절트 오브 스몰 해빗츠 리피티드 데일리.', ko: '실제로 그것은 매일 반복되는 작은 습관들의 결과인 경우가 많다.' },
          { en: 'Reading ten pages a day seems unimportant at first.', hint: '리딩 텐 페이지즈 어 데이 심즈 언임포턴트 앳 퍼스트.', ko: '하루에 열 쪽을 읽는 것은 처음엔 중요하지 않아 보인다.' },
          { en: 'However, it becomes more than three thousand pages in a year.', hint: '하우에버, 잇 비컴즈 모어 댄 쓰리 싸우전드 페이지즈 인 어 이어.', ko: '그러나 1년이면 3천 쪽이 넘는다.' },
          { en: 'The same principle applies to exercise and studying.', hint: '더 세임 프린서플 어플라이즈 투 엑서사이즈 앤 스터딩.', ko: '같은 원리가 운동과 공부에도 적용된다.' },
          { en: 'The difficult part is continuing when no one is watching.', hint: '더 디피컬트 파트 이즈 컨티뉴잉 웬 노 원 이즈 와칭.', ko: '어려운 부분은 아무도 보지 않을 때 계속하는 것이다.' },
          { en: 'That quiet repetition is what finally shapes who we are.', hint: '댓 콰이엇 레피티션 이즈 왓 파이널리 셰입스 후 위 아.', ko: '바로 그 조용한 반복이 결국 우리가 누구인지를 만든다.' },
        ],
      },
      {
        id: 'high-dream',
        title: 'Talking About Dreams',
        type: '대화',
        scene: '진로 상담 시간',
        lines: [
          { en: 'Have you decided what you want to study?', hint: '해브 유 디사이디드 왓 유 원트 투 스터디?', ko: '무엇을 공부하고 싶은지 정했니?' },
          { en: 'I am thinking about environmental engineering.', hint: '아임 씽킹 어바웃 인바이런멘털 엔지니어링.', ko: '환경공학을 생각하고 있어요.' },
          { en: 'That is interesting. What made you choose it?', hint: '댓 이즈 인터레스팅. 왓 메이드 유 추즈 잇?', ko: '흥미롭구나. 왜 그걸 선택했니?' },
          { en: 'I want to design clean water systems for small towns.', hint: '아이 원트 투 디자인 클린 워터 시스템즈 포 스몰 타운즈.', ko: '작은 마을을 위한 깨끗한 물 시스템을 설계하고 싶어요.' },
          { en: 'It sounds challenging, but meaningful.', hint: '잇 사운즈 챌린징, 벗 미닝풀.', ko: '어려워 보이지만 의미 있는 일이구나.' },
          { en: 'My parents want me to become a doctor, though.', hint: '마이 페어런츠 원트 미 투 비컴 어 닥터, 도우.', ko: '그래도 부모님은 제가 의사가 되길 원하세요.' },
          { en: 'Explain your plan calmly. They will listen.', hint: '익스플레인 유어 플랜 캄리. 데이 윌 리슨.', ko: '네 계획을 차분히 설명해 봐. 분명히 들어주실 거야.' },
        ],
      },
      {
        id: 'high-sleep',
        title: 'The Science of Sleep',
        type: '지문',
        scene: '수면과 기억에 대한 설명문',
        lines: [
          { en: 'For a long time, sleep was considered a waste of time.', hint: '포 어 롱 타임, 슬립 워즈 컨시더드 어 웨이스트 오브 타임.', ko: '오랫동안 잠은 시간 낭비로 여겨졌다.' },
          { en: 'Modern research shows the opposite.', hint: '모던 리서치 쇼즈 더 오퍼짓.', ko: '현대의 연구는 그 반대를 보여 준다.' },
          { en: 'While we sleep, the brain organizes what we learned during the day.', hint: '와일 위 슬립, 더 브레인 오거나이즈즈 왓 위 런드 듀링 더 데이.', ko: '우리가 자는 동안 뇌는 낮에 배운 것을 정리한다.' },
          { en: 'Memories are moved from short-term to long-term storage.', hint: '메모리즈 아 무브드 프롬 숏텀 투 롱텀 스토리지.', ko: '기억은 단기 저장소에서 장기 저장소로 옮겨진다.' },
          { en: 'One night of poor sleep can reduce attention by thirty percent.', hint: '원 나잇 오브 푸어 슬립 캔 리듀스 어텐션 바이 써티 퍼센트.', ko: '하룻밤의 수면 부족도 집중력을 30퍼센트 떨어뜨릴 수 있다.' },
          { en: 'Students who sleep enough also remember more the next day.', hint: '스튜던츠 후 슬립 이너프 올소 리멤버 모어 더 넥스트 데이.', ko: '충분히 잔 학생들은 다음 날 더 많이 기억한다.' },
          { en: 'Sleep is not a pause from learning; it is part of it.', hint: '슬립 이즈 낫 어 포즈 프롬 러닝; 잇 이즈 파트 오브 잇.', ko: '잠은 학습의 중단이 아니라 학습의 일부다.' },
        ],
      },
    ],
  },
  {
    key: '수능',
    label: '수능',
    desc: '고난도 지문 · 논리 독해',
    accent: 'rose',
    pieces: [
      {
        id: 'sun-choice',
        title: 'The Paradox of Choice',
        type: '지문',
        scene: '선택과 결정에 대한 지문',
        lines: [
          { en: 'We often assume that more choices always lead to better decisions.', hint: '위 오픈 어슘 댓 모어 초이시즈 올웨이즈 리드 투 베터 디시전즈.', ko: '우리는 선택지가 많을수록 더 좋은 결정을 한다고 흔히 가정한다.' },
          { en: 'Yet studies show that too many options can make people hesitate.', hint: '옛 스터디즈 쇼 댓 투 매니 옵션즈 캔 메이크 피플 헤지테이트.', ko: '그러나 연구는 선택지가 너무 많으면 사람들이 망설이게 된다고 보여 준다.' },
          { en: 'When thirty kinds of jam were displayed, fewer customers bought any.', hint: '웬 써티 카인즈 오브 잼 워 디스플레이드, 퓨어 커스터머즈 보트 애니.', ko: '잼 30종을 진열했을 때 오히려 구매하는 손님이 줄었다.' },
          { en: 'The abundance of options increased the fear of choosing wrong.', hint: '디 어번던스 오브 옵션즈 인크리스트 더 피어 오브 추징 롱.', ko: '넘치는 선택지가 잘못 고를까 봐 하는 두려움을 키운 것이다.' },
          { en: 'This does not mean we should avoid choice altogether.', hint: '디스 더즈 낫 민 위 슈드 어보이드 초이스 올투게더.', ko: '그렇다고 선택 자체를 피해야 한다는 뜻은 아니다.' },
          { en: 'It means we need simple rules for filtering what truly matters.', hint: '잇 민즈 위 니드 심플 룰즈 포 필터링 왓 트루리 매터즈.', ko: '정말 중요한 것을 걸러 낼 단순한 기준이 필요하다는 뜻이다.' },
        ],
      },
      {
        id: 'sun-trees',
        title: 'Why Cities Need Trees',
        type: '지문',
        scene: '도시 녹지에 대한 지문',
        lines: [
          { en: 'A city of concrete slowly loses its ability to breathe.', hint: '어 시티 오브 콘크리트 슬로울리 루즈즈 잇츠 어빌리티 투 브리드.', ko: '콘크리트로 뒤덮인 도시는 서서히 숨 쉴 힘을 잃는다.' },
          { en: 'Trees cool the streets by releasing water through their leaves.', hint: '트리즈 쿨 더 스트리츠 바이 릴리싱 워터 스루 데어 리브즈.', ko: '나무는 잎을 통해 물을 내보내 거리를 시원하게 만든다.' },
          { en: 'A single large tree can lower nearby temperatures by several degrees.', hint: '어 싱글 라지 트리 캔 로우어 니어바이 템퍼러처즈 바이 세버럴 디그리즈.', ko: '큰 나무 한 그루는 주변 온도를 몇 도나 낮춘다.' },
          { en: 'They also absorb dust and noise, making streets healthier and quieter.', hint: '데이 올소 업소브 더스트 앤 노이즈, 메이킹 스트리츠 헬씨어 앤 콰이어터.', ko: '먼지와 소음도 흡수해 거리를 더 건강하고 조용하게 만든다.' },
          { en: 'Yet many cities remove trees to make room for parking lots.', hint: '옛 매니 시티즈 리무브 트리즈 투 메이크 룸 포 파킹 랏츠.', ko: '그러나 많은 도시가 주차장 자리를 만들려고 나무를 걷어 낸다.' },
          { en: 'Short-term convenience creates long-term loss.', hint: '숏텀 컨비니언스 크리에이츠 롱텀 로스.', ko: '단기적 편리함이 장기적 손실을 만든다.' },
          { en: 'In the end, greenery is not decoration; it is infrastructure.', hint: '인 디 엔드, 그리너리 이즈 낫 데커레이션; 잇 이즈 인프라스트럭처.', ko: '결국 녹지는 장식이 아니라 기반 시설이다.' },
        ],
      },
      {
        id: 'sun-failure',
        title: 'Learning from Failure',
        type: '지문',
        scene: '실수와 성장에 대한 지문',
        lines: [
          { en: 'Students who fear mistakes often avoid challenging tasks.', hint: '스튜던츠 후 피어 미스테익스 오픈 어보이드 챌린징 태스크스.', ko: '실수를 두려워하는 학생들은 어려운 과제를 피하는 경우가 많다.' },
          { en: 'They choose easy questions in order to protect their confidence.', hint: '데이 추즈 이지 퀘스천즈 인 오더 투 프로텍트 데어 컨피던스.', ko: '자신감을 지키려고 쉬운 문제를 고른다.' },
          { en: 'However, growth happens only when the task is slightly beyond reach.', hint: '하우에버, 그로쓰 해픈즈 온리 웬 더 태스크 이즈 슬라이틀리 비욘드 리치.', ko: '그러나 성장은 과제가 손에 살짝 닿지 않을 때만 일어난다.' },
          { en: 'Psychologists call this the desirable difficulty.', hint: '사이콜로지스츠 콜 디스 더 디자이러블 디피컬티.', ko: '심리학자들은 이것을 바람직한 어려움이라 부른다.' },
          { en: 'A wrong answer followed by reflection is worth more than an easy success.', hint: '어 롱 앤서 팔로우드 바이 리플렉션 이즈 워쓰 모어 댄 언 이지 썩세스.', ko: '오답을 하고 곱씹는 것이 쉬운 성공보다 가치 있다.' },
          { en: 'Teachers should therefore reward the attempt, not only the result.', hint: '티처즈 슈드 데어포어 리워드 디 어템프트, 낫 온리 더 리절트.', ko: '그래서 교사는 결과뿐 아니라 시도도 격려해야 한다.' },
        ],
      },
    ],
  },
];

export const READING_COURSE_KEYS = READING_COURSES.map((c) => c.key);

export function getReadingCourse(key) {
  return READING_COURSES.find((c) => c.key === key) || READING_COURSES[0];
}

export const READING_ACCENT = {
  emerald: { chip: 'bg-emerald-500', ring: 'ring-emerald-400/40', glow: 'from-emerald-500/25' },
  sky: { chip: 'bg-sky-500', ring: 'ring-sky-400/40', glow: 'from-sky-500/25' },
  violet: { chip: 'bg-violet-500', ring: 'ring-violet-400/40', glow: 'from-violet-500/25' },
  rose: { chip: 'bg-rose-500', ring: 'ring-rose-400/40', glow: 'from-rose-500/25' },
};

/** 영어 문장과 인식된 문장의 단어 일치율(순서 반영 LCS) — 간단한 발음 정확도 */
export function gradeShadowing(targetEn, spoken) {
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z' ]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  const a = norm(targetEn);
  const b = norm(spoken);
  if (!a.length || !b.length) return { score: 0, matched: 0, total: a.length, missing: a, extra: b };
  // LCS
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const matched = dp[a.length][b.length];
  const score = Math.round((matched / Math.max(a.length, b.length)) * 100);
  const used = new Set();
  const missing = a.filter((w) => {
    const idx = b.findIndex((x, i) => x === w && !used.has(i));
    if (idx >= 0) { used.add(idx); return false; }
    return true;
  });
  return { score, matched, total: a.length, missing: missing.slice(0, 6), extra: [] };
}

export function shadowFeedback(score) {
  if (score >= 90) return { label: '완벽해요!', tone: 'text-emerald-300' };
  if (score >= 70) return { label: '아주 좋아요', tone: 'text-emerald-300' };
  if (score >= 45) return { label: '조금 더 또박또박', tone: 'text-amber-300' };
  return { label: '다시 한 번 읽어 볼까요?', tone: 'text-rose-300' };
}
