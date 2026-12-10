import { base44 } from '@/api/base44Client';

/**
 * Academy People 클라이언트 헬퍼.
 * 모든 academy_id 결정은 서버 함수에서 이루어지므로 여기서는 전달하지 않는다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

// Student
export const student_list = () => invoke('student_listMyAcademy', {});
export const student_create = (p) => invoke('student_create', p);
export const student_update = (p) => invoke('student_update', p);
export const student_changeStatus = (p) => invoke('student_changeStatus', p);
export const student_assignClass = (p) => invoke('student_assignClass', p);

// Student — 로그인 계정 연결 (academy_id, user_id는 서버에서 결정)
export const student_linkAccount = (p) => invoke('student_linkAccount', p);

// Student — CSV 대량등록 (roster 생성만, account linking 없음)
export const bulkImportStudents = (rows) => invoke('people_bulkImportStudents', { rows });

// Teacher
export const teacher_list = () => invoke('teacher_listMyAcademy', {});
export const teacher_create = (p) => invoke('teacher_create', p);
export const teacher_update = (p) => invoke('teacher_update', p);
export const teacher_changeStatus = (p) => invoke('teacher_changeStatus', p);

// Teacher — 로그인 계정 연결 (academy_id, user_id는 서버에서 결정)
export const teacher_linkAccount = (p) => invoke('teacher_linkAccount', p);

// Teacher — CSV 대량등록 (roster 생성만, account linking 없음)
export const bulkImportTeachers = (rows) => invoke('people_bulkImportTeachers', { rows });

// Class
export const class_list = () => invoke('class_listMyAcademy', {});
export const class_create = (p) => invoke('class_create', p);
export const class_update = (p) => invoke('class_update', p);
export const class_changeStatus = (p) => invoke('class_changeStatus', p);
export const class_assignTeacher = (p) => invoke('class_assignTeacher', p);