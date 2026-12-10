# PLAYON — 역할별 권한 매트릭스

> 본 문서는 각 역할별 Portal 접근 권한과 기능 권한을 정의한다.  
> 역할은 `AcademyMember.role`에 저장되며, HQ 권한은 `User.role === 'admin'`으로 프록시한다.

---

## 1. 역할 정의

| 역할 | 설명 | 부여 주체 |
|---|---|---|
| `HQ_SUPER_ADMIN` | 본사 최고 관리자. 모든 학원/데이터 접근 | 본사 (초기 설정) |
| `HQ_ADMIN` | 본사 관리자. 지정 학원 관리 | HQ_SUPER_ADMIN |
| `ACADEMY_OWNER` | 학원 원장. 해당 학원 전체 관리 | HQ (학원 생성 시) |
| `ACADEMY_ADMIN` | 학원 관리자. 해당 학원 운영 관리 | ACADEMY_OWNER / HQ |
| `TEACHER` | 강사. 담당 반 학생 조회 (향후) | ACADEMY_OWNER / ACADEMY_ADMIN (teacher_linkAccount) |
| `STUDENT` | 학생. 게임 플레이, 본인 이력/랭킹 조회 | ACADEMY_OWNER / ACADEMY_ADMIN (student_linkAccount) |

---

## 2. Portal 접근 권한

| Portal | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Public** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **HQ** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Academy** | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| **Teacher** | ❌ | ❌ | ❌ | ❌ | ✅ (향후) | ❌ |
| **Student** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

**비고**:
- HQ 권한은 `User.role === 'admin'`으로 프록시 (HQ_SUPER_ADMIN / HQ_ADMIN 구분은 AcademyMember.role로 확인)
- ACADEMY_OWNER와 ACADEMY_ADMIN은 동일한 Academy Portal 접근 권한을 가짐
- TEACHER 포털은 현재 미구현 (향후 제공 예정)

---

## 3. 기능별 권한 매트릭스

### 3.1 Academy 데이터 조회

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 전체 학원 목록 조회 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 특정 학원 상세 조회 | ✅ | ✅ | 본인 학원만 | 본인 학원만 | ❌ | ❌ |
| 학원 개통 상태 조회 | ✅ | ✅ | 본인 학원만 | 본인 학원만 | ❌ | ❌ |

### 3.2 Academy 데이터 수정

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 학원 생성 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 학원 정보 수정 | ✅ | ✅ | 본인 학원 브랜딩만 | 본인 학원 브랜딩만 | ❌ | ❌ |
| 학원 상태 변경 (SUSPEND 등) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 학원-관리자 연결 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

### 3.3 학생 관리

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 학생 목록 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | 담당 반만 (향후) | ❌ |
| 학생 등록 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 학생 정보 수정 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 학생 상태 변경 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 학생 반 배정 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 학생 학습 이력 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | 담당 반만 (향후) | 본인만 |

### 3.4 강사 관리

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 강사 목록 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | ❌ | ❌ |
| 강사 등록 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 강사 정보 수정 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 강사 상태 변경 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |

### 3.5 반(Class) 관리

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 반 목록 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | 담당 반만 (향후) | ❌ |
| 반 생성 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 반 정보 수정 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 반 상태 변경 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 담당 강사 배정 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |

### 3.6 문제 관리

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| GLOBAL 문제 조회 | ✅ | ✅ | ✅ (READ) | ✅ (READ) | ✅ (READ, 향후) | ✅ (PLAY) |
| GLOBAL 문제 생성/수정/삭제 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| ACADEMY 문제 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | ✅ (본인 학원, 향후) | ✅ (PLAY) |
| ACADEMY 문제 생성/수정/삭제 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| TEST 문제 조회 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 문제 플레이 (게임 내) | ❌ | ❌ | ✅ | ✅ | ✅ (향후) | ✅ |

### 3.7 CSV 업로드

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| CSV 업로드 (본인 학원) | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| CSV 업로드 (대리, 선택 학원) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| CSV 업로드 이력 조회 (본인) | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| CSV 업로드 이력 조회 (전체) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| CSV 배치 취소 | ✅ | ✅ | ✅ (본인) | ✅ (본인) | ❌ | ❌ |

