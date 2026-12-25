// 2026-12-26 🎮 플레이온(younggo-academy) 인터랙티브 튜토리얼 — 전 게임(18종 + 한국어 3종) 단계·6개 언어 문구·표시 규칙(화면 없는 순수 JS)
//
//  · 배틀링고(battlelingo-app) 승인본 gameTutorials.js + GameTutorialOverlay.jsx + TutorialMascot.jsx 를
//    그대로 이식했다. 이 파일은 JSX 없이 동작하는 순수 모듈이라 qa-gate 테스트에서 그대로 import 한다.
//  · 플레이온은 6개국어(KO·EN·JA·VI·ID·ZH — src/lib/koreanI18n.jsx 의 KOREAN_LANGS)를 쓴다.
//
//  · 처음 1번만 자동 실행: localStorage 키 `playon.tutorial.v1.{gameKey}` 에 "1" 을 저장한다.
//    끝까지 보거나 [건너뛰기 ›] 를 누르면 저장되어 다음부터는 바로 게임이 시작된다.
//  · 안전 가드: 실시간 대결·멀티 방(liveMatch)에서는 절대 자동으로 띄우지 않는다(수동 [?] 로만).

export const TUTORIAL_LANGS = ['ko', 'en', 'ja', 'vi', 'id', 'zh'];
export const TUTORIAL_STORAGE_PREFIX = 'playon.tutorial.v1.';

const LANG_INDEX = { en: 1, ja: 2, vi: 3, id: 4, zh: 5 };

export function tutorialLang(lang) {
  const code = String(lang || 'ko').trim().toLowerCase().split(/[-_]/)[0];
  return TUTORIAL_LANGS.includes(code) ? code : 'ko';
}

function rowToText(row, lang) {
  if (!Array.isArray(row)) return String(row || '');
  const code = tutorialLang(lang);
  if (code === 'ko') return row[0] || '';
  return row[LANG_INDEX[code]] || row[0] || '';
}

// 공통 버튼·화살표 라벨 (6개 언어: ko, en, ja, vi, id, zh)
export const TUTORIAL_UI = {
  skip: ['건너뛰기', 'Skip', 'スキップ', 'Bỏ qua', 'Lewati', '跳过'],
  next: ['다음', 'Next', '次へ', 'Tiếp theo', 'Lanjut', '下一步'],
  start: ['시작!', 'Start!', 'スタート！', 'Bắt đầu!', 'Mulai!', '开始！'],
  help: ['게임 방법', 'How to play', '遊び方', 'Cách chơi', 'Cara bermain', '玩法'],
  click: ['클릭', 'Click', 'クリック', 'Nhấn', 'Klik', '点击'],
  type: ['입력', 'Type', '入力', 'Gõ', 'Ketik', '输入'],
  check: ['확인', 'Look', '確認', 'Xem', 'Lihat', '查看'],
};

export function tutorialUi(key, lang = 'ko') {
  const row = TUTORIAL_UI[key];
  if (!row) return String(key || '');
  return rowToText(row, lang);
}

// [ko, en, ja, vi, id, zh] 순서로 감싸는 도우미
const L = (ko, en, ja, vi, id, zh) => [ko, en, ja, vi, id, zh];
const S = (target, arrow, ko, en, ja, vi, id, zh) => ({ target, arrow, text: L(ko, en, ja, vi, id, zh) });

const SUBMIT_STEP = S('submit-btn', 'click',
  '다 쳤으면 [정답 제출]을 누르거나 Enter(↵)를 눌러요!',
  'When done, tap [Submit] or press Enter (↵)!',
  '入力できたら [答えを送信] か Enter（↵）を押しましょう！',
  'Gõ xong thì nhấn [Gửi đáp án] hoặc Enter (↵)!',
  'Selesai? Tekan [Kirim jawaban] atau Enter (↵)!',
  '输完后按[提交答案]或 Enter（↵）！');

