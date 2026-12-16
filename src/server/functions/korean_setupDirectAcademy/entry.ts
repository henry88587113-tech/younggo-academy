import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { KOREAN_ACADEMY_CODE, KOREAN_ACADEMY_NAME } from '../../../data/koreanCourse.js';

/**
 * korean_setupDirectAcademy — '코리언클릭 국제교육원' 직영 가맹점 세팅 (본사 전용)
 *
 * 본사 화면(#/hq/korean)의 [직영 가맹점 세팅] 버튼이 부른다. 여러 번 눌러도 안전하다(같은 값으로 갱신).
 *
 * 만드는 것
 *   Academy            academy_code = koreanclick, track = KOREAN
 *   AcademySiteConfig  공개 홈페이지 (korean_course: true → 홈페이지에 '왕초보 한국어 6단계' 섹션)
 *   AcademyClass       왕초보 A반
 *   StudentProfile     데모 학생 3명 (이름은 실제 수업에서 바꿔 쓰면 된다)
 *
 * 하지 않는 것
 *   · 기존 영어 학원(에이스·영고 테스트) 문서는 읽지도 쓰지도 않는다.
 *   · 로그인 계정(Firebase Auth)은 만들지 않는다 — 원장·학생 계정은 각자 가입 후
 *     본사 [학원 온보딩]의 관리자 연결 / 학생 계정 연결로 붙인다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    const code = String(body?.academy_code || KOREAN_ACADEMY_CODE).trim() || KOREAN_ACADEMY_CODE;
    const now = new Date().toISOString();
    const steps = [];

    // 1) 학원
    const existing = await svc.entities.Academy.filter({ academy_code: code });
    const academyValues = {
      academy_code: code,
      academy_name: KOREAN_ACADEMY_NAME,
      track: 'KOREAN',
      primary_color: '#B4232A',
      secondary_color: '#FFF5F2',
      status: 'ACTIVE',
      contract_status: 'ACTIVE',
      is_published: true,
      updated_date: now,
    };
    let academy;
    if (existing && existing.length) {
      academy = await svc.entities.Academy.update(existing[0].id, academyValues);
      steps.push('학원 정보 갱신');
    } else {
      academy = await svc.entities.Academy.create({ ...academyValues, created_date: now, created_by: 'system@playon.local' });
      steps.push('학원 생성');
    }

    // 2) 공개 홈페이지 설정
    const configs = await svc.entities.AcademySiteConfig.filter({ academy_id: academy.id });
    const programs = [
      { badge: 'STEP 1', title: '한글 알파벳', description: '자음·모음 소리와 가나다 조합 — 글자를 읽을 수 있게 됩니다. (카드 20장)' },
      { badge: 'STEP 2', title: '숫자', description: '고유어 하나·둘·셋 과 한자어 일·이·삼 — 물건 세기와 돈·날짜. (카드 20장)' },
      { badge: 'STEP 3', title: '요일 · 시간', description: '월요일부터 일요일, 오늘·내일, 몇 시예요? 까지. (카드 16장)' },
      { badge: 'STEP 4', title: '색상', description: '빨간색·파란색부터 무지개까지 — 첫 문장을 만드는 가장 빠른 길. (카드 15장)' },
      { badge: 'STEP 5', title: '기초 단어', description: '물·밥·집·친구·안녕하세요 — 첫 대화에 바로 쓰는 17마디. (카드 17장)' },
      { badge: 'STEP 6', title: '동사 (현재·과거·미래)', description: '가다·먹다·하다·보다·자다 를 세 시제로 — 단어에서 문장으로. (카드 15장)' },
    ];
    const siteValues = {
      academy_id: academy.id,
      site_title: KOREAN_ACADEMY_NAME,
      site_subtitle: '전 세계 누구나 무료로 배우는 한국어 — 카드로 외우고 게임으로 확인합니다',
      intro_title: '한글 첫 글자부터, 카훗처럼 전자동 한국어 수업',
      intro_text:
        '코리언클릭 국제교육원은 매년 전 세계 외국인에게 무료로 한국어를 가르쳐 왔습니다. '
        + '이제는 왕초보 6단계 교재 카드로 먼저 외우고(아는 카드는 알아요로 통과), 외운 단원은 바로 게임으로 확인합니다. '
        + '통과한 카드·게임 점수·학습 시각이 학생 이력에 자동으로 남아, 선생님은 많이 막힌 단계만 짚어 주면 됩니다.',
      korean_course: true,
      programs,
      template_id: 'TEMPLATE-05',
      primary_color: '#B4232A',
      secondary_color: '#FFF5F2',
      show_games: false,
      show_ranking: false,
      show_contact: true,
      show_student_login: true,
      business_info_visible: false,
      consultation_text: '수업·가맹 문의를 남겨 주시면 안내드립니다.',
      business_hours_text: '온라인 수업 · 전 세계 시간대별 진행',
      published: true,
      updated_date: now,
    };
    if (configs && configs.length) {
      await svc.entities.AcademySiteConfig.update(configs[0].id, siteValues);
      steps.push('홈페이지 설정 갱신');
    } else {
      await svc.entities.AcademySiteConfig.create({ ...siteValues, created_date: now, created_by: 'system@playon.local' });
      steps.push('홈페이지 설정 생성');
    }

    // 3) 반
    const classes = await svc.entities.AcademyClass.filter({ academy_id: academy.id });
    if (!classes || classes.length === 0) {
      await svc.entities.AcademyClass.create({
        academy_id: academy.id,
        class_name: '왕초보 A반 (Hangul Starter)',
        class_code: 'KC-A1',
        teacher_id: null,
        status: 'ACTIVE',
        created_date: now,
        updated_date: now,
        created_by: 'system@playon.local',
      });
      steps.push('반 생성');
    }

    // 4) 데모 학생 3명 (이미 있으면 건너뛴다)
    const students = await svc.entities.StudentProfile.filter({ academy_id: academy.id });
    const wanted = [
      { student_number: 'KC-001', student_name: 'Ana Souza' },
      { student_number: 'KC-002', student_name: 'Nguyen Van An' },
      { student_number: 'KC-003', student_name: 'Yuki Tanaka' },
    ];
    let added = 0;
    for (const s of wanted) {
      const exists = (students || []).some((row) => row.student_number === s.student_number);
      if (exists) continue;
      await svc.entities.StudentProfile.create({
        academy_id: academy.id,
        student_number: s.student_number,
        student_name: s.student_name,
        nickname: s.student_name.split(' ')[0],
        level: '왕초보',
        status: 'ACTIVE',
        joined_at: now,
        created_date: now,
        updated_date: now,
        created_by: 'system@playon.local',
      });
      added += 1;
    }
    if (added) steps.push(`데모 학생 ${added}명 추가`);

    return jsonResponse({
      success: true,
      data: {
        academy: { id: academy.id, academy_code: academy.academy_code, academy_name: academy.academy_name },
        steps,
        site_url: `#/a/${academy.academy_code}`,
        course_url: `#/a/${academy.academy_code}/korean`,
      },
    });
  } catch (error) {
    return jsonResponse(fail('KOREAN-005', error.message), { status: 500 });
  }
}
