# PLAYON — 테넌시 보안 원칙

> 본 문서는 멀티학원 플랫폼의 테넌시(학원 간 데이터 격리) 보안 원칙을 정의한다.  
> 모든 Backend Function과 프론트엔드 코드는 본 원칙을 따른다.

---

## 1. 핵심 원칙

### 1.1 academy_id 신뢰 불가

> **academy_id는 Academy/Student 일반 사용자 요청 body, URL, localStorage 값을 신뢰하지 않는다.**

클라이언트가 전송하는 `academy_id` 값은 변조 가능하므로 보안 결정에 사용할 수 없다.

| 소스 | 신뢰 여부 | 비고 |
|---|---|---|
| 요청 body의 `academy_id` | ❌ 신뢰 불가 | 클라이언트 변조 가능 |
| URL 파라미터의 `academy_id` | ❌ 신뢰 불가 | 직접 조작 가능 |
| localStorage의 `academy_id` | ❌ 신뢰 불가 | 개발자 도구로 수정 가능 |
| 서버에서 AcademyMember에서 도출한 `academy_id` | ✅ 신뢰 | 인증된 사용자의 멤버십 기반 |

### 1.2 Academy Portal의 academy_id 서버 결정

> **Academy Portal의 academy_id는 서버가 AcademyMember에서 결정한다.**

```
User 로그인
  → base44.auth.me()
  → AcademyMember.filter({ user_id, status: 'ACTIVE' }) [서비스 롤]
  → role = ACADEMY_OWNER 또는 ACADEMY_ADMIN 필터
  → membership.academy_id = 확정된 academy_id
  → 클라이언트 전송값 무시
```

**구현**: `base44/shared/academyAuth.ts` → `resolveAcademyContext()`

### 1.3 Student Portal의 academy_id, student_id 서버 결정

> **Student Portal의 academy_id와 student_id는 서버가 로그인 사용자 관계에서 결정한다.**

```
User 로그인
  → base44.auth.me()
  → AcademyMember.filter({ user_id, role: 'STUDENT', status: 'ACTIVE' }) [서비스 롤]
  → ACTIVE STUDENT membership이 2개 이상이면 STUDENT-PLAY-009 (MULTIPLE-STUDENT-MEMBERSHIPS)
  → StudentProfile.filter({ user_id, academy_id: membership.academy_id }) [서비스 롤]
  → StudentProfile.academy_id === AcademyMember.academy_id 일치 검증
  → student_id = StudentProfile.id
  → academy_id = StudentProfile.academy_id
  → 클라이언트 전송값 무시
```

**구현**: `base44/shared/studentPlayAuth.ts` → `resolveStudentPlayContext()`

### 1.3.1 학생/강사 로그인 계정 연결 (V1 정책)

> **StudentProfile / TeacherProfile과 로그인 User 연결은 Backend Function을 통해서만 수행된다.**

V1 정책:
1. Profile은 로그인 계정 없이 생성 가능 (`user_id: null`)
2. `student_create` / `teacher_create`는 `body.user_id`를 무시하고 항상 `user_id: null`로 Profile 생성
3. 실제 로그인 계정 연결은 `student_linkAccount` / `teacher_linkAccount` Function을 통해서만 수행
4. 한 User → 한 StudentProfile / 한 TeacherProfile (Profile 중복 연결 금지)
5. 한 User → 한 학원의 STUDENT membership (다른 학원 STUDENT membership 금지)
6. 역할 카테고리 중복 금지 (ACADEMY_OWNER + STUDENT, TEACHER + STUDENT 등)

**구현**: `base44/shared/accountLinking.ts` → `linkAccountToUser()`

**연결 흐름**:
```
Academy 관리자 요청 { student_id, user_email }
  → resolveAcademy() → academy_id, svc 도출 (클라이언트 academy_id 무시)
  → StudentProfile.academy_id === academy_id 검증 (cross-academy 방지)
  → StudentProfile.user_id 이미 존재 시 ALREADY-LINKED
  → 이메일 정규화 (trim + lowercase) → Base44 User 조회
  → 역할 충돌 검증 (다른 학원 STUDENT, 다른 역할 카테고리)
  → Profile 중복 연결 검사 (한 User → 한 StudentProfile)
  → AcademyMember 생성 또는 재활성화 (ACTIVE 재사용, INACTIVE→ACTIVE 복구)
  → StudentProfile.user_id = targetUser.id 연결
```

