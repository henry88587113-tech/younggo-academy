# -*- coding: utf-8 -*-
"""플레이온 문제 풀 확장 — 초등·중등·고등·수능 각 grammar +10 · visual +8 · reading +8."""
import io, re, json, sys

BASE = 'src/data/questionBank'

def js(s):
    return json.dumps(s, ensure_ascii=False)

def g(text, answer, options, note):
    return "    { text: %s, answer: %s, options: [%s], note: %s }," % (
        js(text), js(answer), ', '.join(js(o) for o in options), js(note))

def v(card, answer, options, note):
    return "    { card: %s, answer: %s, options: [%s], note: %s }," % (
        js(card), js(answer), ', '.join(js(o) for o in options), js(note))

def r(passage, prompt, answer, options, note):
    return (
        "    {\n"
        "      passage: %s,\n      prompt: %s,\n      answer: %s,\n      options: [%s],\n      note: %s,\n    },"
        % (js(passage), js(prompt), js(answer), ', '.join(js(o) for o in options), js(note))
    )

DATA = {}

# ───────────────────────── 초등 ─────────────────────────
DATA['elementary'] = {
 'grammar': [
  g('They ___ soccer every Saturday.', 'play', ['play', 'plays', 'playing', 'played'], '복수 주어 They 뒤에는 동사원형 play를 씁니다.'),
  g('My brother ___ a new bike.', 'has', ['has', 'have', 'having', 'had'], '3인칭 단수 주어에는 has를 씁니다.'),
  g('There ___ a cat under the table.', 'is', ['is', 'are', 'am', 'be'], '단수 명사 a cat 뒤에는 is를 씁니다.'),
  g('I ___ ten years old.', 'am', ['am', 'is', 'are', 'be'], '주어 I 뒤의 be동사는 am입니다.'),
  g('He ___ TV after dinner.', 'watches', ['watches', 'watch', 'watching', 'watched'], '3인칭 단수 주어 He 뒤 동사에는 -es를 붙입니다.'),
  g('We ___ to the zoo last Sunday.', 'went', ['went', 'go', 'goes', 'going'], 'last Sunday는 과거이므로 went를 씁니다.'),
  g('___ she like apples?', 'Does', ['Does', 'Do', 'Is', 'Are'], '3인칭 단수 주어의 일반동사 의문문은 Does로 시작합니다.'),
  g('I ___ my homework now.', 'am doing', ['am doing', 'do', 'does', 'did'], 'now가 있으므로 현재진행형 am doing입니다.'),
  g('These ___ my new shoes.', 'are', ['are', 'is', 'am', 'be'], '복수를 가리키는 These 뒤에는 are를 씁니다.'),
  g('She can ___ very fast.', 'run', ['run', 'runs', 'running', 'to run'], '조동사 can 뒤에는 동사원형을 씁니다.'),
 ],
 'visual': [
  v('🍌', 'banana', ['banana', 'apple', 'orange', 'grape'], '🍌는 banana(바나나)입니다.'),
  v('🚗', 'car', ['car', 'bus', 'bike', 'train'], '🚗는 car(자동차)입니다.'),
  v('🐦', 'bird', ['bird', 'fish', 'cat', 'dog'], '🐦는 bird(새)입니다.'),
  v('🍚', 'rice', ['rice', 'bread', 'cake', 'egg'], '🍚는 rice(밥)입니다.'),
  v('🌧️', 'rainy', ['rainy', 'sunny', 'windy', 'snowy'], '🌧️는 rainy(비 오는)입니다.'),
  v('👟', 'shoes', ['shoes', 'hat', 'coat', 'bag'], '👟는 shoes(신발)입니다.'),
  v('🏥', 'hospital', ['hospital', 'school', 'bank', 'market'], '🏥는 hospital(병원)입니다.'),
  v('🎸', 'guitar', ['guitar', 'piano', 'drum', 'flute'], '🎸는 guitar(기타)입니다.'),
 ],
 'reading': [
  r('The sun is very hot today. Mina wears a hat and drinks water.',
    '글을 읽고 답하세요. 오늘 Mina가 하는 일은?', '모자를 쓰고 물을 마신다',
    ['모자를 쓰고 물을 마신다', '우산을 쓰고 밖에 나간다', '따뜻한 코트를 입는다', '눈사람을 만든다'],
    'wears a hat and drinks water → 모자를 쓰고 물을 마십니다.'),
  r("Tom's birthday is in May. He likes chocolate cake.",
    '글을 읽고 답하세요. Tom이 좋아하는 것은?', '초콜릿 케이크',
    ['초콜릿 케이크', '과일 주스', '아이스크림', '치즈 빵'],
    'He likes chocolate cake → 초콜릿 케이크를 좋아합니다.'),
  r('The bus stops in front of the school at eight.',
    '글을 읽고 답하세요. 버스는 어디에 서나요?', '학교 앞',
    ['학교 앞', '병원 앞', '공원 안', '가게 뒤'],
    'stops in front of the school → 학교 앞에 섭니다.'),
  r('I have two cats. They are white and brown.',
    '글을 읽고 답하세요. 고양이의 색은?', '흰색과 갈색',
    ['흰색과 갈색', '검은색과 회색', '노란색과 초록색', '파란색과 빨간색'],
    'They are white and brown → 흰색과 갈색입니다.'),
  r('Jina helps her mother in the kitchen. She washes the dishes.',
    '글을 읽고 답하세요. Jina가 돕는 일은?', '설거지',
    ['설거지', '빨래', '청소', '요리 심부름'],
    'She washes the dishes → 설거지를 돕습니다.'),
  r('It is snowing. The children make a snowman.',
    '글을 읽고 답하세요. 아이들이 만드는 것은?', '눈사람',
    ['눈사람', '모래성', '종이비행기', '나무집'],
    'make a snowman → 눈사람을 만듭니다.'),
  r('We go to the beach in summer. We swim and play in the sand.',
    '글을 읽고 답하세요. 여름에 하는 일은?', '수영하고 모래에서 논다',
    ['수영하고 모래에서 논다', '눈싸움을 한다', '단풍을 본다', '스케이트를 탄다'],
    'We swim and play in the sand → 수영하고 모래에서 놉니다.'),
  r('The museum is closed on Monday. It opens at ten on other days.',
    '글을 읽고 답하세요. 월요일의 박물관은?', '문을 닫는다',
    ['문을 닫는다', '아홉 시에 연다', '밤에만 연다', '무료로 연다'],
    'closed on Monday → 월요일에는 문을 닫습니다.'),
 ],
}

