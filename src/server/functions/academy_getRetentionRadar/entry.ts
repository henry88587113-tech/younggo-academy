import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody } from '../../shared/academyPeople.ts';

/**
 * academy_getRetentionRadar (Academy Owner/Admin — READ ONLY)
 *
 * 원장 Dashboard "이탈 위험 경보" + AI 비서 + 학부모 안심 리포트가 함께 쓰는
 * 학생별 위험 신호 집계.
 *
 * 신호:
 *   1. 연속 결석 (최근 7일 AttendanceRecord 기준)
 *   2. 오늘 숙제 미완료 (오늘 게시된 반 숙제의 필수 항목 대비 완료 수)
 *   3. 정답률 하락 (최근 3회 평균 vs 그 이전 3회 평균)
 *   4. 장기 미접속 (마지막 학습일 5일 이상 경과)
 *
 * 원칙:
 *   - resolveAcademy() 로 OWNER/ADMIN 권한 + academy_id 서버 결정.
 *   - READ ONLY: Entity.create/update/delete 호출 없음.
 *   - raw entity 반환 금지 — 학생별 안전 DTO 만 반환.
 *   - limit 도달 시 partial flag 로 잘림 가능성 명시.
 */

const TIMEZONE = 'Asia/Seoul';
const STUDENT_LIMIT = 500;
const ATTENDANCE_LIMIT = 2000;
const ASSIGNMENT_LIMIT = 500;
const ITEM_LIMIT = 2000;
const RESULT_LIMIT = 3000;
const MAX_ROWS = 20;

function todayInTimezone() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = f.formatToParts(new Date());
    let y = '';
    let m = '';
    let d = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') d = p.value;
    }
    return `${y}-${m}-${d}`;
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

