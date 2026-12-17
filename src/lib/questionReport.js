/**
 * questionReport.js — 🐛 1초 문항 신고 (게임 화면)
 *
 * 성헌님 확정(2026-12-17) 안전망 ③: 학생이 풀다가 이상한 문항을 보면 **버튼 한 번**으로
 * 그 문항의 번호·문제·보기·내가 고른 답·게임·레벨이 그대로 관제탑(bug_reports)으로 들어간다.
 *
 * · 서버·Firestore 규칙 변경 없음 — 이미 쓰고 있는 `bug_reports` 컬렉션에 필드를 더한다.
 * · 신고 내용은 '사람이 읽을 한 줄' + 구조화된 필드(문제 id·게임·보기 등)로 같이 남는다.
 * · 이 파일은 화면 없이 계산만 하고, 전송은 errorReporter.reportUserBug 가 한다(토큰·익명 세션 공용).
 */
import { reportUserBug } from './errorReporter.js';

/** 신고 이유 — 1초에 고를 수 있게 4개만 둔다(누르면 바로 전송) */
export const REPORT_REASONS = [
  { id: 'typo', emoji: '✏️', label: '오타가 있어요' },
  { id: 'answer', emoji: '🎯', label: '정답이 이상해요' },
  { id: 'choices', emoji: '🔢', label: '보기가 이상해요' },
  { id: 'broken', emoji: '🖼️', label: '문제가 안 보여요' },
  { id: 'other', emoji: '💬', label: '그 밖에' },
];

export function reasonLabel(id) {
  return (REPORT_REASONS.find((r) => r.id === id) || REPORT_REASONS[REPORT_REASONS.length - 1]).label;
}

/** 문항 → 신고 필드 (순수 함수 — qa-gate 가 이 함수로 모양을 검사한다) */
export function buildQuestionReport({ question, gameCode, gameName, level, academyCode, studentName, reason, memo, chosen }) {
  const q = question || {};
  const options = [q.option_1, q.option_2, q.option_3, q.option_4].filter(Boolean);
  const label = reasonLabel(reason);
  const lines = [
    `[문항 신고] ${label}`,
    memo ? `· ${String(memo).trim().slice(0, 300)}` : '',
    `· 문제: ${String(q.question_text || '').slice(0, 200)}`,
    options.length ? `· 보기: ${options.join(' / ').slice(0, 300)}` : '',
    q.answer ? `· 정답: ${String(q.answer).slice(0, 80)}` : '',
    chosen ? `· 내가 고른 답: ${String(chosen).slice(0, 80)}` : '',
    `· 게임: ${gameName || gameCode || ''} (${gameCode || ''})${level ? ` · ${level}` : ''}`,
  ].filter(Boolean);
  return {
    message: lines.join('\n').slice(0, 1000),
    detail: {
      kind: 'question_report',
      reason: reason || 'other',
      reason_label: label,
      question_id: q.id || '',
      game_code: gameCode || '',
      game_name: gameName || '',
      level: level || '',
      track: q.track || '',
      question_text: String(q.question_text || '').slice(0, 1000),
      options: options.join(' | ').slice(0, 1000),
      answer: String(q.answer || '').slice(0, 300),
      chosen: String(chosen || '').slice(0, 300),
      passage: String(q.extra_data?.passage || '').slice(0, 1500),
      academy_code: academyCode || '',
      student_name: studentName || '',
    },
  };
}

/** 실제 전송 — 실패해도 게임은 계속된다(조용히 false) */
export async function sendQuestionReport(args) {
  const { message, detail } = buildQuestionReport(args);
  const res = await reportUserBug({ site: 'playon', message, detail });
  return !!res?.ok;
}
