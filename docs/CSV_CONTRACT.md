# PLAYON — 공식 게임 CSV 규격 (1차 출시)

> 4개 READY 게임의 공식 CSV 업로드 규격.  
> 이 문서만 보고 문제를 제작할 수 있어야 합니다.

---

## 1. 공통 정책

### 파일 제한
- 최대 5,000행 / 5MB
- 인코딩: UTF-8 (BOM 허용)
- 한 CSV 파일에는 **하나의 game_code**만 포함 (여러 게임 혼합 불가)

### 보안 (서버 강제)
다음 컬럼은 CSV에 적어도 **무시됩니다** (서버가 로그인 컨텍스트에서 결정):
- `academy_id` — 학원 관리자: 본인 학원 / HQ: 선택한 대상 학원
- `owner_type` — 항상 `ACADEMY`로 고정
- `status` — 항상 `ACTIVE`로 고정
- `source_type` — 항상 `CSV`로 고정
- `created_by`, `id`, `created_date`, `updated_date`, `upload_batch_id`

CSV 값으로 다른 학원에 문제를 생성할 수 없습니다.

### 중복 검사
- 동일 학원 내 `(question_text + answer)` 조합이 기존 ACTIVE 문제와 중복되면 해당 행을 skip.
- 중복 행은 import되지 않지만 전체 실패는 아님 (부분 성공).

### 업로드 결과 정책
- **COMPLETED**: 모든 행 import 성공
- **PARTIAL**: 일부 행 오류/중복, 나머지 import 성공
- **FAILED**: 유효 행 0개 또는 파일 자체 오류

---

## 2. COMMON COLUMNS (모든 게임 공통)

| column_name | required | type | applicable | example | validation |
|---|---|---|---|---|---|
| `game_code` | 필수 | string | ALL | `GAME-001` | GAME-001/004/006/009 중 하나 |
| `question_type` | 필수 | string | ALL | `WORD_TYPING` | 게임별 지정값 (아래 참조) |
| `question_text` | 필수 | string | ALL | `사과` | 비어있으면 안 됨, 2000자 이하 |
| `answer` | 필수 | string | ALL | `apple` | 비어있으면 안 됨 |
| `category` | 선택 | string | ALL | `VOCABULARY` | 자유 텍스트 |
| `level` | 선택 | string | ALL | `초급` | 자유 텍스트 |
| `explanation` | 선택 | string | ALL | `apple은 사과입니다.` | 자유 텍스트 |
| `image_url` | 선택 | string | ALL | `https://...` | URL 문자열 |
| `extra_data` | 선택 | JSON string | GAME-004 필수 | `{"tokens":["I","go"]}` | 유효한 JSON이어야 함 |

---

## 3. GAME-SPECIFIC COLUMNS

### GAME-001 — 영어 단어 타이핑 (WORD_TYPING)

| column_name | required | type | example | validation |
|---|---|---|---|---|
| `game_code` | 필수 | string | `GAME-001` | 고정값 |
| `question_type` | 필수 | string | `WORD_TYPING` | 고정값 |
| `question_text` | 필수 | string | `사과` | 한글 뜻 |
| `answer` | 필수 | string | `apple` | 영어 단어 (대소문자 무시, trim) |

**정답 판정**: trim + 대소문자 무시 → `Apple` = `apple` = `APPLE`

**CSV 예시**:
```csv
game_code,question_type,question_text,answer,category,level,explanation
GAME-001,WORD_TYPING,사과,apple,VOCABULARY,초급,apple은 사과를 의미합니다.
GAME-001,WORD_TYPING,학교,school,VOCABULARY,초급,
```

---

### GAME-004 — 문장 어순 배열 (SENTENCE_ORDER)

| column_name | required | type | example | validation |
|---|---|---|---|---|
| `game_code` | 필수 | string | `GAME-004` | 고정값 |
| `question_type` | 필수 | string | `SENTENCE_ORDER` | 고정값 |
| `question_text` | 필수 | string | `나는 학교에 간다` | 한글 뜻 |
| `answer` | 필수 | string | `I go to school` | 영어 문장 (tokens 조합과 일치해야 함) |
| `extra_data` | 필수 | JSON string | `{"tokens":["I","go","to","school"]}` | tokens 배열 (길이 ≥ 2, 각 원소 비어있지 않은 문자열) |

**tokens 저장 형식**: `Question.extra_data` 객체의 `tokens` 배열 (JSON).  
CSV `extra_data` 컬럼에 JSON 문자열로 입력 → 서버에서 파싱하여 저장.

**중복 단어 허용**: `{"tokens":["I","go","to","school","to","learn"]}` 처럼 같은 단어가 여러 번 나올 수 있음.

**answer ↔ tokens 일치 검증**: answer를 공백 정규화한 결과가 `tokens.join(' ')`와 일치해야 함.

**정답 판정**: 공백 정규화 + 대소문자 무시 → `I  go  to school` = `i go to school`

**CSV 예시**:
```csv
game_code,question_type,question_text,answer,extra_data,category,level,explanation
GAME-004,SENTENCE_ORDER,나는 학교에 간다,I go to school,"{""tokens"":[""I"",""go"",""to"",""school""]}",SENTENCE,초급,주어+동사+전치사+명사
```

> **주의**: CSV에서 `extra_data` 컬럼의 JSON 문자열은 큰따옴표를 `""`로 이스케이프해야 하거나, 필드 전체를 큰따옴표로 감싸야 합니다.

---

### GAME-006 — 단어 뜻 객관식 (MULTIPLE_CHOICE)