**에러 코드**:
| 코드 | 의미 |
|---|---|
| `STUDENT-ACCOUNT-003` / `TEACHER-ACCOUNT-003` | Cross-academy Profile 접근 거부 |
| `STUDENT-ACCOUNT-004` / `TEACHER-ACCOUNT-004` | 이미 로그인 계정 연결됨 (ALREADY-LINKED) |
| `STUDENT-ACCOUNT-005` / `TEACHER-ACCOUNT-005` | 가입 사용자를 찾을 수 없음 (USER-NOT-FOUND) |
| `STUDENT-ACCOUNT-006` / `TEACHER-ACCOUNT-006` | 다른 학원 동일 역할 membership 존재 (MULTI-ACADEMY-DENIED) |
| `STUDENT-ACCOUNT-007` / `TEACHER-ACCOUNT-007` | 다른 역할 카테고리 충돌 (ROLE-CONFLICT) |
| `STUDENT-ACCOUNT-008` / `TEACHER-ACCOUNT-008` | 한 User에 이미 Profile 연결됨 (USER-ALREADY-HAS-PROFILE) |

### 1.4 Cross-Academy 소유권 검증

> **다른 학원의 Entity ID가 요청되어도 서버 함수에서 반드시 academy_id 소유권을 검증한다.**

모든 Entity 조회/수정/삭제 시, 해당 레코드의 `academy_id`가 현재 컨텍스트의 `academy_id`와 일치하는지 확인한다.

| 검증 함수 | 위치 | 적용 대상 |
|---|---|---|
| `assertOwnAcademy()` | `base44/shared/academyPeople.ts` | Student/Teacher/Class 등 모든 academy 소속 레코드 |
| `validateStudent()` | `base44/shared/learningHistory.ts` | StudentProfile 접근 시 |
| `validateSession()` | `base44/shared/learningHistory.ts` | GameSession 접근 시 |
| `validateQuestionForStudent()` | `base44/shared/learningHistory.ts` | Question 접근 시 (GLOBAL/ACADEMY/TEST 구분) |
| `assertQuestionWritable()` | `base44/shared/academyQuestions.ts` | Question 쓰기 시 (GLOBAL/TEST 차단 + cross-academy 차단) |
| `validateClassInAcademy()` | `base44/shared/learningAnalytics.ts`, `base44/shared/ranking.ts` | 반 기반 통계/랭킹 시 |

### 1.5 Entity 직접 조회 금지

> **Academy/Student 페이지에서 Base44 Entity를 직접 조회하지 않는다.**

프론트엔드에서 `base44.entities.EntityName.filter()` / `.get()` / `.create()` 등을 직접 호출하는 것은 금지한다.

| Portal | 직접 조회 | 허용 방식 |
|---|---|---|
| Academy | ❌ 금지 | Backend Function 경유 (resolveAcademy 검증 포함) |
| Student | ❌ 금지 | Backend Function 경유 (resolveStudentPlayContext 검증 포함) |
| HQ | ✅ 허용 (admin RLS) | 직접 조회 가능. 단, 보안 검증은 Backend Function에서 수행 |
| Public | 부분 허용 | `ContactInquiry` 생성만 (RLS: create 공개) |

### 1.6 검증된 Backend Function 경유

> **일반 사용자 데이터 접근은 검증된 Backend Function을 통해서만 한다.**

모든 Backend Function은 진입점에서 다음 검증 중 해당하는 것을 수행한다:

1. **인증 검증**: `base44.auth.me()` → 사용자 확인
2. **권한 검증**: `resolveAcademy()` / `resolveHQContext()` (HQ) / `resolveStudentForLearning()` → 역할 확인
3. **테넌시 검증**: `assertOwnAcademy()` / `validateStudent()` / `validateSession()` → academy_id 일치 확인
4. **상태 검증**: Academy.status, AcademyMember.status, StudentProfile.status → 활성 상태 확인

### 1.7 asServiceRole 사용 전 검증

> **asServiceRole 사용 전 반드시 사용자와 tenant context를 검증한다.**

