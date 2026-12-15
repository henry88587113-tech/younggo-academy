# 📝 시험지·QR 생성기 (교재 · 수능 변형문제)

원장님이 **지문이나 단어만 붙여넣으면** 인쇄용 A4 시험지·정답지와 **학생용 QR 복습게임**이 한 번에 나오는 기능입니다.

- 화면: 가맹점 원장 메뉴 `시험지·QR 생성기` → `#/academy/worksheet`
- 학생 화면: `#/quiz-qr?d=...` (로그인 없이)
- 코드
  - `src/lib/worksheetParse.js` — 붙여넣은 글을 지문/단어장으로 판별
  - `src/lib/worksheetGenerate.js` — 0원 내장 생성기 (수능 5유형 + 단어 4유형)
  - `src/lib/worksheetLlm.js` — 무료 LLM(`younggo-voice-api` tier:free)으로 문항 생성, 실패 시 내장 생성기
  - `src/lib/worksheetPrint.js` — A4 인쇄용 HTML(시험지 + 정답·해설지 + QR)
  - `src/lib/worksheetQuiz.js` — QR 링크 만들기/읽기
  - `src/lib/qrEncode.js` — 외부 라이브러리 없는 QR 인코더 (버전 1~40, EC L/M/Q/H)
  - `src/pages/academy/AcademyWorksheet.jsx`, `src/pages/public/QuizQrPage.jsx`

## 원칙

1. **절대 멈추지 않는다** — 무료 AI가 429/오프라인이면 내장 생성기가 같은 입력으로 즉시 만든다.
2. **지어내지 않는다** — 내장 생성기의 정답·보기·해설은 지문과 내장 사전(`src/data/questionBank/*`)만 사용한다.
3. **같은 seed = 같은 문제** — QR 복습게임이 종이 시험지와 같은 내용이 되도록 난수를 고정한다.
4. **서버 저장 없음** — QR 링크 안에 문제를 담는다(교재·개인정보 유출 위험 없음).

## 알려진 한계

- QR 한 장에 담을 수 있는 양은 정해져 있다(`MAX_B64 = 780자`). 그래서 QR 복습게임은
  **폰에서 혼자 풀 수 있는 문항(단어 뜻·철자·문장 배열·빈칸·어법)만** 담고, 지문 전체가 필요한
  주제·문장 삽입은 종이 시험지에서 푼다. 화면에 담긴 문항 수가 표시된다.
- 무료 AI가 만든 어법 문항은 형식 검사(밑줄 표시·보기 ①~⑤)만 통과시키므로, 인쇄 전 눈으로 한 번 확인하는 것이 좋다.
- 내장 생성기의 ‘어법·어휘(밑줄)’은 문법을 해석하지 않고 **내장 사전에 있는 단어의 어휘 문제**로 만든다
  (틀린 문법 문제를 만들지 않기 위한 선택).

## 점검

```bash
node qa-gate/gate.mjs          # 6) 시험지·QR 생성기 검사 포함
node scripts/qr-selftest.mjs   # QR 인코더 자체 점검
```