# ───────────────────────── 중등 ─────────────────────────
DATA['middle'] = {
 'grammar': [
  g('She ___ in Busan since she was a child.', 'has lived', ['lives', 'lived', 'has lived', 'living'], 'since ~(과거부터 지금까지)와 함께 현재완료 has lived를 씁니다.'),
  g('The game ___ because of the rain.', 'was canceled', ['canceled', 'was canceled', 'cancels', 'canceling'], '경기는 취소되는 대상이므로 수동태 was canceled입니다.'),
  g('I do not know ___ he will come.', 'if', ['that', 'if', 'what', 'which'], '~인지 아닌지를 나타내는 간접의문문에는 if를 씁니다.'),
  g('He is the most talented player ___ I have ever seen.', 'that', ['who', 'that', 'which', 'what'], '최상급 뒤의 관계대명사는 that을 씁니다.'),
  g('We should leave now ___ we want to catch the train.', 'if', ['if', 'unless', 'although', 'because of'], '뒤에 절이 오고 조건을 나타내므로 if가 맞습니다.'),
  g('Neither the teacher nor the students ___ ready.', 'were', ['was', 'were', 'is', 'has'], 'neither A nor B에서는 가까운 B(the students)에 동사를 맞춥니다.'),
  g('The book ___ I borrowed from the library was interesting.', 'which', ['who', 'which', 'whose', 'where'], '사물 선행사 뒤 목적격 관계대명사는 which입니다.'),
  g('I am looking forward to ___ from you.', 'hearing', ['hear', 'hearing', 'heard', 'hears'], 'look forward to에서 to는 전치사이므로 동명사 hearing이 옵니다.'),
  g('She asked me ___ I had finished the report.', 'whether', ['that', 'whether', 'what', 'which'], '예·아니오로 답하는 간접의문문에는 whether를 씁니다.'),
  g('If I ___ more time, I would learn the guitar.', 'had', ['have', 'had', 'has', 'having'], '가정법 과거에서는 if절에 과거형 had를 씁니다.'),
 ],
 'visual': [
  v('reduce', 'make smaller', ['make smaller', 'make bigger', 'add more', 'keep same'], 'reduce = make smaller (줄이다)'),
  v('allow', 'let', ['let', 'stop', 'ask', 'hide'], 'allow = let (허락하다)'),
  v('refuse', 'say no', ['say no', 'say yes', 'agree', 'accept'], 'refuse = say no (거절하다)'),
  v('purchase', 'buy', ['buy', 'sell', 'borrow', 'lend'], 'purchase = buy (사다)'),
  v('require', 'need', ['need', 'give', 'forget', 'lose'], 'require = need (필요로 하다)'),
  v('rapid', 'very fast', ['very fast', 'very slow', 'very quiet', 'very old'], 'rapid = very fast (빠른)'),
  v('ancient', 'very old', ['very old', 'very new', 'very small', 'very bright'], 'ancient = very old (고대의)'),
  v('generous', 'giving freely', ['giving freely', 'keeping everything', 'very shy', 'easily angry'], 'generous = giving freely (관대한)'),
 ],
 'reading': [
  r('The school gym will be closed for repairs next week. Students can use the park across the street instead.',
    '학생들은 다음 주에 어디를 이용할 수 있나요?', '길 건너 공원',
    ['길 건너 공원', '학교 체육관', '도서관', '수영장'],
    '체육관이 수리로 닫히므로 길 건너 공원을 쓰라고 했습니다.'),
  r('Jin usually takes the bus, but today he walked to school because the bus was late.',
    'Jin이 오늘 걸어간 이유는?', '버스가 늦었기 때문이다',
    ['버스가 늦었기 때문이다', '버스를 놓쳤기 때문이다', '날씨가 좋았기 때문이다', '자전거가 고장 났기 때문이다'],
    'because the bus was late → 버스가 늦었기 때문입니다.'),
  r('Wash your hands before you eat. This simple habit prevents many illnesses.',
    '이 글의 주제로 가장 알맞은 것은?', '손 씻기의 중요성',
    ['손 씻기의 중요성', '아침 식사의 필요성', '운동의 효과', '약 복용 방법'],
    '식사 전 손 씻기가 질병을 막는다는 내용이 중심입니다.'),
  r('Our class will visit the science museum on Friday. Please bring a packed lunch and wear comfortable shoes.',
    '금요일에 준비해야 하는 것은?', '도시락과 편한 신발',
    ['도시락과 편한 신발', '우산과 장갑', '수영복과 수건', '교과서와 공책'],
    'bring a packed lunch and wear comfortable shoes 라고 안내했습니다.'),
  r('Many people buy new phones every year, even when their old phones still work. This creates a large amount of electronic waste.',
    '이 글에서 걱정하는 것은?', '전자 쓰레기의 증가',
    ['전자 쓰레기의 증가', '휴대폰 가격의 상승', '인터넷 속도의 저하', '수리점의 부족'],
    '새 휴대폰 구매가 전자 쓰레기를 늘린다는 내용입니다.'),
  r('The library extended its opening hours during exams. More students now study there late in the evening.',
    '도서관이 시험 기간에 한 일은?', '개관 시간을 연장했다',
    ['개관 시간을 연장했다', '문을 일찍 닫았다', '좌석을 줄였다', '새 책을 팔았다'],
    'extended its opening hours during exams → 시험 기간에 시간을 늘렸습니다.'),
  r('Mina wanted to join the school band, but she had never played an instrument. She started learning the drums in March and gave her first performance in June.',
    'Mina에 대해 알 수 있는 것은?', '짧은 기간에 연주를 시작해 발표했다',
    ['짧은 기간에 연주를 시작해 발표했다', '3월에 밴드를 그만두었다', '드럼을 오래 배웠다', '공연을 한 번도 하지 않았다'],
    '3월에 배우기 시작해 6월에 첫 공연을 했습니다.'),
  r('Recycling one aluminum can saves enough energy to run a television for three hours.',
    '이 글에서 강조하는 것은?', '알루미늄 재활용의 에너지 절약 효과',
    ['알루미늄 재활용의 에너지 절약 효과', '텔레비전 시청 시간', '캔 생산 비용의 증가', '재활용의 어려움'],
    '재활용이 에너지를 절약한다는 점을 강조합니다.'),
 ],
}

