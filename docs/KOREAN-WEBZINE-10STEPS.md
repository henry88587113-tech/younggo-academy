# 코리언클릭 카드형 웹진 — 초보 1~5 · 중급 1~5 (2026-12-18)

성헌님이 보내 주신 참고 이미지 4장(자연&날씨 20단어 · 쉬운 한국어 51문장 · 한글 자모 결합표 · 일상 장소 20단어)의
파스텔 카드 포스터 디자인을 그대로 살려, 코리언클릭 가맹점 학생 화면(`#/a/koreanclick/korean`)에 넣은 교재.

## 1. 10단계 커리큘럼 (잠금 없음 · 순서만 안내)

| 단계 | 제목 | 카드 판 |
|---|---|---|
| 초보 1 | 한글 자모음 & 첫 단어 | 모음 10 · 자음 14 카드 + **가갸거겨 결합표(14×10)** + 첫 단어 12 |
| 초보 2 | 기초 단어 & 필수 문장 | 자연&날씨 20 · 일상 장소 20 · **쉬운 한국어 51문장** · 숫자·요일·시간 12 |
| 초보 3 | 필수 동사 24 | 동사 카드 24(현재·과거·미래 3칸) + 동사 문장 10 |
| 초보 4 | 시제 마스터 | 현재/과거/미래 비교표 8 + 시간 표현 10 + 대화 |
| 초보 5 | 부정문 & 실전 문장 | 긍정↔안/~지 않아요/못 표 + 부정문 10 + 대화 2 |
| 중급 1 | TOPIK 어휘 & 연결어미 | TOPIK 어휘 20 + 연결어미 10 표 + 연결 문장 10 |
| 중급 2 | 감정·의견 | 감정 16(ㅂ불규칙 표) + 의견 표현 10 + 대화 |
| 중급 3 | 카페·직장·병원 | 상황별 대화 3개(각 8턴) + 핵심 표현 12 |
| 중급 4 | 뉴스·문화 읽기 | 짧은 글 3편(추석·카페·지하철 뉴스) + 어휘 16 |
| 중급 5 | 뉘앙스·존댓말/반말 | 말투 3단 표 + 높임 특별 동사 + 같은 뜻 다른 느낌 6 + 대화 2 |

- 데이터: `src/data/koreanWebzine.js` (`KOREAN_UNITS`, `koreanCurriculum()`, `koreanStepLabel()`, `jamoTable()`)
- 카드 판 화면: `src/components/korean/KoreanCards.jsx` (WordBoard · SentenceBoard · VerbBoard · TenseBoard · JamoBoard · TableBoard · DialogueBoard · CompareBoard · ReadingBoard)
- 읽기·퀴즈 화면: `src/components/korean/KoreanWebzine.jsx`
- 10단계 로드맵: `src/components/korean/KoreanStepRoadmap.jsx` (학생 웹진 상단 · 내 기록 탭)

## 2. 학습 흐름
1. 카드를 눌러 한국어 발음 듣기 (`src/lib/koreanSpeech.js` → 성우 MP3 → 브라우저 음성 ko-KR)
2. 단원 끝 **[이해 확인 3문제]** — 3문제를 모두 맞혀야 `✅ 예습 완료` (`recordUnitComplete` + `korean_saveStudy`)
3. 진행은 `KoreanStudyLog`(kind `prep`/`review`)로 남고, 주 3회/60분 계산에 함께 들어감

## 3. 원장·본사 진도
- `src/server/shared/koreanAcademyProgress.ts` → `student.webzine`:
  `{ steps[10], done_count, by_level, current_step, current_id }`
- 원장 `#/academy/korean` · 본사 `#/hq/korean` → `KoreanWebzineSteps` 표: 학생별 초보 1~5 / 중급 1~5 칸 + 지금 단계 + 이번 주 3회

## 4. 주 1회 줌 대결 연동
- 원장 `#/academy/korean` 의 **1클릭 수업 대결방**(`ClassBattleLauncher`)에서 단원 선택이 `초보 1 … 중급 5` 로 표시된다.
- 방을 열면 학생 입장 링크 + QR + 16:9 중계화면(`#/battle/s/:code`)이 함께 열리고,
  문제는 그 단원의 이해 확인 3문제 + 교재 카드로 만든다(`src/lib/classBattleQuestions.js`).

## 5. 대결방 국적 국기 (같은 날 추가 지시)
- 학생 입장 `#/battle/j/:code` 에 국기 선택(30개국, 화면 언어 기본값) → `player.flag` 저장
- 중계화면 `#/battle/s/:code`: 미니 핸드폰 · 순위표 · LIVE 티커 · CHAMPION 시상대에 `🇻🇳 Trang` 처럼 표시
- 국기 없는 옛 방 데이터는 이름만 표시(오류 없음). `src/lib/battleFlags.js`

## 6. '하나 쌤' 주 1회 5분 말하기 (2026-12-18 추가 지시)
- 진입: 학습 포털 `#/a/koreanclick/korean` 의 **🎙️ 하나 쌤과 5분 말하기 (주 1회)** 카드 · `?tab=hana` 로 바로 열림
- 초급반: **5문장 자기소개 코치** (`안녕하세요 → 저는 OO예요 → OO에서 왔어요 → 한국어를 공부해요 → 만나서 반갑습니다`)
  — 하나 쌤이 문장을 들려주고(성우 MP3→브라우저 음성), 학생이 마이크(ko-KR 음성인식) 또는 글로 따라 말하면 칭찬·교정 후 다음 문장
- 중급반: **5분 실전 대화** — `younggo-voice-api /api/tutor` 무료 LLM·`src/lib/koreanAvatar.js`
- 완료(5문장·5분) 시 `KoreanStudyLog` kind `speak` 로 기록 → 학생 마이페이지 `[웹진 주 3회 · 아바타 5분]`,
  원장·본사 표 `[아바타 5분]` 칸에 🟢 로 표시
- 파일: `src/components/korean/KoreanHanaTeacher.jsx`, `src/lib/koreanAvatar.js`, `koreanStudy.recordAvatarPractice`

## 7. 공식 브랜딩 · 40명 1년 실증 리포트 (2026-12-18 추가 지시)
- 배지: `KOREANCLICK AUTO LEARNING SYSTEM 2027` · `Learn Korean. Play Korean. Speak Korean.` · `코리언클릭 국제교육원 × PLAYON`
  (`src/components/korean/KoreanBrandBadge.jsx`) — 학습 포털 상단 · 모집 원페이지 · 원장·본사 화면
- 리포트: `src/components/academy/KoreanProofReport.jsx` (원장 `#/academy/korean`, 본사 `#/hq/korean`)
  정원 40명 기준 인원 · 주 3회 달성률 · 아바타 5분 달성률 · 입학 진단 → 게임 최고점 상승폭 · 초보1~5/중급1~5 분포 + 요약 복사 + 인쇄/PDF

## 8. 검증
```bash
node qa-gate/gate.mjs                      # 10단계·카드 판 구조 검사 포함
npm run build
node scripts/verify-korean-webzine-1218.mjs <baseUrl> captures-korean-webzine-1218
node scripts/verify-battle-flags-1218.mjs <baseUrl> captures-battle-flags-1218
node scripts/verify-korean-hana-1218.mjs <baseUrl> captures-korean-hana-1218
```
