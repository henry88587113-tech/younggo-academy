/**
 * questionLevels.ts — 서버 함수용 코스(level_tag) 목록.
 *
 * 클라이언트 src/data/questionBank/levels.js 의 LEVEL_TAGS 와 반드시 같은 순서·값을 유지한다.
 * (서버 함수는 브라우저에서 그대로 실행되지만, 데이터 파일 전체를 끌어오지 않도록
 *  가벼운 이 모듈만 import 한다.)
 */
export const SCHOOL_LEVELS = ['초등', '중등', '고등', '수능'];
export const TEXTBOOK_LEVELS = ['초등 교재용', '수능시험 교재용'];
export const QUESTION_LEVELS = [...SCHOOL_LEVELS, ...TEXTBOOK_LEVELS];