# ───────────────────────── 고등 ─────────────────────────
DATA['high'] = {
 'grammar': [
  g('The scientist, ___ research changed medicine, won the prize.', 'whose', ['who', 'whose', 'which', 'that'], '소유격 관계대명사 whose가 research 앞에 옵니다.'),
  g('___ having little experience, she handled the crisis well.', 'Despite', ['Although', 'Despite', 'Because', 'However'], '뒤에 명사구(having little experience)가 오므로 전치사 Despite가 맞습니다.'),
  g('Hardly ___ the door when the phone rang.', 'had I closed', ['I had closed', 'had I closed', 'I closed', 'did I close'], 'Hardly가 문두에 오면 had가 주어 앞으로 도치됩니다.'),
  g('It is essential that the data ___ carefully.', 'be checked', ['is checked', 'be checked', 'was checked', 'checks'], 'It is essential that + 주어 + (should) be p.p. 형태입니다.'),
  g('So rapidly ___ that few could follow him.', 'did he speak', ['he spoke', 'did he speak', 'he did speak', 'spoke he'], 'so + 부사가 문두에 오면 조동사가 주어 앞에 옵니다.'),
  g('Each of the participants ___ a certificate.', 'received', ['received', 'receive', 'were received', 'receiving'], 'each of + 복수명사는 단수로 받으므로 received입니다.'),
  g('Only after the meeting ___ the real problem.', 'did we understand', ['we understood', 'did we understand', 'we did understand', 'understood we'], 'Only + 부사구가 문두에 오면 주절이 도치됩니다.'),
  g('The proposal is said ___ next month.', 'to be reviewed', ['to review', 'to be reviewed', 'reviewing', 'reviewed'], '제안서는 검토되는 대상이므로 is said to be reviewed입니다.'),
  g('___ it not for her help, we would have failed.', 'Were', ['If', 'Were', 'Had', 'Should'], 'Were it not for ~ = If it were not for ~ 의 도치입니다.'),
  g('He talks as though he ___ everything.', 'knew', ['knows', 'knew', 'know', 'knowing'], 'as though 뒤 가정법에서는 과거형 knew를 씁니다.'),
 ],
 'visual': [
  v('ambiguous', 'unclear', ['unclear', 'obvious', 'certain', 'exact'], 'ambiguous = unclear (모호한)'),
  v('feasible', 'possible', ['possible', 'impossible', 'expensive', 'useless'], 'feasible = possible (실현 가능한)'),
  v('redundant', 'unnecessary repetition', ['unnecessary repetition', 'new information', 'clear meaning', 'short summary'], 'redundant = unnecessary repetition (불필요한 반복)'),
  v('scrutinize', 'examine closely', ['examine closely', 'ignore completely', 'copy exactly', 'hide quickly'], 'scrutinize = examine closely (면밀히 조사하다)'),
  v('advocate', 'support', ['support', 'oppose', 'deny', 'delay'], 'advocate = support (옹호하다)'),
  v('precarious', 'unsafe', ['unsafe', 'stable', 'comfortable', 'permanent'], 'precarious = unsafe (위태로운)'),
  v('inevitable', 'certain to happen', ['certain to happen', 'easy to avoid', 'hard to see', 'rarely true'], 'inevitable = certain to happen (피할 수 없는)'),
  v('concise', 'brief and clear', ['brief and clear', 'long and detailed', 'loud and rude', 'slow and quiet'], 'concise = brief and clear (간결한)'),
 ],
 'reading': [
  r('The new policy was intended to help small shops. ______, it raised their costs.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'However',
    ['However', 'Therefore', 'For example', 'In addition'],
    '도우려던 정책이 오히려 비용을 올렸다는 반대 흐름이므로 However입니다.'),
  r('Many cities plant trees along busy roads. Trees absorb dust and noise, and they make streets cooler in summer.',
    '이 글의 주제로 가장 알맞은 것은?', '가로수가 주는 이점',
    ['가로수가 주는 이점', '도시 교통의 문제', '여름철 폭염의 원인', '나무 심는 비용'],
    '가로수가 먼지와 소음을 줄이고 거리를 시원하게 한다는 내용입니다.'),
  r('Jina always arrives early for meetings, but today she was twenty minutes late.',
    'Jina에 대해 추론할 수 있는 것은?', '오늘 예상하지 못한 일이 있었다',
    ['오늘 예상하지 못한 일이 있었다', '요즘 회의를 자주 빠진다', '회의 시간을 잊었다', '항상 늦게 온다'],
    '평소와 달리 늦었으므로 예상치 못한 일이 있었음을 추론할 수 있습니다.'),
  r('Learning a language requires ______ practice; short but regular study beats long sessions once a week.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'regular',
    ['regular', 'rare', 'sudden', 'silent'],
    '짧아도 규칙적인 공부가 낫다는 문맥이므로 regular입니다.'),
  r('The workshop is open to all students, but seats are limited to twenty. Registration closes on Friday.',
    '워크숍에 대해 알 수 있는 것은?', '정원이 20명으로 제한되어 있다',
    ['정원이 20명으로 제한되어 있다', '신청이 다음 주까지다', '교사만 참석할 수 있다', '좌석 제한이 없다'],
    'seats are limited to twenty → 정원이 20명입니다.'),
  r('The company stopped advertising in print and moved its budget online. Sales ______ within two months.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'increased',
    ['increased', 'disappeared', 'stopped', 'copied'],
    '광고를 온라인으로 옮긴 뒤 매출이 늘었다는 긍정적 결과가 자연스럽습니다.'),
  r('Some birds sing louder in cities than in forests, possibly to be heard over traffic noise.',
    '이 글의 주제로 가장 알맞은 것은?', '도시 소음과 새의 노래',
    ['도시 소음과 새의 노래', '숲에서 사는 새의 수', '교통 소음 줄이는 방법', '새의 먹이 습관'],
    '도시에서 새가 더 크게 우는 이유를 소음과 연결하고 있습니다.'),
  r('Although the two plans look similar, they differ ______ in cost.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'greatly',
    ['greatly', 'hardly', 'suddenly', 'quietly'],
    '비슷해 보이지만 비용에서 크게 다르다는 대조이므로 greatly입니다.'),
 ],
}

