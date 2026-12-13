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

- **본사 관리자**: PIN `88587113` (전체 내역 · 사원 관리 · 실적)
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

## 보안 참고 (중요)

`playon-academy` Firestore 규칙은 “읽기 공개 / 쓰기는 로그인(익명 포함) 사용자”입니다.
그래서 `sales_leads`(고객 전화번호)와 `sales_reps`(사원 PIN)는 지금 구조에서는 익명 접속으로도 읽을 수 있습니다.
플레이온 앱 전체가 같은 방식이지만, 개인정보가 쌓이는 만큼 다음 단계로 조이는 것을 권합니다.

- 규칙에서 `sales_*` 컬렉션의 읽기를 막고, 본사/사원 조회는 Cloud Function(서버)에서 PIN 검증 후 반환
- 또는 Firebase Auth 실제 계정 + 커스텀 클레임(`role: 'hq' | 'rep'`)으로 전환