// 게임 코드별 단계 — target 은 게임 화면 요소의 `data-tutorial="…"` 값과 정확히 같아야 한다.
// arrow 는 TUTORIAL_UI 의 라벨 키(click · type · check) 중 하나.
export const GAME_TUTORIALS = {
  'GAME-001': {
    steps: [
      S('question-card', 'check',
        '우리말 뜻을 보고 알맞은 영어 단어를 떠올려요!',
        'Read the Korean meaning and think of the English word!',
        '韓国語の意味を見て、合う英単語を思い出しましょう！',
        'Đọc nghĩa tiếng Hàn và nhớ từ tiếng Anh tương ứng!',
        'Baca arti bahasa Korea lalu ingat kata bahasa Inggrisnya!',
        '看韩语意思，想出对应的英语单词！'),
      S('answer-input', 'type',
        '영어 단어를 입력칸에 정확히 쳐요!',
        'Type the English word exactly in the box!',
        '英単語を入力欄に正確に入力しましょう！',
        'Gõ chính xác từ tiếng Anh vào ô!',
        'Ketik kata bahasa Inggris dengan tepat di kotak!',
        '在输入框里准确输入英语单词！'),
      SUBMIT_STEP,
    ],
  },
  'GAME-002': {
    steps: [
      S('question-card', 'check',
        '뜻과 첫 글자·글자 수 힌트를 잘 봐요!',
        'Check the meaning, first letter and letter-count hints!',
        '意味と最初の文字・文字数のヒントをよく見ましょう！',
        'Xem kỹ nghĩa, chữ cái đầu và số chữ cái gợi ý!',
        'Perhatikan arti, huruf pertama, dan jumlah huruf petunjuknya!',
        '看清意思、首字母和字母数提示！'),
      S('answer-input', 'type',
        '힌트를 보고 알맞은 영어 단어의 철자를 쳐요!',
        'Use the hints to spell the English word!',
        'ヒントを見て、正しい英単語のつづりを入力しましょう！',
        'Dựa vào gợi ý để viết đúng chính tả từ tiếng Anh!',
        'Pakai petunjuk untuk mengeja kata bahasa Inggris!',
        '看提示拼写正确的英语单词！'),
      SUBMIT_STEP,
    ],
  },
  'GAME-003': {
    steps: [
      S('question-card', 'check',
        '빈칸이 있는 문장을 잘 읽고 문법 힌트를 봐요!',
        'Read the sentence with the blank and check the grammar hints!',
        '空欄のある文をよく読み、文法のヒントを見ましょう！',
        'Đọc kỹ câu có chỗ trống và xem gợi ý ngữ pháp!',
        'Baca kalimat dengan bagian kosong dan cek petunjuk tata bahasanya!',
        '读好带空格的句子，看清语法提示！'),
      S('choices', 'click',
        '빈칸에 들어갈 알맞은 말을 하나 고르세요!',
        'Pick the one answer that fits the blank!',
        '空欄に入る正しい言葉を1つ選びましょう！',
        'Chọn một đáp án đúng để điền vào chỗ trống!',
        'Pilih satu jawaban yang tepat untuk bagian kosong!',
        '选出一个适合空格的答案！'),
    ],
  },
  'GAME-004': {
    steps: [
      S('word-bank', 'click',
        '단어 카드를 순서대로 하나씩 눌러요. 위 칸에 차례대로 쌓여요!',
        'Tap the word cards one by one in order — they line up in the box above!',
        '単語カードを正しい順番に1つずつ押しましょう。上の枠に並びます！',
        'Nhấn từng thẻ từ theo đúng thứ tự — chúng xếp vào ô phía trên!',
        'Ketuk kartu kata satu per satu sesuai urutan — tersusun di kotak atas!',
        '按顺序逐个点击单词卡片，它们会排在下面的格子里！'),
      S('placed-area', 'check',
        '넣은 카드를 다시 누르면 되돌아가요. 다 배열했으면 [정답 제출]을 눌러요!',
        'Tap a placed card to undo it. When the order is set, tap [Submit]!',
        '入れたカードをもう一度押すと戻ります。並べ終えたら [答えを送信] を押しましょう！',
        'Nhấn lại thẻ đã xếp để trả về. Xếp xong thì nhấn [Gửi đáp án]!',
        'Ketuk kartu yang sudah dipasang untuk mengembalikannya. Jika sudah, tekan [Kirim jawaban]!',
        '再点已放的卡片就能撤回。排好后按[提交答案]！'),
      S('order-submit', 'click',
        '[정답 제출] 버튼을 눌러 정답을 확인해요!',
        'Tap [Submit] to check your answer!',
        '[答えを送信] を押して答え合わせをしましょう！',
        'Nhấn [Gửi đáp án] để kiểm tra!',
        'Tekan [Kirim jawaban] untuk memeriksa jawabanmu!',
        '按[提交答案]查看结果！'),
    ],
  },
  'GAME-005': {
    steps: [
      S('question-card', 'check',
        '우리말 문장을 보고 같은 뜻의 영어 문장을 떠올려요!',
        'Read the Korean sentence and think of the English sentence!',
        '韓国語の文を見て、同じ意味の英文を思い出しましょう！',
        'Đọc câu tiếng Hàn và nghĩ câu tiếng Anh cùng nghĩa!',
        'Baca kalimat bahasa Korea lalu pikirkan kalimat bahasa Inggrisnya!',
        '看韩语句子，想出意思相同的英语句子！'),
      S('answer-input', 'type',
        '영어 문장을 입력칸에 쳐요!',
        'Type the English sentence in the box!',
        '英文を入力欄に入力しましょう！',
        'Gõ câu tiếng Anh vào ô!',
        'Ketik kalimat bahasa Inggris di kotak!',
        '在输入框里输入英语句子！'),
      SUBMIT_STEP,
    ],
  },
  'GAME-006': {
    steps: [
      S('question-card', 'check',
        '영어 단어를 보고 어떤 뜻인지 먼저 생각해 봐요!',
        'Look at the English word and think what it means!',
        '英単語を見て、どんな意味かまず考えましょう！',
        'Nhìn từ tiếng Anh và nghĩ xem nó có nghĩa gì!',
        'Lihat kata bahasa Inggris dan pikirkan artinya!',
        '看英语单词，先想想它是什么意思！'),
      S('choices', 'click',
        '알맞은 우리말 뜻을 하나 고르세요!',
        'Pick the one correct Korean meaning!',
        '正しい韓国語の意味を1つ選びましょう！',
        'Chọn một nghĩa tiếng Hàn đúng!',
        'Pilih satu arti bahasa Korea yang benar!',
        '选出一个正确的韩语意思！'),
    ],
  },
  'GAME-007': {
    steps: [
      S('question-card', 'check',
        '그림을 잘 보고 어떤 단어인지 떠올려요!',
        'Look closely at the picture and think of the word!',
        '絵をよく見て、どの単語か思い出しましょう！',
        'Nhìn kỹ hình và nghĩ xem đó là từ gì!',
        'Perhatikan gambar dan pikirkan kata yang cocok!',
        '仔细看图，想出对应的单词！'),
      S('choices', 'click',
        '그림에 맞는 영어 단어를 하나 고르세요!',
        'Tap the one English word that matches the picture!',
        '絵に合う英単語を1つ選びましょう！',
        'Chọn một từ tiếng Anh khớp với hình!',
        'Pilih satu kata bahasa Inggris yang cocok dengan gambar!',
        '选出与图片相符的英语单词！'),
    ],
  },
  'GAME-008': {
    steps: [
      S('flip-cards', 'click',
        '카드를 2장씩 뒤집어 영어 단어와 우리말 뜻 짝을 맞혀요!',
        'Flip two cards at a time to match each English word with its Korean meaning!',
        'カードを2枚ずつめくって、英単語と韓国語の意味のペアを合わせましょう！',
        'Lật 2 thẻ một lần để ghép từ tiếng Anh với nghĩa tiếng Hàn!',
        'Balik 2 kartu sekaligus untuk mencocokkan kata Inggris dengan arti Koreanya!',
        '一次翻开两张卡片，把英语单词和韩语意思配成一对！'),
      S('question-card', 'check',
        '짝이 맞으면 초록색으로 남아요. 4쌍을 모두 맞히면 끝!',
        'A matched pair stays green. Match all 4 pairs to finish!',
        'ペアが合うと緑色で残ります。4ペアすべて合わせれば完了！',
        'Cặp đúng sẽ giữ màu xanh. Ghép đủ 4 cặp là xong!',
        'Pasangan yang cocok tetap hijau. Cocokkan 4 pasang untuk selesai!',
        '配对成功会变绿保留。4对全部配好就完成！'),
    ],
  },
  'GAME-009': {
    steps: [
      S('listen-btn', 'click',
        '재생 버튼을 눌러 영어 음성을 들어요!',
        'Tap the play button to hear the English audio!',
        '再生ボタンを押して英語の音声を聞きましょう！',
        'Nhấn nút phát để nghe âm thanh tiếng Anh!',
        'Tekan tombol putar untuk mendengar audio bahasa Inggris!',
        '按播放按钮听英语语音！'),
      S('choices', 'click',
        '들은 말에 맞는 답을 하나 고르세요!',
        'Pick the one answer that matches what you heard!',
        '聞こえた内容に合う答えを1つ選びましょう！',
        'Chọn một đáp án khớp với điều bạn nghe được!',
        'Pilih satu jawaban yang sesuai dengan yang kamu dengar!',
        '选出与听到内容相符的答案！'),
    ],
  },
  'GAME-010': {
    steps: [
      S('question-card', 'check',
        '제한 시간은 10초! 문제를 빠르게 읽어요!',
        'You have 10 seconds! Read the question fast!',
        '制限時間は10秒！問題をすばやく読みましょう！',
        'Chỉ có 10 giây! Đọc câu hỏi thật nhanh!',
        'Waktunya 10 detik! Baca soal dengan cepat!',
        '限时10秒！快速读题！'),
      S('choices', 'click',
        '10초 안에 뜻을 하나 고르세요!',
        'Pick the meaning within 10 seconds!',
        '10秒以内に意味を1つ選びましょう！',
        'Chọn nghĩa trong vòng 10 giây!',
        'Pilih artinya dalam 10 detik!',
        '10秒内选出意思！'),
    ],
  },
  'GAME-011': {
    steps: [
      S('question-card', 'check',
        '주어진 단어와 뜻이 가장 가까운 단어를 떠올려요!',
        'Think of the word closest in meaning to the given word!',
        '示された単語と意味が最も近い単語を思い出しましょう！',
        'Nghĩ từ có nghĩa gần nhất với từ đã cho!',
        'Pikirkan kata yang maknanya paling dekat dengan kata yang diberikan!',
        '想出与所给单词意思最接近的词！'),
      S('choices', 'click',
        '가장 가까운 영어 단어를 하나 고르세요!',
        'Pick the English word closest in meaning!',
        '最も近い英単語を1つ選びましょう！',
        'Chọn một từ tiếng Anh gần nghĩa nhất!',
        'Pilih satu kata bahasa Inggris yang paling dekat artinya!',
        '选出一个意思最接近的英语单词！'),
    ],
  },
  'GAME-012': {
    steps: [
      S('question-card', 'check',
        '문장과 우리말 뜻을 잘 읽고 문맥을 파악해요!',
        'Read the sentence and Korean meaning to get the context!',
        '文と韓国語の意味をよく読んで、文脈をつかみましょう！',
        'Đọc kỹ câu và nghĩa tiếng Hàn để nắm ngữ cảnh!',
        'Baca kalimat dan arti bahasa Korea untuk memahami konteksnya!',
        '读好句子和韩语意思，把握上下文！'),
      S('choices', 'click',
        '빈칸에 들어갈 알맞은 단어를 고르세요!',
        'Pick the word that fits the blank!',
        '空欄に入る正しい単語を選びましょう！',
        'Chọn từ đúng để điền vào chỗ trống!',
        'Pilih kata yang tepat untuk bagian kosong!',
        '选出适合空格的单词！'),
    ],
  },
  'GAME-013': {
    steps: [
      S('question-card', 'check',
        '패턴과 넣을 말을 먼저 확인해요!',
        'Check the sentence pattern and the word to insert first!',
        'パターンと入れる言葉を先に確認しましょう！',
        'Xem trước mẫu câu và từ cần điền!',
        'Cek pola kalimat dan kata yang akan dimasukkan dulu!',
        '先确认句型和要填入的词！'),
      S('answer-input', 'type',
        '패턴에 단어를 넣어 새로운 영어 문장을 쳐요!',
        'Put the word into the pattern and type the new English sentence!',
        'パターンに単語を入れて、新しい英文を入力しましょう！',
        'Đưa từ vào mẫu và gõ câu tiếng Anh mới!',
        'Masukkan kata ke pola lalu ketik kalimat bahasa Inggris yang baru!',
        '把词放进句型，写出新的英语句子！'),
      SUBMIT_STEP,
    ],
  },
  'GAME-014': {
    steps: [
      S('word-bank', 'click',
        '단어 카드를 눌러 문장을 만들어요. 위 칸에 차례대로 쌓여요!',
        'Tap the word cards to build the sentence — they line up above!',
        '単語カードを押して文を作りましょう。上の枠に順番に並びます！',
        'Nhấn thẻ từ để tạo câu — chúng xếp lên ô phía trên!',
        'Ketuk kartu kata untuk membentuk kalimat — tersusun di atas!',
        '点击单词卡片组句，它们会依次排在上方格子里！'),
      S('placed-area', 'check',
        '단계마다 문장이 점점 길어져요. 카드를 다시 누르면 되돌아가요!',
        'The sentence gets longer each step. Tap a placed card to undo it!',
        'ステップごとに文が長くなります。カードをもう一度押すと戻ります！',
        'Mỗi bước câu dài dần ra. Nhấn lại thẻ đã xếp để trả về!',
        'Kalimat makin panjang tiap langkah. Ketuk kartu untuk mengembalikannya!',
        '每过一关句子会越来越长。再点卡片可以撤回！'),
      S('order-submit', 'click',
        '다 만들었으면 [정답 제출]을 눌러 확인해요!',
        'When the sentence is built, tap [Submit] to check!',
        '作れたら [答えを送信] を押して確認しましょう！',
        'Xong rồi thì nhấn [Gửi đáp án] để kiểm tra!',
        'Jika sudah selesai, tekan [Kirim jawaban] untuk memeriksa!',
        '组好句子后按[提交答案]确认！'),
    ],
  },
  'GAME-015': {
    steps: [
      S('question-card', 'check',
        '앞 문장보다 한 단계 긴 영어 문장을 만들어요!',
        'Make an English sentence one step longer than the previous one!',
        '前の文より1段階長い英文を作りましょう！',
        'Tạo câu tiếng Anh dài hơn câu trước một bậc!',
        'Buat kalimat bahasa Inggris yang satu tingkat lebih panjang dari sebelumnya!',
        '写出比前一句更长一步的英语句子！'),
      S('answer-input', 'type',
        '늘린 영어 문장을 입력칸에 쳐요!',
        'Type the longer English sentence in the box!',
        '長くした英文を入力欄に入力しましょう！',
        'Gõ câu tiếng Anh đã dài hơn vào ô!',
        'Ketik kalimat bahasa Inggris yang lebih panjang di kotak!',
        '在输入框里输入扩充后的英语句子！'),
      SUBMIT_STEP,
    ],
  },
  'GAME-016': {
    steps: [
      S('question-card', 'check',
        '지문이 있으면 먼저 읽고 문제를 봐요!',
        'If there is a passage, read it first, then the question!',
        '長文があれば先に読み、それから問題を見ましょう！',
        'Nếu có đoạn văn, hãy đọc trước rồi xem câu hỏi!',
        'Jika ada bacaan, baca dulu, baru lihat soalnya!',
        '如果有阅读段落，先读段落再看题！'),
      S('choices', 'click',
        '실전처럼 알맞은 답을 하나 고르세요!',
        'Pick the right answer like in a real test!',
        '本番のように正しい答えを1つ選びましょう！',
        'Chọn một đáp án đúng như khi thi thật!',
        'Pilih satu jawaban yang benar seperti ujian sungguhan!',
        '像实战一样选出一个正确答案！'),
    ],
  },
  'GAME-017': {
    steps: [
      S('speak-mic', 'click',
        '문장을 듣고 [말하기]를 눌러 마이크로 따라 말해요!',
        'Listen to the sentence, then tap [Speak] and repeat it into the mic!',
        '文を聞いて [話す] を押し、マイクに向かって真似して言いましょう！',
        'Nghe câu rồi nhấn [Nói] và lặp lại vào mic!',
        'Dengarkan kalimat, lalu tekan [Bicara] dan ulangi lewat mikrofon!',
        '听句子后按[说]，对着麦克风跟读！'),
      S('speak-done', 'click',
        '다 말했으면 [정확히 말했어요]를 눌러요. 다시 말할 수도 있어요!',
        'When done, tap [I said it right]. You can also try again!',
        '言い終えたら [正確に言えました] を押しましょう。もう一度もできます！',
        'Nói xong thì nhấn [Tôi đã nói đúng]. Có thể nói lại!',
        'Selesai? Tekan [Aku sudah mengucapkannya]. Bisa coba lagi!',
        '说完后按[我说准了]，也可以再说一次！'),
    ],
  },
  'GAME-018': {
    steps: [
      S('question-card', 'check',
        '7초 안에 답해야 해요! 문제를 빠르게 읽어요!',
        'Answer within 7 seconds! Read the question fast!',
        '7秒以内に答えましょう！問題をすばやく読みましょう！',
        'Phải trả lời trong 7 giây! Đọc câu hỏi thật nhanh!',
        'Harus jawab dalam 7 detik! Baca soal dengan cepat!',
        '7秒内要作答！快速读题！'),
      S('choices', 'click',
        '뜻을 빠르게 골라 연속 정답 콤보를 쌓아요!',
        'Pick the meaning fast and build your combo!',
        '意味をすばやく選んで連続正解コンボを伸ばしましょう！',
        'Chọn nghĩa thật nhanh để xây chuỗi combo!',
        'Pilih artinya dengan cepat untuk menumpuk kombo!',
        '快速选出意思，连对累积连击！'),
    ],
  },
  // ── 한국어 트랙 게임 3종(말문클릭에서 옮긴 한국어 문제) ────────────────
  'KG-001': {
    steps: [
      S('question-card', 'check',
        '한국어 문제를 잘 읽어 봐요!',
        'Read the Korean question carefully!',
        '韓国語の問題をよく読みましょう！',
        'Đọc kỹ câu hỏi tiếng Hàn!',
        'Baca soal bahasa Korea dengan teliti!',
        '仔细读韩语题目！'),
      S('choices', 'click',
        '알맞은 한국어 답을 하나 고르세요!',
        'Pick the one right Korean answer!',
        '正しい韓国語の答えを1つ選びましょう！',
        'Chọn một đáp án tiếng Hàn đúng!',
        'Pilih satu jawaban bahasa Korea yang benar!',
        '选出一个正确的韩语答案！'),
    ],
  },
  'KG-002': {
    steps: [
      S('question-card', 'check',
        '뜻에 맞는 한국어 단어를 떠올려요!',
        'Think of the Korean word that matches the meaning!',
        '意味に合う韓国語の単語を思い出しましょう！',
        'Nghĩ từ tiếng Hàn đúng với nghĩa!',
        'Pikirkan kata bahasa Korea yang sesuai artinya!',
        '想出符合意思的韩语单词！'),
      S('answer-input', 'type',
        '한국어 단어를 입력칸에 정확히 쳐요!',
        'Type the Korean word exactly in the box!',
        '韓国語の単語を入力欄に正確に入力しましょう！',
        'Gõ chính xác từ tiếng Hàn vào ô!',
        'Ketik kata bahasa Korea dengan tepat di kotak!',
        '在输入框里准确输入韩语单词！'),
      SUBMIT_STEP,
    ],
  },
  'KG-003': {
    steps: [
      S('word-bank', 'click',
        '단어 칩을 순서대로 눌러 바른 한국어 문장을 만들어요!',
        'Tap the word chips in order to build the right Korean sentence!',
        '単語チップを順番に押して、正しい韓国語の文を作りましょう！',
        'Nhấn thẻ từ theo đúng thứ tự để tạo câu tiếng Hàn đúng!',
        'Ketuk kartu kata secara berurutan untuk membentuk kalimat Korea yang benar!',
        '按顺序点击单词卡片，组成正确的韩语句子！'),
      S('placed-area', 'check',
        '위 칸에 차례대로 쌓여요. 칩을 다시 누르면 되돌아가요!',
        'They line up in the box above. Tap a chip again to undo it!',
        '上の枠に順番に並びます。チップをもう一度押すと戻ります！',
        'Chúng xếp vào ô phía trên. Nhấn lại thẻ để trả về!',
        'Tersusun di kotak atas. Ketuk lagi untuk mengembalikannya!',
        '它们会排在上面的格子里，再点一下可以撤回！'),
      S('order-submit', 'click',
        '다 만들었으면 [정답 제출]을 눌러요!',
        'When built, tap [Submit]!',
        '作れたら [答えを送信] を押しましょう！',
        'Xong thì nhấn [Gửi đáp án]!',
        'Jika sudah, tekan [Kirim jawaban]!',
        '组好后按[提交答案]！'),
    ],
  },

  // ── 미로 방탈출(영어) — EscapeGame 전용: data-tutorial 대신 화면 요소의 선택자(selector)를 쓴다 ──
  ESCAPE: {
    steps: [
      {
        selector: '[data-testid="escape-source"]',
        arrow: 'check',
        text: L(
          '문제 출처와 미로 난이도를 먼저 확인해요!',
          'Check where the questions come from and the maze level first!',
          '問題の出どころと迷路の難易度を先に確認しましょう！',
          'Xem trước nguồn câu hỏi và độ khó mê cung!',
          'Cek sumber soal dan tingkat kesulitan labirin dulu!',
          '先确认题目来源和迷宫难度！'),
      },
      {
        selector: '[data-testid="escape-solo-start"]',
        arrow: 'click',
        text: L(
          '[혼자 도전 시작]을 눌러 미로를 걸어요. 문 앞에서 영어 문제가 열려요!',
          'Tap [Start solo] to walk the maze — an English question opens at each door!',
          '[ひとりで挑戦] を押して迷路を歩きましょう。ドアの前で英語の問題が開きます！',
          'Nhấn [Bắt đầu một mình] để đi trong mê cung — đến cửa sẽ mở câu hỏi tiếng Anh!',
          'Tekan [Mulai sendiri] untuk menyusuri labirin — di pintu terbuka soal bahasa Inggris!',
          '按[独自开始]在迷宫里走动，门前会打开英语题！'),
      },
    ],
  },
  // ── 벌집 알파벳·단어 1:1 대결 — 실시간 대결 게임이라 자동 팝업은 끄고 [?] 수동 열람만 ──
  HONEYCOMB: {
    steps: [
      {
        selector: '[data-testid="hc-type-word"]',
        arrow: 'click',
        text: L(
          '알파벳 찾기와 단어 완성 중 어떤 놀이를 할지 골라요!',
          'Choose between finding letters and completing words!',
          'アルファベット探しと単語完成のどちらで遊ぶか選びましょう！',
          'Chọn chơi tìm chữ cái hay hoàn thành từ!',
          'Pilih main mencari huruf atau melengkapi kata!',
          '选择玩找字母还是完成单词！'),
      },
      {
        selector: '[data-testid="hc-start"]',
        arrow: 'click',
        text: L(
          '불빛이 켜지는 순서를 기억했다가 같은 순서로 벌집을 톡톡 눌러요!',
          'Remember the order the lights flash, then tap the honeycomb cells in the same order!',
          '光る順番を覚えて、同じ順番でハチの巣を押しましょう！',
          'Nhớ thứ tự đèn sáng rồi nhấn các ô tổ ong theo đúng thứ tự đó!',
          'Ingat urutan lampu menyala, lalu ketuk sel sarang lebah dengan urutan yang sama!',
          '记住灯光亮起的顺序，按相同顺序点击蜂巢格子！'),
      },
    ],
  },
};

