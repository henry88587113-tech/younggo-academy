# 통합 영업센터 (영고 개인레슨 · 플레이온 가맹점)

영고 개인레슨 상담 신청과 플레이온 가맹점 상담 신청을 한 곳에서 확인하는 **독립 포털**입니다.
플레이온 본사 관리자 메뉴(`#/hq/...`)와는 분리되어 있어, 영업사원에게 이 주소만 알려 주면 됩니다.

## 주소

| 화면 | 주소 |
| --- | --- |
| 통합 영업센터 | `https://henry88587113-tech.github.io/younggo-academy/sales/` |
| 영고 개인레슨 신청(고객용) | `https://henry88587113-tech.github.io/speak-young-go/#/study` |
| 사원 전용 링크 (예시) | `https://henry88587113-tech.github.io/speak-young-go/#/study?ref=kim01` |
| 가맹점 상담 링크 (예시) | `https://henry88587113-tech.github.io/younggo-academy/?ref=kim01` |

## 로그인

- **본사 관리자**: PIN `<본사 PIN · HQ_PIN 환경변수>` (전체 내역 · 사원 관리 · 실적)
- **영업사원**: 사원 코드 + 4자리 PIN (본인 코드로 접수된 신청만 보임)

## 화면에서 할 수 있는 일

**본사**
- 탭: 전체 / 영고 개인레슨 / 플레이온 가맹점, 이름·전화번호·사원코드 검색, 상태 필터
- 신청 카드에서 **통화 가능 시간**이 초록 배지로 가장 크게 보임
- 상태 변경(신규 → 통화예정 → 상담완료 → 등록완료), 관리자 메모
- 영업사원 등록(이름·코드·연락처·PIN) / 활성·비활성 / 삭제 / 전용 링크 1클릭 복사 / 사원별 접수·신규·등록완료 집계

**영업사원**
- 내 코드로 접수된 신청만 조회, 상태 변경, 상담 메모
- 내 개인레슨 링크·가맹점 링크 복사

## 데이터 (Firebase `playon-academy` · Firestore)

- `sales_reps`: `{ code, name, phone, pin, active, createdAt }` (문서 ID = id)
- `sales_leads`: `{ type: 'personal_lesson' | 'franchise', refCode, repName, name, phone, preferredCallTime, program, memo, status, adminNote, repNote, source, createdAt, updatedAt }`

## 신청이 들어오는 길

1. **영고 개인레슨** — `#/study` 폼 제출 → `sales_leads`(playon)에 저장 + 영고 Firestore(`speak-young-go-live`)에 백업 저장.
   둘 다 실패하면 브라우저에 보관했다가 연결되면 다시 보냅니다.
2. **플레이온 가맹점** — 공개 홈의 ‘가맹점 신청’ 창(통화 가능 시간 선택 포함) → 기존 `FranchiseInquiry` 접수 + `sales_leads`(`type:'franchise'`) 기록.

`?ref=사원코드`는 처음 들어온 순간 브라우저(localStorage)에 저장되어, 게임·교재를 둘러본 뒤 신청해도 그 사원 실적으로 들어갑니다.

## 영상 넣기

`speak-young-go` 저장소의 `public/videos/younggo-study-guide.mp4` 에 파일을 넣고 다시 배포하면
`#/study` 영상 영역에서 바로 재생됩니다. 파일이 없으면 ‘영상 준비 중’ 카드가 대신 보입니다.

## 파트너(영업사원) 모집 페이지

| 화면 | 주소 |
| --- | --- |
| 파트너 모집·지원 | `https://henry88587113-tech.github.io/younggo-academy/sales/apply.html` |

- 한국어 / English 전환, 영고 5단계 시스템 소개, 수익 계산기(과정·학생 수·누적 개월), 진행 3단계
- **AI 상담 채팅** — `hq_settings/gemini` 키로 Gemini(`gemini-3.5-flash-lite`)가 답하고, 키가 없거나 한도면 내장 FAQ로 폴백.
  첫 질문은 `partner_chats`에 익명 기록되어 퍼널의 ‘채팅 상담’ 수로 집계된다.
- **지원 폼** — `partner_applications`에 `{ name, contact, contactType, country, channelType, channelName, followers, desiredCode, memo, status:'pending', createdAt }` 저장.