| column_name | required | type | example | validation |
|---|---|---|---|---|
| `game_code` | 필수 | string | `GAME-006` | 고정값 |
| `question_type` | 필수 | string | `MULTIPLE_CHOICE` | 고정값 |
| `question_text` | 필수 | string | `apple의 뜻은?` | 문제 텍스트 |
| `answer` | 필수 | string | `사과` | option_1~4 중 하나와 정확히 일치 |
| `option_1` | 필수 | string | `사과` | 비어있으면 안 됨 |
| `option_2` | 필수 | string | `바나나` | 비어있으면 안 됨 |
| `option_3` | 필수 | string | `포도` | 비어있으면 안 됨 |
| `option_4` | 필수 | string | `수박` | 비어있으면 안 됨 |

**options 저장 형식**: `option_1` ~ `option_4` 개별 컬럼 (4개 모두 필수).  
하나의 `options` 컬럼이 아닌 4개 분리 컬럼 사용 (기존 parser와 가장 안정적).

**검증 규칙**:
- option_1~4 모두 필수 (4개 미만 시 오류)
- option 간 중복 불가 (대소문자 무시)
- answer는 option 중 하나와 정확히 일치해야 함

**정답 판정**: trim만 적용 (선택지 원본과 정확 매칭)

**CSV 예시**:
```csv
game_code,question_type,question_text,answer,option_1,option_2,option_3,option_4,category,level,explanation
GAME-006,MULTIPLE_CHOICE,apple의 뜻은?,사과,사과,바나나,포도,수박,VOCABULARY,초급,사과는 과일입니다
GAME-006,MULTIPLE_CHOICE,book의 뜻은?,책,책,연필,지우개,자,VOCABULARY,초급,
```

---

### GAME-009 — 듣고 정답 선택 (LISTENING_CHOICE)

| column_name | required | type | example | validation |
|---|---|---|---|---|
| `game_code` | 필수 | string | `GAME-009` | 고정값 |
| `question_type` | 필수 | string | `LISTENING_CHOICE` | 고정값 |
| `question_text` | 필수 | string | `음성을 듣고 알맞은 뜻을 고르세요` | 지시문 (비어있으면 안 됨) |
| `answer` | 필수 | string | `책` | option_1~4 중 하나와 정확히 일치 |
| `option_1` | 필수 | string | `책` | 비어있으면 안 됨 |
| `option_2` | 필수 | string | `연필` | 비어있으면 안 됨 |
| `option_3` | 필수 | string | `지우개` | 비어있으면 안 됨 |
| `option_4` | 필수 | string | `노트` | 비어있으면 안 됨 |
| `audio_url` | 필수 | string | `https://media.base44.com/xxx.mp3` | 비어있으면 안 됨 |

**audio_url 정책**:
- CSV 업로드 단계: 빈 audio_url → `MISSING_REQUIRED` 오류
- 플레이 단계 (서버 sanitize): audio_url이 없으면 해당 문제를 세션에서 제외 (null 반환)
- URL 형식 검증은 CSV 단계에서 하지 않음 (문자열 비어있음 여부만 체크)
- 실제 오디오 파일 제작/업로드는 별도 TASK에서 진행

**검증 규칙**:
- audio_url 필수 (빈 문자열 불가)
- option_1~4 모두 필수
- option 간 중복 불가 (대소문자 무시)
- answer는 option 중 하나와 정확히 일치해야 함

**정답 판정**: trim만 적용

**CSV 예시**:
```csv
game_code,question_type,question_text,answer,option_1,option_2,option_3,option_4,audio_url,category,level,explanation
GAME-009,LISTENING_CHOICE,음성을 듣고 알맞은 뜻을 고르세요,책,책,연필,지우개,노트,https://media.base44.com/your-audio.mp3,LISTENING,초급,book은 책을 의미합니다.
```

---

## 4. 게임별 validation rule 요약

| 검증 항목 | GAME-001 | GAME-004 | GAME-006 | GAME-009 |
|---|---|---|---|---|
| game_code 없음 | ✅ 공통 | ✅ 공통 | ✅ 공통 | ✅ 공통 |
| 지원 불가 game_code | ✅ 공통 | ✅ 공통 | ✅ 공통 | ✅ 공통 |
| question_text 없음 | ✅ 공통 | ✅ 공통 | ✅ 공통 | ✅ 공통 |
| answer 없음 | ✅ 공통 | ✅ 공통 | ✅ 공통 | ✅ 공통 |
| question_type 불일치 | ✅ | ✅ | ✅ | ✅ |
| extra_data 없음 | — | ✅ | — | — |
| tokens 파싱 실패 | — | ✅ | — | — |
| 빈 token | — | ✅ | — | — |
| answer ≠ tokens | — | ✅ | — | — |
| options 부족 | — | — | ✅ | ✅ |
| 중복 option | — | — | ✅ | ✅ |
| answer ≠ option | — | — | ✅ | ✅ |
| audio_url 없음 | — | — | — | ✅ |

---

## 5. 템플릿 전략 추천

**게임별 CSV 4개 (Option B)** 추천.

이유:
- 각 게임의 필수 컬럼이 다름 (GAME-004는 extra_data, GAME-009는 audio_url)
- 통합 CSV는 빈 컬럼이 많아 운영자 실수 가능성 증가
- 현재 pipeline이 1파일 1 game_code 구조이므로 자연스러움
- UI에서 4개 템플릿 다운로드 버튼 제공

---

## 6. 오류 표시

CSV 검증 실패 시 사용자에게 표시되는 정보:
- **행 번호** (header = 1행, 데이터는 2행부터)
- **컬럼명** (어느 필드에서 오류 발생)
- **오류 메시지** (한국어 설명)

오류가 있는 행은 import되지 않으며, 유효한 행만 부분 import됨 (PARTIAL 상태).