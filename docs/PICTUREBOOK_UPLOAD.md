# 🖼️ 그림책·교재 → 그림+문제 (그림 업로드 · AI 출제)

성헌님 승인(2026-12-16 "이거 좋다 가자")한 설명 영상(`downloads/picturebook-game-flow-explainer.mp4`) 흐름 그대로 구현한 기능이다.

- 화면: `#/academy/question-upload` → **🖼️ 그림책·교재 (그림+문제)** 탭
- 저장: Firestore `AcademyQuestionSet` (학원별 문서) + `localStorage` 캐시
- 출제: 18종 게임(GAME-007·006·003·004·017 등) · 미로 방탈출 · (4지선다 계열 전부)

## STEP 1 · 교재·그림책 올리기

| 방법 | 내용 |
|---|---|
| 📷 카메라로 바로 찍기 | `<input type="file" accept="image/*" capture="environment">` — 종이 교과서·그림책을 폰으로 바로 촬영 |
| 사진 올리기 | JPG · PNG · WebP (여러 장 선택 가능) |
| PDF | 앞 **1~3쪽**을 브라우저에서 캔버스로 그려 그림으로 뽑는다 (PDF.js, 필요할 때만 내려받는 별도 청크) |

- 올린 그림은 브라우저에서 **최대 800px** 로 줄이고 **WebP**(미지원 브라우저는 JPEG)로 압축한다.
  실측: 1254×1254 JPEG 198KB → **800×800 WebP 96KB**.
- 업로드 영역에 저작권 안내 1줄을 항상 표시한다:
  `올린 교재는 수업용으로만 사용되며, 저작권은 원저작자에게 있습니다.`
- 그림마다 **그림 속 낱말(선택)** 을 적을 수 있다. AI가 못 볼 때(키 없음·한도·오프라인) 이 낱말로 문제를 만든다.

## STEP 2 · 문제 유형 5종

| 유형 | 나가는 게임 | 정답 형태 |
|---|---|---|
| 🖼️ 그림 보고 단어 맞히기 | `GAME-007` 그림 보고 단어 고르기 | 영어 단어 1개 + 영어 보기 4개 |
| ④ 4지선다 | `GAME-006` 단어 뜻 객관식 | 정답 + 보기 4개 |
| ▢ 빈칸 채우기 | `GAME-003` 문법 빈칸 채우기 | `___` 들어갈 영어 단어 |
| 🧩 문장 순서 배열 | `GAME-004` 문장 어순 배열 | 두 단어 이상 영어 문장 |
| 🎙️ 따라 말하기 | `GAME-017` 따라 말하기 | 영어 문장 |

여러 유형을 고르면 **그림 한 장에서 유형별로 하나씩** 만든다. (그림 3장 × 5유형 = 15문항)

## STEP 3 · AI 자동 생성 & 선생님 수정

- 그림 1장 + 고른 유형을 **Gemini(무료 키, `gemini-3.5-flash-lite`) Vision** 에 보내 문제·정답·보기·해설을 받는다.
  키는 본사 `hq_settings/gemini`(또는 이 브라우저)에 있는 것을 그대로 쓴다. **그림은 외부 저장소에 올리지 않는다.**
- 응답은 `normalizePictureAiItems()` 로 다듬는다 — 고르지 않은 유형·빈 문제·보기가 모자란 문항은 버리고 이유를 화면에 남긴다.
  **정답은 보기 안에 정확히 1개**, 보기 중복 0.
- AI를 못 부르면(키 없음 · 429/503 · 네트워크) **지어내지 않는다**:
  · 그림 속 낱말을 적었으면 그 낱말로 진짜 문제를 만들고
  · 안 적었으면 정답이 빈 **틀**을 만들어 편집기에서 채우게 한다(저장 전 검사).
- 화면에서 그림 미리보기 + 문제·정답·보기를 바로 고친다. 정답이 비었거나 보기가 2개 미만이면 **저장 버튼이 잠긴다**.

## STEP 4 · 게임·방탈출에 그림+문제 동시 출제

- 문제에 `extra_data.image_url` 이 붙어 내려가고, 학생 화면은
  **PC: 왼쪽 그림 / 오른쪽 문제**, **폰: 위 그림 / 아래 문제** 로 그린다.
- 정답이면 바로 `정답!` 피드백과 점수 반영. 미로 방탈출 잠긴 문에서도 그림+문제가 뜨고 **정답 +100점**.
- 그림 설명이 정답을 담고 있으면(예: 낱말 칸에 `umbrella`) 화면에 쓰지 않는다 — 정답 노출 방지.

## 저장 구조 (Firestore 1MB 한도)

문항마다 dataURL을 복사하면 15문항에서 1MB를 넘겨 저장이 실패한다. 그래서 저장 직전에 그림을 세트 공통 배열로 뺀다.

```json
{
  "images": [{ "id": "img1", "url": "data:image/webp;base64,…", "label": "umbrella" }],
  "items": [{ "type": "picture_word", "prompt": "…", "answer": "umbrella", "options": ["umbrella","hat","bag","boots"], "imageRef": "img1" }]
}
```

- `compactPictureImages()` 저장, `hydratePictureImages()` 읽기(화면·게임 코드는 예전 그대로 `imageUrl` 사용).
- 브라우저 캐시도 같은 압축 형태로 담아 5MB 저장소를 아낀다.
- 세트 하나에 그림 3장까지, 서로 다른 그림 합계 700KB까지 (넘으면 화면이 저장을 막고 이유를 보여 준다).

## 코드

- `src/lib/pictureQuestions.js` — 유형 5종, AI 프롬프트/스키마, AI 응답 다듬기, 폴백, 저장 압축(compact/hydrate), 저장 전 검사 (순수 함수)
- `src/lib/pictureStorage.js` — 사진/PDF → 800px WebP, 용량 계산 (브라우저 canvas)
- `src/lib/pictureAi.js` — Gemini Vision 호출(503 재시도 · 한국어 오류 안내)
- `src/components/academy/PictureBookWizard.jsx` — STEP 1~4 화면
- `src/pages/academy/AcademyQuestionUpload.jsx` — 탭(문제 파일 / 그림책·교재)
- 게임 연결: `src/lib/questionSetBuild.js`(GAME-007 그림 카드 지원 · 그림을 모든 게임 문항에 첨부), `src/components/game/GameRunner.jsx`, `src/components/escape/EscapeGame.jsx`
- 검사: `node qa-gate/gate.mjs` 9) 항목 · 라이브 검증 `node scripts/verify-picturebook.mjs` (BASE 환경변수)

## 알려진 한계

- AI 그림 인식은 무료 키 한도(하루 500회)와 Google 서버 상태(503)에 영향을 받는다. 실패하면 폴백(낱말·빈 틀)으로 이어진다.
- 업로드 문제로 게임을 하면 서버 학습 세션(학습 이력·숙제 통계)에는 저장되지 않는다 (기존 업로드 문제와 동일).
- 카드 뒤집기(GAME-008)는 짝 카드 구성이 따로 필요해 아직 기본 문제로 진행한다.
- PDF는 앞 3쪽만 뽑는다. 4쪽 이후가 필요하면 세트를 나눠 올린다.
