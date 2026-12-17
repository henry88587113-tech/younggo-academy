# 2027년 코리언클릭 국제교육원 모집 — 공고 · 신청서 · 원장 접수판

2026-12-17 성헌님 지시로 만든 **2027년 1년 과정** 모집 흐름이다.
공고 링크 하나로 `3분 입학진단 → 수강 신청서 제출 → 원장 화면 접수 확인`까지 이어진다.

## 1. 모집 조건 (한 곳에서 고친다)
`src/data/koreanRecruit2027.js` 의 `KOREAN_RECRUIT`

| 항목 | 값 |
|---|---|
| 모집 기간 | 2026. 12. 17. ~ 2027. 1. 2. (KST) |
| 수업 | 매주 목요일 · 주 1회 1시간 (Zoom 라이브 · AI 자동 수업 + 게임) |
| 1타임 초급반 | 20:00 ~ 21:00 (KST) · 정원 20명 |
| 2타임 중급반 | 21:00 ~ 22:00 (KST) · 정원 20명 |
| 신청 항목 | 이름 · 국적 · 전화번호 · 왓츠앱 닉네임/번호 · 이메일 · 성별 |
| 자동 기록 | 배정 반 · 5영역 점수 · 초급/중급 점수 · 신청 일시 |

모집 기간 판정·마감 카운트다운·신청서 검사(`validateApplication`)·왓츠앱 링크(`whatsappLink`)가
이 파일에 있고, 화면과 서버 함수·qa-gate 가 함께 쓴다. 기간을 바꾸려면 이 파일만 고친다.

## 2. 화면
| 화면 | 주소 | 파일 |
|---|---|---|
| 원페이지 모집공고 | `#/a/koreanclick/recruit` | `src/pages/public/KoreanRecruitPage.jsx` → `src/components/korean/KoreanRecruit.jsx` |
| 홈 요약 배너 | `#/a/koreanclick` | `KoreanRecruitBanner` (같은 파일) |
| 3분 입학진단 | 공고의 CTA | `KoreanLevelTest.jsx` (12문항 → 초급/중급, 5영역 점수) |
| 수강 신청서 | 진단 결과 뒤 자동 / `?apply=1` 로 바로 | `KoreanApplicationForm.jsx` |
| 원장 신청자 패널 | `#/academy/korean` | `KoreanApplicationsPanel.jsx` (scope `academy`) |
| 본사 신청자 패널 | `#/hq/korean` | 같은 패널 (scope `hq`) |

- 공고·신청서의 모든 문구는 `src/lib/koreanStrings.js` 의 6개국어 사전(KO/EN/JA/VI/ID/ZH)에 있다.
  사전에 없는 키는 한국어 원문이 그대로 보인다.
- `?apply=1` 은 진단을 이미 본 학생이나 바로 신청하려는 학생용이다. 이 브라우저에 남은 진단 결과가
  있으면 반·5영역 점수가 신청서에 자동으로 들어간다.

## 3. 저장 (Firestore `KoreanApplication`)
| 함수 | 하는 일 |
|---|---|
| `korean_apply` (`action: counts`) | 반별 신청 인원·잔여석 (공개, 개인정보 없이 숫자만) |
| `korean_apply` (`action: submit`) | 모집 기간·정원·입력값을 서버에서 다시 확인하고 신청서 저장 |
| `korean_applications` (`action: list`) | 원장(멤버십에서 도출) 또는 본사(scope `hq`)가 우리 학원 신청서만 조회 |
| `korean_applications` (`action: status`) | 접수(received) / 승인(approved) / 대기(waiting) |
| `korean_applications` (`action: delete`) | 신청서 삭제 (스팸·검증용) |

문서 모양: `cohort:'2027' · class_id · status · name · nationality · phone · whatsapp ·
whatsapp_link · email · gender · level_score · domains{5} · source(test|direct) · application_no · applied_at`

- 신청서에는 개인정보가 있으므로 공고 화면은 인원수만 읽고, 표·CSV 는 원장·본사 화면에서만 만든다.
- 원장 패널은 20명 정원 대비 인원·잔여석·정원 마감을 보여 주고, 왓츠앱 번호는 `wa.me` 채팅,
  닉네임만 있으면 눌러서 복사한다. CSV 는 BOM 포함(엑셀 한글 깨짐 없음).

## 4. 확인
```bash
node qa-gate/gate.mjs            # 11-⑧: 모집 기간·정원·신청서 검사·왓츠앱 링크·CSV
node scripts/verify-korean-recruit-2027.mjs         # 로컬 dist
BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-recruit-2027.mjs
```
검증 스크립트는 실제로 신청서를 한 건 제출해 원장 화면에서 확인한 뒤 **그 신청서를 지운다**.