export function getGameTutorial(gameKey) {
  return GAME_TUTORIALS[gameKey] || null;
}
export function hasGameTutorial(gameKey) {
  return Boolean(GAME_TUTORIALS[gameKey]);
}
export function tutorialStepCount(gameKey) {
  return GAME_TUTORIALS[gameKey]?.steps?.length || 0;
}
export function tutorialStep(gameKey, index) {
  const steps = GAME_TUTORIALS[gameKey]?.steps || [];
  if (!steps.length) return null;
  const safe = Math.max(0, Math.min(steps.length - 1, Number(index) || 0));
  return steps[safe];
}
export function tutorialStepText(text, lang = 'ko') {
  if (Array.isArray(text)) return rowToText(text, lang);
  return String(text || '');
}
export function tutorialArrowLabel(arrow, lang = 'ko') {
  return tutorialUi(arrow, lang);
}

// ── localStorage 저장 규칙 (처음 1번만 자동 실행) ─────────────────────────
export function tutorialStorageKey(gameKey) {
  return `${TUTORIAL_STORAGE_PREFIX}${gameKey}`;
}
function resolveStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch { /* 저장소 접근 불가 */ }
  return null;
}
export function hasSeenTutorial(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try { return store.getItem(tutorialStorageKey(gameKey)) === '1'; } catch { return false; }
}
export function markTutorialSeen(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try { store.setItem(tutorialStorageKey(gameKey), '1'); return true; } catch { return false; }
}
export function resetTutorialSeen(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try { store.removeItem(tutorialStorageKey(gameKey)); return true; } catch { return false; }
}
// 자동 실행 규칙 — 실시간 대결·멀티 방(liveMatch)이나 auto=false 면 절대 자동으로 띄우지 않는다.
export function shouldAutoShowTutorial({ gameKey, liveMatch = false, auto = true, storage } = {}) {
  if (!auto || liveMatch) return false;
  if (!hasGameTutorial(gameKey)) return false;
  const store = resolveStorage(storage);
  if (!store) return false;
  return !hasSeenTutorial(gameKey, store);
}
export function advanceTutorialStep(index, total) {
  const count = Math.max(1, Number(total) || 1);
  const current = Math.max(0, Math.min(count - 1, Number(index) || 0));
  if (current + 1 >= count) return { index: count - 1, finished: true };
  return { index: current + 1, finished: false };
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

// 스포트라이트·말풍선·화살표 자리 계산(순수 함수 — 화면 없이 테스트).
export function resolveTutorialPlacement({
  rect, viewport, bubble, margin = 12, gap = 12, pad = 8, arrowRoom = 112,
} = {}) {
  if (!rect || !viewport) return null;
  const vw = Math.max(1, Number(viewport.width) || 0);
  const vh = Math.max(1, Number(viewport.height) || 0);
  const left = Number(rect.left);
  const top = Number(rect.top);
  const width = Math.max(0, Number(rect.width) || 0);
  const height = Math.max(0, Number(rect.height) || 0);
  if (!Number.isFinite(left) || !Number.isFinite(top)) return null;

  const spotW = Math.min(Math.max(24, vw - 8), Math.max(24, width + pad * 2));
  const spotH = Math.min(Math.max(24, vh - 8), Math.max(24, height + pad * 2));
  const spotLeft = clamp(left - pad, 4, Math.max(4, vw - spotW - 4));
  const spotTop = clamp(top - pad, 4, Math.max(4, vh - spotH - 4));
  const spot = { left: spotLeft, top: spotTop, width: spotW, height: spotH };

  const bubbleW = Math.min(360, Math.max(220, Number(bubble?.width) || 320), Math.max(200, vw - margin * 2));
  const bubbleH = Math.max(90, Number(bubble?.height) || 150);

  const arrowSize = 44;
  const rightRoom = vw - (spotLeft + spotW);
  const leftRoom = spotLeft;
  const topRoom = spotTop;
  const bottomRoom = vh - (spotTop + spotH);
  const belowTop = spotTop + spotH + gap;
  const aboveTop = spotTop - gap - bubbleH;
  const fitsBelow = belowTop + bubbleH <= vh - margin;
  const fitsAbove = aboveTop >= margin;
  const canRight = rightRoom >= arrowRoom;
  const canLeft = leftRoom >= arrowRoom;
  const canTop = topRoom >= arrowSize + 10;
  const canBottom = bottomRoom >= arrowSize + 10;

  let side = '';
  let placement = '';
  if (canRight) side = 'right';
  else if (canLeft) side = 'left';
  if (side) {
    if (fitsBelow) placement = 'below';
    else if (fitsAbove) placement = 'above';
    else placement = spotTop + spotH / 2 < vh / 2 ? 'below' : 'above';
  } else if (canTop && fitsBelow) {
    side = 'top';
    placement = 'below';
  } else if (canBottom && fitsAbove) {
    side = 'bottom';
    placement = 'above';
  } else if (canTop) {
    side = 'top';
    placement = 'above';
  } else if (canBottom) {
    side = 'bottom';
    placement = 'below';
  } else {
    side = fitsBelow ? 'bottom' : 'top';
    placement = fitsBelow ? 'below' : 'above';
  }

  let idealTop = placement === 'below' ? belowTop : aboveTop;
  if (placement === 'above' && side === 'top') idealTop = aboveTop - (arrowSize + gap);
  if (placement === 'below' && side === 'bottom') idealTop = belowTop + (arrowSize + gap);
  const bubbleTop = clamp(idealTop, margin, Math.max(margin, vh - margin - bubbleH));
  const bubbleLeft = clamp(spotLeft + spotW / 2 - bubbleW / 2, margin, Math.max(margin, vw - margin - bubbleW));
  const bubblePos = { left: bubbleLeft, top: bubbleTop, width: bubbleW, height: bubbleH, placement };

  let arrowLeft = 0;
  let arrowTop = 0;
  if (side === 'right') {
    arrowLeft = spotLeft + spotW + 8;
    arrowTop = spotTop + spotH / 2 - arrowSize / 2;
  } else if (side === 'left') {
    arrowLeft = spotLeft - 8 - arrowSize;
    arrowTop = spotTop + spotH / 2 - arrowSize / 2;
  } else if (side === 'top') {
    arrowLeft = clamp(spotLeft + spotW / 2 - arrowSize / 2, margin, Math.max(margin, vw - margin - arrowSize));
    arrowTop = spotTop - 8 - arrowSize;
  } else {
    arrowLeft = clamp(spotLeft + spotW / 2 - arrowSize / 2, margin, Math.max(margin, vw - margin - arrowSize));
    arrowTop = spotTop + spotH + 8;
  }
  arrowLeft = clamp(arrowLeft, 4, Math.max(4, vw - 4 - arrowSize));
  arrowTop = clamp(arrowTop, 4, Math.max(4, vh - 4 - arrowSize));

  return {
    spot,
    bubble: bubblePos,
    arrow: { side, left: arrowLeft, top: arrowTop, size: arrowSize },
    viewport: { width: vw, height: vh },
  };
}
