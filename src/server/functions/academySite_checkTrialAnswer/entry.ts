import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { isAnswerAccepted } from '../../shared/learningHistory.ts';

/**
 * academySite_checkTrialAnswer
 * 학원 공개 홈페이지 체험 문제 채점 (인증 불필요).
 * 서버에서 GLOBAL 문제만 채점하고 정답/해설을 돌려준다. (DB WRITE 없음)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const { question_id, submitted_answer } = body;
    if (!question_id || submitted_answer === undefined || submitted_answer === null) {
      return jsonResponse({ success: false, error_code: 'TRIAL-011', error_message: '문제와 답이 필요합니다.' });
    }

    let question;
    try {
      question = await svc.entities.Question.get(question_id);
    } catch (e) {
      return jsonResponse({ success: false, error_code: 'TRIAL-012', error_message: '문제를 찾을 수 없습니다.' });
    }
    if (!question || question.owner_type !== 'GLOBAL' || question.status !== 'ACTIVE' || !question.level_tag) {
      return jsonResponse({ success: false, error_code: 'TRIAL-013', error_message: '채점할 수 없는 문제입니다.' });
    }

    const isCorrect = isAnswerAccepted(submitted_answer, {
      answer: question.answer,
      acceptedAnswers: Array.isArray(question.extra_data?.accepted_answers) ? question.extra_data.accepted_answers : [],
      questionType: question.question_type,
    });

    return jsonResponse({
      success: true,
      data: {
        is_correct: isCorrect,
        correct_answer: question.answer,
        explanation: question.explanation || '',
        level_tag: question.level_tag,
        question_type: question.question_type,
      },
    });
  } catch (error) {
    return jsonResponse({ success: false, error_code: 'TRIAL-019', error_message: error.message }, { status: 500 });
  }
}