### 3.8 게임 관리

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| GameCatalog 조회 | ✅ | ✅ | ✅ | ✅ | ✅ (향후) | ✅ |
| GameCatalog 생성/수정 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| AcademyGameConfig 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | ❌ | ❌ |
| AcademyGameConfig enabled 변경 | ✅ (대리) | ✅ (대리) | ✅ | ✅ | ❌ | ❌ |
| 게임 플레이 | ❌ | ❌ | ✅ | ✅ | ✅ (향후) | ✅ |

### 3.9 통계

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 학원 전체 통계 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | ❌ | ❌ |
| 반별 통계 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | 담당 반만 (향후) | ❌ |
| 학생별 활동 통계 | ✅ (전체) | ✅ (전체) | ✅ (본인 학원) | ✅ (본인 학원) | 담당 반만 (향후) | 본인만 |

### 3.10 랭킹

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 학원 전체 랭킹 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | ❌ | ❌ |
| 반별 랭킹 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | 담당 반만 (향후) | ❌ |
| 게임별 랭킹 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ✅ (본인) | ❌ | ❌ |
| 본인 순위 조회 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

### 3.11 결제 (향후)

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 플랜/구독 관리 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 결제 처리 | ✅ | ✅ | ✅ (본인 학원) | ❌ | ❌ | ❌ |
| 인보이스 조회 | ✅ (전체) | ✅ (전체) | ✅ (본인) | ❌ | ❌ | ❌ |
| 플랜 업그레이드 | ✅ | ✅ | ✅ (본인 학원) | ❌ | ❌ | ❌ |

### 3.12 감사 로그 (AuditLog)

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 감사 로그 조회 | ✅ (전체) | ✅ (전체) | ❌ | ❌ | ❌ | ❌ |
| 감사 로그 상세 조회 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 감사 로그 수정/삭제 | ❌ (append-only) | ❌ | ❌ | ❌ | ❌ | ❌ |

**AuditLog action 목록**:
- `ACADEMY_CREATED` — 학원 생성 (academy_createWithOnboarding)
- `ACADEMY_UPDATED` — 학원 정보 수정 (hq_updateAcademy)
- `ACADEMY_GAME_CONFIG_UPDATED` — 게임 설정 변경 (hq_updateAcademyGameConfig)

### 3.13 BattleLingo (향후 예정 권한)

| 기능 | HQ_SUPER_ADMIN | HQ_ADMIN | ACADEMY_OWNER | ACADEMY_ADMIN | TEACHER | STUDENT |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 대회 생성/관리 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| 대회 참가 신청 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| 대회 리더보드 조회 | ✅ | ✅ | ✅ (본인 학원) | ✅ (본인 학원) | ✅ (향후) | ✅ |
| 매치 참가 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| 대회 결과 관리 | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 4. 권한 검증 구현 위치

| 검증 | 구현 위치 | 함수 |
|---|---|---|
| HQ 권한 | `base44/shared/academyQuestions.ts` | `resolveHQ()` |
| Academy 관리자 권한 | `base44/shared/academyAuth.ts` | `resolveAcademyContext()` |
| Student 권한 | `base44/shared/studentPlayAuth.ts` | `resolveStudentPlayContext()` (V1: ACTIVE STUDENT membership 다중 검증) |
| Cross-academy 소유권 | `base44/shared/academyPeople.ts` | `assertOwnAcademy()` |
| 학생/강사 로그인 계정 연결 | `base44/shared/accountLinking.ts` | `linkAccountToUser()`, `validateRoleConflict()`, `ensureMembership()` |
| 역할 충돌 검증 (V1) | `base44/shared/accountLinking.ts` | `validateRoleConflict()` (다른 학원 동일 역할, 다른 역할 카테고리) |
| Question 쓰기 권한 | `base44/shared/academyQuestions.ts` | `assertQuestionWritable()` |
| 학생/세션 접근 | `base44/shared/learningHistory.ts` | `validateStudent()`, `validateSession()` |

---

## 5. 프론트엔드 라우트 가드

| 가드 | 위치 | 적용 Portal | 검증 방식 |
|---|---|---|---|
| `ProtectedRoute` | `src/components/ProtectedRoute.jsx` | 모든 인증 페이지 | 인증 여부 |
| `HQRouteGuard` | `src/components/hq/HQRouteGuard.jsx` | HQ | `User.role === 'admin'` |
| `AcademyRouteGuard` | `src/components/academy/AcademyRouteGuard.jsx` | Academy | `academy_checkPortalAccess()` |
| `StudentRouteGuard` | `src/components/student/StudentRouteGuard.jsx` | Student | `student_getPlayContext()` |