## 본사: 파트너 지원 승인

- 상단 **퍼널 현황판**: ① 제안 메일 발송(`partner_funnel/summary.sentCount`, 본사가 +1/+10/직접 입력) → ② 채팅 상담(`partner_chats`) → ③ 파트너 신청(`partner_applications`) → ④ 승인·활동(활성 `sales_reps`)
- **[파트너 지원] 탭**(대기 배지): 지원서 목록 → **[승인 및 코드 발급]**(사원 코드·4자리 PIN 확인/수정) → `sales_reps` 즉시 등록 + `partner_applications.status='approved'` + 사원에게 보낼 **안내 문구 1클릭 복사**(코드·PIN·영업센터 주소·전용 링크, KO/EN)
- **[보류] / [반려] / [대기로 되돌리기]** 처리

## 결제 · 환불 · 정산 (25%)

- 고객 수강 결제 주기는 **1개월(월 단위)**, 파트너 정산은 **환불 여부 확인 후 매월** 진행하며 **환불 건은 자동 제외**한다.
- 본사가 상태를 `등록완료(enrolled)`로 바꾸거나 카드의 **[결제 처리]**를 누르면 요금제 금액(또는 직접 입력)이 `paidAmount`, `commissionAmount = round(paidAmount × 0.25)`, `paidAt`으로 저장된다.
- 상단 요약: **총 결제 매출 · 사원 정산 합계(25%) · 결제 완료 건수 · 이번 달 누적 정산 · 환불 제외 건수**
- 상태에 **`환불됨(refunded)`**을 고르면 해당 건이 매출·정산 합계에서 즉시 빠지고, 사원 카드에도 `환불 제외` 배지가 붙는다.
- 영업사원 화면 상단에 **💰 내 누적 수익(매출 25%)** 카드 — 결제 완료 고객의 25% 합계, 이번 달 누적, 환불 제외 건수.

## 폰 앱처럼 설치 (PWA)

영업사원이 폰 홈 화면에 앱처럼 설치해 클릭 한 번으로 실시간 데이터를 엽니다.

| 항목 | 내용 |
| --- | --- |
| 주소 | `https://henry88587113-tech.github.io/younggo-academy/sales/` |
| 매니페스트 | `public/sales/manifest.json` — 이름 `영고 통합 영업센터`, 짧은 이름 `영고 영업센터`, `standalone`, 테마 `#0f172a` |
| 아이콘 | `public/sales/icon-192.png`, `icon-512.png`(+ 안드로이드용 `icon-maskable-512.png`) — 네이비 + 에메랄드/골드 `YG` |
| 서비스워커 | `public/sales/sw.js` — 범위 `/sales/`. **네트워크 우선**이라 새 배포가 바로 반영되고, Firebase(Firestore 실시간·인증)와 외부 CDN 요청은 아예 가로채지 않는다 |
| 설치 버튼 | 로그인 화면 카드 + 로그인 후 상단바 `📱 앱 설치`. Chrome/안드로이드는 OS 설치 팝업, iOS Safari·인앱 브라우저는 환경별 3단계 안내 모달. 이미 설치된 앱(standalone)에서는 버튼 숨김 |

- 설치 파일을 바꾸면 `python3 scripts/make-sales-icons.py` 로 아이콘을 다시 만든다.
- 검증: `python3 scripts/verify_sales_pwa.py [라이브 URL]` (매니페스트·아이콘 200, 서비스워커 Active, 실시간 연결, 콘솔 에러 0건, 설치 버튼·안내 문구, 캡처).

## 보안 참고 (중요)

`playon-academy` Firestore 규칙은 “읽기 공개 / 쓰기는 로그인(익명 포함) 사용자”입니다.
그래서 `sales_leads`(고객 전화번호)와 `sales_reps`(사원 PIN)는 지금 구조에서는 익명 접속으로도 읽을 수 있습니다.
플레이온 앱 전체가 같은 방식이지만, 개인정보가 쌓이는 만큼 다음 단계로 조이는 것을 권합니다.

- 규칙에서 `sales_*` 컬렉션의 읽기를 막고, 본사/사원 조회는 Cloud Function(서버)에서 PIN 검증 후 반환
- 또는 Firebase Auth 실제 계정 + 커스텀 클레임(`role: 'hq' | 'rep'`)으로 전환
