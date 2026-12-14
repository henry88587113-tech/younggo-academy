/**
 * levels.js — 플레이온 문제 은행의 레벨(코스) 정의.
 *
 * level_tag 하나로 18종 게임 문제를 구분한다.
 *  - 학교 레벨 : 초등 · 중등 · 고등 · 수능
 *  - 교재 코스 : 초등 교재용 · 수능시험 교재용
 *
 * level_tag 문자열은 Firestore Question.level_tag 값과 1:1로 같아야 하며,
 * 화면(학생·원장·본사·공개 홈페이지)은 모두 이 목록을 그대로 순회한다.
 */

export const SCHOOL_LEVEL_TAGS = ['초등', '중등', '고등', '수능'];
export const TEXTBOOK_TAGS = ['초등 교재용', '수능시험 교재용'];
export const LEVEL_TAGS = [...SCHOOL_LEVEL_TAGS, ...TEXTBOOK_TAGS];

export const LEVEL_META = {
  초등: {
    label: '초등',
    short: '초등',
    group: 'level',
    desc: '파닉스 · 기초 단어 · 짧은 문장',
    color: 'emerald',
  },
  중등: {
    label: '중등',
    short: '중등',
    group: 'level',
    desc: '내신 필수 어휘 · 시제·수동태',
    color: 'sky',
  },
  고등: {
    label: '고등',
    short: '고등',
    group: 'level',
    desc: '동의어/반의어 · 어법 오류',
    color: 'violet',
  },
  수능: {
    label: '수능',
    short: '수능',
    group: 'level',
    desc: '빈칸추론 · 문맥독해',
    color: 'rose',
  },
  '초등 교재용': {
    label: '초등 교재용',
    short: '초등 교재',
    group: 'textbook',
    desc: '3~6학년 교과 단원 · 생활영어',
    color: 'teal',
  },
  '수능시험 교재용': {
    label: '수능시험 교재용',
    short: '수능 교재',
    group: 'textbook',
    desc: '수능·모의고사 유형 · 고난도 어휘',
    color: 'amber',
  },
};

/** 화면에서 두 묶음으로 보여 줄 때 사용 */
export const LEVEL_GROUPS = [
  { key: 'level', title: '학교 레벨', tags: SCHOOL_LEVEL_TAGS },
  { key: 'textbook', title: '교재 코스', tags: TEXTBOOK_TAGS },
];

/** 기존 Question.level (초급/중급/고급) 호환 값 */
export const LEGACY_LEVEL = {
  초등: '초급',
  중등: '중급',
  고등: '고급',
  수능: '고급',
  '초등 교재용': '초급',
  '수능시험 교재용': '고급',
};

export function levelLabel(tag) {
  return LEVEL_META[tag]?.label || tag;
}