# ───────────────────────── 수능 ─────────────────────────
DATA['suneung'] = {
 'grammar': [
  g('The extent ___ which social media shapes opinion is debated.', 'to', ['to', 'in', 'on', 'at'], 'to the extent that/which ~ = ~하는 정도. 전치사 to를 씁니다.'),
  g('___ the risks involved, the project went ahead.', 'Despite', ['Although', 'Despite', 'Because', 'Unless'], '뒤에 명사구(the risks involved)가 오므로 전치사 Despite입니다.'),
  g('No sooner had the results been announced ___ criticism began.', 'than', ['when', 'than', 'then', 'that'], 'No sooner ~ than … 구문입니다.'),
  g('The more closely we examine the data, ___ surprising it becomes.', 'the more', ['more', 'the more', 'most', 'the most'], 'the + 비교급, the + 비교급 구문이므로 the more입니다.'),
  g('It was not until 1990 ___ the law was changed.', 'that', ['when', 'that', 'which', 'then'], 'It was not until ~ that 강조 구문입니다.'),
  g('Should the deadline ___ extended, we will inform you.', '[be]'.strip('[]'), ['be', 'is', 'was', 'been'], 'Should + 주어 + 동사원형 = If + 주어 + should 의 도치입니다.'),
  g('The theory, ___ has been challenged for decades, remains influential.', 'which', ['that', 'which', 'what', 'who'], '콤마 뒤 계속적 용법의 주격 관계대명사는 which입니다.'),
  g('Rarely ___ such a convincing argument.', 'have we heard', ['we have heard', 'have we heard', 'we heard', 'did we hear'], '부정 부사 Rarely가 문두에 오면 주어·동사가 도치됩니다.'),
  g('The report is believed ___ before the meeting.', 'to have been submitted', ['to submit', 'to have been submitted', 'submitting', 'submitted'], 'is believed to have been p.p. = ~되었다고 여겨진다.'),
  g('What matters is not how long we live ___ how well we live.', 'but', ['and', 'but', 'or', 'so'], 'not A but B = A가 아니라 B 구문입니다.'),
 ],
 'visual': [
  v('plausible', 'believable', ['believable', 'impossible', 'obvious', 'boring'], 'plausible = believable (그럴듯한)'),
  v('deteriorate', 'get worse', ['get worse', 'improve', 'stay same', 'disappear'], 'deteriorate = get worse (악화되다)'),
  v('impartial', 'fair', ['fair', 'biased', 'angry', 'silent'], 'impartial = fair (공정한)'),
  v('profound', 'deep', ['deep', 'shallow', 'quick', 'loud'], 'profound = deep (심오한)'),
  v('contradict', 'say the opposite', ['say the opposite', 'agree fully', 'repeat exactly', 'forget quickly'], 'contradict = say the opposite (반박하다)'),
  v('scarce', 'hard to find', ['hard to find', 'easy to get', 'very cheap', 'always ready'], 'scarce = hard to find (부족한)'),
  v('lucrative', 'profitable', ['profitable', 'harmful', 'illegal', 'temporary'], 'lucrative = profitable (수익성 있는)'),
  v('vital', 'essential', ['essential', 'optional', 'minor', 'useless'], 'vital = essential (필수적인)'),
 ],
 'reading': [
  r('The value of a scientific claim lies not in its certainty but in its ______ to testing.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'openness',
    ['openness', 'resistance', 'similarity', 'length'],
    '과학적 주장의 가치는 검증에 열려 있는 데 있다는 문맥입니다.'),
  r('Historical accounts are written by people who choose what to include. What is left out may matter as much as what is recorded.',
    '이 글의 주제로 가장 알맞은 것은?', '기록에서 빠진 것의 중요성',
    ['기록에서 빠진 것의 중요성', '역사가의 글쓰기 실력', '기록 보관소의 부족', '역사 교육의 필요성'],
    '무엇이 빠졌는지가 기록된 것만큼 중요하다는 내용입니다.'),
  r('The village built a bridge across the river. A year later, the school on the other side had twice as many students.',
    '이 글에서 추론할 수 있는 것은?', '다리 덕분에 학교에 다니기 쉬워졌다',
    ['다리 덕분에 학교에 다니기 쉬워졌다', '학교가 문을 닫았다', '마을 사람들이 줄었다', '강이 말라 버렸다'],
    '다리 건설 뒤 학생 수가 두 배가 된 것으로 보아 접근성이 좋아졌습니다.'),
  r('Although automation removes some jobs, it also creates new ones; the difficulty lies in the ______ between the two.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'transition',
    ['transition', 'similarity', 'absence', 'silence'],
    '일자리가 사라지고 새로 생기는 사이의 이행이 어렵다는 문맥입니다.'),
  r("Critics argue that standardized tests measure preparation, not intelligence, and therefore should not ______ a student's potential.",
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'define',
    ['define', 'ignore', 'reduce', 'divide'],
    '시험이 학생의 가능성을 규정해서는 안 된다는 주장입니다.'),
  r('In dense cities, rooftops are unused space. Some cities now turn them into gardens that cool buildings and grow food.',
    '이 글의 주제로 가장 알맞은 것은?', '도시 옥상 공간의 새로운 활용',
    ['도시 옥상 공간의 새로운 활용', '도시 인구 밀도의 문제', '건물 냉방비의 증가', '식량 수입의 필요성'],
    '옥상을 정원으로 바꾸는 새로운 활용이 중심 내용입니다.'),
  r('Sales of printed dictionaries fell sharply after 2010, while free online dictionaries grew. Publishers began offering apps instead of new editions.',
    '출판사들이 한 일로 알맞은 것은?', '디지털 앱을 내놓았다',
    ['디지털 앱을 내놓았다', '종이 사전을 더 만들었다', '사전 가격을 올렸다', '온라인 사전을 사들였다'],
    'Publishers began offering apps → 앱을 제공하기 시작했습니다.'),
  r('The assumption that economic growth automatically improves well-being is ______; growth can bring stress and inequality as well.',
    '빈칸에 들어갈 말로 가장 알맞은 것은?', 'questionable',
    ['questionable', 'undeniable', 'temporary', 'accidental'],
    '성장이 스트레스와 불평등도 가져올 수 있으므로 그 가정은 의심스럽다는 문맥입니다.'),
 ],
}

def insert_items(src, key, items):
    start = src.index('  %s: [' % key)
    end = src.index('\n  ],', start)
    block = '\n'.join(items)
    return src[:end] + '\n' + block + src[end:]

for course, groups in DATA.items():
    path = '%s/%s.js' % (BASE, course)
    s = io.open(path, encoding='utf-8').read()
    for key, items in groups.items():
        s = insert_items(s, key, items)
    io.open(path, 'w', encoding='utf-8').write(s)
    print(course, {k: len(v) for k, v in groups.items()})