function dateOnly(value) {
  if (!value) return '';
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function shiftDate(dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error.error_code, message: ctx.error.error_message } },
        { status: 403 }
      );
    }
    const { academy_id, svc } = ctx;
    await getJsonBody(req);

    const today = todayInTimezone();
    const windowStart = shiftDate(today, -6);

    const [studentsRaw, classesRaw, attendanceRaw, assignmentsRaw, itemsRaw, resultsRaw] =
      await Promise.all([
        svc.entities.StudentProfile.filter({ academy_id, status: 'ACTIVE' }, 'student_name', STUDENT_LIMIT),
        svc.entities.AcademyClass.filter({ academy_id }, 'class_name', 200),
        svc.entities.AttendanceRecord.filter({ academy_id }, '-attendance_date', ATTENDANCE_LIMIT),
        svc.entities.LearningAssignment.filter({ academy_id }, '-assignment_date', ASSIGNMENT_LIMIT),
        svc.entities.LearningAssignmentItem.filter({ academy_id }, 'sequence_no', ITEM_LIMIT),
        svc.entities.GameResult.filter({ academy_id }, '-completed_at', RESULT_LIMIT),
      ]);

    const students = studentsRaw || [];
    const classes = classesRaw || [];
    const attendance = attendanceRaw || [];
    const assignments = assignmentsRaw || [];
    const items = itemsRaw || [];
    const results = resultsRaw || [];

    const classById = {};
    for (const c of classes) classById[c.id] = c;

    /* ---- 오늘 반별 숙제 필수 항목 수 ---- */
    const itemsByAssignment = {};
    for (const it of items) {
      if (!itemsByAssignment[it.assignment_id]) itemsByAssignment[it.assignment_id] = [];
      itemsByAssignment[it.assignment_id].push(it);
    }

    const requiredByClassToday = {};
    const classHasHomeworkToday = {};
    for (const a of assignments) {
      if (a.status !== 'PUBLISHED') continue;
      if (dateOnly(a.assignment_date) !== today) continue;
      if (!a.class_id) continue;
      classHasHomeworkToday[a.class_id] = true;
      const list = itemsByAssignment[a.id] || [];
      let req = 0;
      for (const it of list) {
        if (it.is_required === false) continue;
        req += Math.max(1, Number(it.required_count) || 1);
      }
      requiredByClassToday[a.class_id] = (requiredByClassToday[a.class_id] || 0) + req;
    }

    /* ---- 학생별 오늘 출석 (MANUAL 우선, 그다음 최신) ---- */
    const recordByStudentDate = {};
    for (const r of attendance) {
      const date = dateOnly(r.attendance_date);
      if (!date) continue;
      const key = `${r.student_id}|${date}`;
      const prev = recordByStudentDate[key];
      if (!prev) {
        recordByStudentDate[key] = r;
        continue;
      }
      const prevManual = prev.decision_source === 'MANUAL';
      const nextManual = r.decision_source === 'MANUAL';
      if (nextManual && !prevManual) {
        recordByStudentDate[key] = r;
      } else if (nextManual === prevManual) {
        const prevStamp = prev.updated_date || prev.created_date || '';
        const nextStamp = r.updated_date || r.created_date || '';
        if (nextStamp > prevStamp) recordByStudentDate[key] = r;
      }
    }

    /* ---- 학생별 학습 결과 (최신순) ---- */
    const resultsByStudent = {};
    for (const gr of results) {
      if (!gr.student_id) continue;
      if (!resultsByStudent[gr.student_id]) resultsByStudent[gr.student_id] = [];
      resultsByStudent[gr.student_id].push(gr);
    }
    for (const sid of Object.keys(resultsByStudent)) {
      resultsByStudent[sid].sort((a, b) => String(b.completed_at).localeCompare(String(a.completed_at)));
    }

    const rows = [];
    const homeworkIncomplete = [];
    const absentToday = [];

    for (const s of students) {
      const className = classById[s.class_id] ? classById[s.class_id].class_name : '반 미배정';

      /* 최근 7일 상태 */
      const statusByDate = {};
      let absentDays = 0;
      for (let i = 0; i < 7; i += 1) {
        const date = shiftDate(today, -i);
        const rec = recordByStudentDate[`${s.id}|${date}`];
        const status = rec ? rec.status : '';
        statusByDate[date] = status;
        if (status === 'ABSENT') absentDays += 1;
      }

      /* 연속 결석: 오늘이 결석이면 오늘부터, 아니면 어제부터 역산 */
      let consecutiveAbsent = 0;
      let cursor = statusByDate[today] === 'ABSENT' ? 0 : 1;
      for (; cursor < 7; cursor += 1) {
        const date = shiftDate(today, -cursor);
        if (statusByDate[date] === 'ABSENT') consecutiveAbsent += 1;
        else break;
      }

      /* 오늘 숙제 진행 */
      const todayRecord = recordByStudentDate[`${s.id}|${today}`] || null;
      const required = Number(todayRecord?.required_item_count) || requiredByClassToday[s.class_id] || 0;
      const completed = Number(todayRecord?.completed_item_count) || 0;
      const hasHomework = !!classHasHomeworkToday[s.class_id];
      const status = todayRecord ? todayRecord.status : '';
      const present = status === 'PRESENT_AUTO' || status === 'PRESENT_MANUAL' || status === 'EXCUSED';
      const homeworkMissing = hasHomework && !present && completed < required;

      if (homeworkMissing) {
        homeworkIncomplete.push({
          student_id: s.id,
          student_name: s.student_name,
          class_name: className,
          completed,
          required,
        });
      }
      if (status === 'ABSENT') {
        absentToday.push({
          student_id: s.id,
          student_name: s.student_name,
          class_name: className,
        });
      }

      /* 정답률 추이 / 최근 7일 요약 */
      const list = resultsByStudent[s.id] || [];
      const accs = [];
      let weekSessions = 0;
      let weekAccSum = 0;
      let weekAccCount = 0;
      let lastActive = '';
      for (const gr of list) {
        if (typeof gr.accuracy_percent === 'number' && !isNaN(gr.accuracy_percent)) {
          accs.push(gr.accuracy_percent);
        }
        const cDate = dateOnly(gr.completed_at);
        if (cDate && cDate >= windowStart && cDate <= today) {
          weekSessions += 1;
          if (typeof gr.accuracy_percent === 'number' && !isNaN(gr.accuracy_percent)) {
            weekAccSum += gr.accuracy_percent;
            weekAccCount += 1;
          }
        }
        if (!lastActive && gr.completed_at) lastActive = gr.completed_at;
      }
      const weekAccuracy = weekAccCount > 0 ? round1(weekAccSum / weekAccCount) : null;

      let recentAcc = null;
      let priorAcc = null;
      let accuracyDrop = 0;
      if (accs.length >= 6) {
        const recent = accs.slice(0, 3);
        const prior = accs.slice(3, 6);
        recentAcc = round1(recent.reduce((a, b) => a + b, 0) / recent.length);
        priorAcc = round1(prior.reduce((a, b) => a + b, 0) / prior.length);
        accuracyDrop = round1(priorAcc - recentAcc);
      }

      let silentDays = null;
      if (lastActive) {
        const lastDate = dateOnly(lastActive);
        if (lastDate) {
          const diff = Math.floor(
            (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${lastDate}T00:00:00Z`).getTime()) /
              (24 * 60 * 60 * 1000)
          );
          if (diff >= 0) silentDays = diff;
        }
      }

      /* 위험 점수 */
      const signals = [];
      let score = 0;
      if (consecutiveAbsent >= 3) {
        score += 45;
        signals.push(`${consecutiveAbsent}일 연속 결석`);
      } else if (consecutiveAbsent === 2) {
        score += 30;
        signals.push('2일 연속 결석');
      } else if (consecutiveAbsent === 1) {
        score += 18;
        signals.push('어제 결석');
      }
      if (absentDays >= 2) {
        score += Math.min(24, absentDays * 8);
        if (consecutiveAbsent < 2) signals.push(`최근 7일 결석 ${absentDays}회`);
      }
      if (homeworkMissing) {
        score += 25;
        signals.push(`오늘 숙제 미완료 (${completed}/${required})`);
      }
      if (accuracyDrop >= 15) {
        score += 22;
        signals.push(`정답률 ${Math.round(accuracyDrop)}%p 하락 (${Math.round(priorAcc)}% → ${Math.round(recentAcc)}%)`);
      } else if (weekAccuracy !== null && weekAccuracy < 60 && weekSessions >= 2) {
        score += 12;
        signals.push(`최근 정답률 ${Math.round(weekAccuracy)}%`);
      }
      if (silentDays !== null && silentDays >= 5) {
        score += 15;
        signals.push(`${silentDays}일째 학습 기록 없음`);
      }

      if (score <= 0) continue;

      const riskLevel = score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
      rows.push({
        student_id: s.id,
        student_name: s.student_name,
        student_number: s.student_number,
        class_name: className,
        level: s.level || '',
        risk_score: Math.min(100, score),
        risk_level: riskLevel,
        consecutive_absent: consecutiveAbsent,
        absent_days_7: absentDays,
        homework_missing: homeworkMissing,
        completed,
        required,
        week_sessions: weekSessions,
        week_accuracy: weekAccuracy,
        recent_accuracy: recentAcc,
        prior_accuracy: priorAcc,
        silent_days: silentDays,
        last_active_at: lastActive || null,
        signals,
      });
    }

    rows.sort((a, b) => b.risk_score - a.risk_score);

    const summary = {
      high: rows.filter((r) => r.risk_level === 'HIGH').length,
      medium: rows.filter((r) => r.risk_level === 'MEDIUM').length,
      low: rows.filter((r) => r.risk_level === 'LOW').length,
      total_risk: rows.length,
      homework_incomplete: homeworkIncomplete.length,
      absent_today: absentToday.length,
      student_total: students.length,
      partial:
        students.length === STUDENT_LIMIT ||
        attendance.length === ATTENDANCE_LIMIT ||
        results.length === RESULT_LIMIT,
    };

    return jsonResponse({
      ok: true,
      date: today,
      generated_at: new Date().toISOString(),
      summary,
      students: rows.slice(0, MAX_ROWS),
      homework_incomplete: homeworkIncomplete.slice(0, 30),
      absent_today: absentToday.slice(0, 30),
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'ACADEMY-RETENTION-500',
          message: error?.message || '이탈 위험 분석에 실패했습니다.',
        },
      },
      { status: 500 }
    );
  }
}