`base44.asServiceRole`은 RLS를 우회하므로, 사용하기 전에 반드시:
1. 현재 사용자 인증 확인 (`base44.auth.me()`)
2. 권한/역할 확인 (`resolveAcademy()` / `resolveHQContext()` (HQ) / `resolveStudentPlayContext()`)
3. academy_id 도출 (멤버십 기반, 클라이언트 값 무시)

```typescript
// 올바른 패턴
const { academy_id, svc } = await resolveAcademy(base44);
// 이제 svc (asServiceRole)를 사용해도 안전 — academy_id가 검증됨
const students = await svc.entities.StudentProfile.filter({ academy_id });

// 잘못된 패턴 (금지)
const svc = base44.asServiceRole;
const academy_id = req.body.academy_id; // 신뢰 불가
const students = await svc.entities.StudentProfile.filter({ academy_id });
```

### 1.8 HQ 전용 academy_id 예외

> **HQ 전용 작업만 명시적으로 선택된 academy_id를 받을 수 있으며 먼저 HQ 권한을 검증한다.**

HQ 관리자는 특정 학원을 선택하여 대리 작업을 수행할 수 있다. 이 경우에도:
1. **반드시 `resolveHQContext()`로 HQ 권한을 먼저 검증**한다.
2. 검증 통과 후에만 클라이언트가 전송한 `academy_id`를 사용한다.
3. 대상 학원의 상태를 확인한다 (TERMINATED 차단 등).

```typescript
// HQ 패턴
const { svc, user } = await resolveHQ(base44); // resolveHQ는 hqAuth.ts의 resolveHQContext를 위임
if (!svc) return fail('AUTH-ACCESS-DENIED', '...');
// HQ 권한 확인 완료 — 이제 body의 academy_id 사용 가능
const targetAcademyId = body.academy_id;
const academy = await validateTargetAcademy(svc, targetAcademyId);
```

**구현**: `base44/shared/csvPipeline.ts` → `validateTargetAcademy()`, `base44/shared/hqAuth.ts` → `resolveHQContext()` (중앙 판정), `base44/shared/academyQuestions.ts` → `resolveHQ()` (호환 wrapper)

---

## 2. 에러 코드 체계

모든 보안 검증 실패는 표준 에러 코드로 응답한다.

| 접두사 | 도메인 | 예시 |
|---|---|---|
| `AUTH-` | 인증 | `AUTH-001` (미인증), `AUTH-ACCESS-DENIED` (권한 없음) |
| `ACADEMY-AUTH-` | 학원 인증 | `ACADEMY-AUTH-001` ~ `ACADEMY-AUTH-007` |
| `STUDENT-PLAY-` | 학생 인증 | `STUDENT-PLAY-001` ~ `STUDENT-PLAY-008` |
| `LEARNING-` | 학습 세션 | `LEARNING-001` ~ `LEARNING-011` |
| `QUESTION-` | 문제 관리 | `QUESTION-001` ~ `QUESTION-004` |
| `CSV-` | CSV 파이프라인 | `CSV-001` ~ `CSV-013` |
| `RANKING-` | 랭킹 | `RANKING-001` ~ `RANKING-004` |
| `ANALYTICS-` | 통계 | `ANALYTICS-001` ~ `ANALYTICS-003` |
| `CLASS-` | 반 관리 | `CLASS-003` (cross-academy) |
| `TEACHER-` | 강사 관리 | `TEACHER-003` (cross-academy) |

---

## 3. 검증 체크리스트 (Backend Function 작성 시)

새 Backend Function을 작성하거나 수정할 때 다음 항목을 확인한다:

- [ ] `base44.auth.me()`로 사용자 인증 확인
- [ ] `resolveAcademy()` / `resolveHQ()` / `resolveStudentForLearning()`로 권한 검증
- [ ] 클라이언트가 전송한 `academy_id` / `student_id`를 신뢰하지 않음
- [ ] `asServiceRole` 사용 전 테넌시 컨텍스트 검증 완료
- [ ] 다른 학원 레코드 접근 시 `assertOwnAcademy()` 등으로 소유권 검증
- [ ] Entity 상태 확인 (ACTIVE/SUSPENDED 등)
- [ ] 에러 응답은 `fail(error_code, error_message)` 표준 형식 사용
- [ ] 프론트엔드에서 Entity 직접 조회 대신 본 함수를 호출하도록 유도