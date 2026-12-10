import { base44 } from '@/api/base44Client';
import { listFranchiseInquiries, listDomainRequests } from '@/lib/franchise';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';
import { GAME_META } from '@/lib/gameMeta';

/**
 * hqAiAssistant.js — 본사(HQ) AI 비서의 데이터 로더 + 응답 생성기.
 *
 * 원장님 AI 비서(AcademyAiAssistant)와 같은 방식:
 *   - 외부 LLM 호출 없음 → 과금 0원
 *   - 이미 본사 화면이 쓰는 조회(엔티티 + HQ 권한 함수)만 재사용
 *   - 추천 질의 5개는 항상 칩으로 노출하고, 답변마다 바로가기 링크를 붙인다
 */

export const HQ_QUICK_COMMANDS = [
  '승인 대기 가맹점',
  '개인 도메인 요청',
  '전체 학원·학생 요약',
  '초중고·수능 문항 현황',
  '최근 7일 미접속·비공개 학원',
];

const DAY = 86400000;

function seoulDateKey(value) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = f.formatToParts(d);
    let y = '';
    let m = '';
    let dd = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') dd = p.value;
    }
    return `${y}-${m}-${dd}`;
  } catch (e) {
    return d.toISOString().slice(0, 10);
  }
}

export function todaySeoul() {
  return seoulDateKey(new Date().toISOString());
}

function daysAgoLabel(value) {
  if (!value) return '';
  const t = new Date(value).getTime();
  if (isNaN(t)) return '';
  const days = Math.floor((Date.now() - t) / DAY);
  if (days <= 0) return '오늘';
  if (days === 1) return '어제';
  if (days < 30) return `${days}일 전`;
  return `${Math.floor(days / 30)}개월 전`;
}

const safe = (promise, fallback) => promise.catch(() => fallback);

export async function loadHqAssistantData() {
  const [academies, students, results, configs, questions, franchise, domains] = await Promise.all([
    safe(base44.entities.Academy.list('-created_date', 500), []),
    safe(base44.entities.StudentProfile.list('-created_date', 5000), []),
    safe(base44.entities.GameResult.list('-created_date', 5000), []),
    safe(base44.entities.AcademySiteConfig.list('-created_date', 1000), []),
    safe(base44.entities.Question.list('-created_date', 5000), []),
    safe(listFranchiseInquiries({ status: 'NEW' }), null),
    safe(listDomainRequests(), null),
  ]);

  return {
    academies: academies || [],
    students: students || [],
    results: results || [],
    configs: configs || [],
    questions: questions || [],
    franchise,
    domains,
    loaded_at: new Date().toISOString(),
  };
}

/* ---------------------------------------------------------------- */
/* 응답 생성                                                          */
/* ---------------------------------------------------------------- */

function pendingFranchise(data) {
  const inquiries = data.franchise?.data?.inquiries || [];
  const link = { label: '가맹신청 관리 열기', to: '/hq/franchise-inquiries' };
  if (inquiries.length === 0) {
    return {
      text: '지금은 승인을 기다리는 가맹점 신청이 없습니다.\n새 신청이 들어오면 이 자리에서 바로 알려드릴게요.',
      links: [link],
    };
  }
  const lines = inquiries
    .slice(0, 8)
    .map((r, i) => {
      const contact = [r.owner_name, r.phone].filter(Boolean).join(' · ');
      return `${i + 1}. ${r.academy_name || '이름 없음'}${contact ? ` — ${contact}` : ''}${
        r.created_date ? ` (${daysAgoLabel(r.created_date)} 신청)` : ''
      }`;
    })
    .join('\n');
  return {
    text: `승인 대기 가맹점 ${inquiries.length}건입니다.\n\n${lines}\n\n승인 버튼 한 번이면 학원 사이트·임시 주소·원장님 계정이 자동으로 만들어집니다.`,
    copyText: `[PLAYON HQ] 승인 대기 가맹점 ${inquiries.length}건\n${lines}`,
    links: [link],
  };
}

function domainRequests(data) {
  const requests = data.domains?.data?.requests || [];
  const requested = requests.filter((r) => r.status === 'REQUESTED');
  const connected = requests.filter((r) => r.status === 'CONNECTED');
  const link = { label: '학원관리에서 도메인 확인', to: '/hq/academies' };
  if (requests.length === 0) {
    return {
      text: '지금은 개인 도메인 연결 요청이 없습니다.\n원장님이 [홈페이지 > 주소 설정]에서 개인 도메인을 접수하면 여기에서 모아 볼 수 있어요.',
      links: [link],
    };
  }
  const lines = requested
    .slice(0, 8)
    .map(
      (r, i) =>
        `${i + 1}. ${r.academy_name} — ${r.domain}${r.requested_at ? ` (${daysAgoLabel(r.requested_at)} 접수)` : ''}`
    )
    .join('\n');
  const head = requested.length
    ? `개인 도메인 요청 ${requested.length}건이 본사 확인을 기다리고 있습니다. (연결 완료 ${connected.length}건)\n\n${lines}`
    : `확인 대기 중인 개인 도메인 요청은 없습니다. (연결 완료 ${connected.length}건)`;
  return {
    text: `${head}\n\nDNS CNAME 을 본사 주소로 연결한 뒤 [연결 완료]로 바꿔 주세요.`,
    copyText: lines,
    links: [link],
  };
}

function academyStudentOverview(data) {
  const academies = data.academies || [];
  const activeAcademies = academies.filter((a) => a.status === 'ACTIVE');
  const trial = academies.filter((a) => a.contract_status === 'TRIAL').length;
  const suspended = academies.filter((a) => a.status === 'SUSPENDED').length;
  const students = (data.students || []).filter((s) => s.status === 'ACTIVE');
  const today = todaySeoul();

  const studentsByAcademy = {};
  students.forEach((s) => {
    if (!studentsByAcademy[s.academy_id]) studentsByAcademy[s.academy_id] = [];
    studentsByAcademy[s.academy_id].push(s);
  });

  const todayResults = (data.results || []).filter(
    (r) => seoulDateKey(r.completed_at || r.created_date) === today
  );
  const playersByAcademy = {};
  const playsByAcademy = {};
  todayResults.forEach((r) => {
    if (!r.academy_id || !r.student_id) return;
    if (!playersByAcademy[r.academy_id]) playersByAcademy[r.academy_id] = new Set();
    playersByAcademy[r.academy_id].add(r.student_id);
    playsByAcademy[r.academy_id] = (playsByAcademy[r.academy_id] || 0) + 1;
  });

  const ranking = academies
    .map((a) => {
      const total = (studentsByAcademy[a.id] || []).length;
      const played = playersByAcademy[a.id] ? playersByAcademy[a.id].size : 0;
      const rate = total > 0 ? Math.round((played / total) * 100) : 0;
      return {
        id: a.id,
        name: a.academy_name,
        code: a.academy_code,
        total,
        played,
        rate,
        plays: playsByAcademy[a.id] || 0,
      };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => (b.rate - a.rate) || (b.played - a.played) || (b.plays - a.plays));

  const topLines = ranking
    .slice(0, 3)
    .map((r, i) => `${i + 1}. ${r.name} — ${r.played}/${r.total}명 · ${r.rate}% · 오늘 ${r.plays}회 플레이`)
    .join('\n');

  const totalTodayPlayers = Object.keys(playersByAcademy).reduce(
    (sum, id) => sum + playersByAcademy[id].size,
    0
  );

  return {
    text: `전체 학원 ${academies.length}곳 (ACTIVE ${activeAcademies.length} · TRIAL ${trial} · 정지 ${suspended})
재원 학생 ${students.length}명 · 오늘 학습 참여 ${totalTodayPlayers}명 (${todayResults.length}회 플레이)

오늘 학습률 TOP 학원
${todayResults.length === 0 ? '오늘은 아직 학습 기록이 없습니다.' : topLines || '학습 기록이 있는 학원이 없습니다.'}

학습률 = 오늘 한 번이라도 게임을 완료한 재원 학생 / 재원 학생 수`,
    copyText: `[PLAYON HQ] 학원 ${academies.length}곳 · 학생 ${students.length}명\n오늘 학습률 TOP\n${topLines}`,
    links: [
      { label: '통계 보기', to: '/hq/analytics' },
      { label: '학생관리', to: '/hq/students' },
    ],
  };
}

function questionStatus(data) {
  const questions = (data.questions || []).filter((q) => !q.status || q.status === 'ACTIVE');
  const byLevel = {};
  for (const tag of LEVEL_TAGS) byLevel[tag] = 0;
  const unclassified = [];
  questions.forEach((q) => {
    const tag = q.level_tag || '';
    if (byLevel[tag] !== undefined) byLevel[tag] += 1;
    else unclassified.push(q);
  });

  const byGame = {};
  questions.forEach((q) => {
    if (!q.game_code) return;
    byGame[q.game_code] = (byGame[q.game_code] || 0) + 1;
  });
  const gameLines = Object.entries(byGame)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([code, count]) => `· ${GAME_META[code]?.game_name || code} (${code}) — ${count}문항`)
    .join('\n');

  const levelLine = LEVEL_TAGS.map(
    (tag) => `${tag} ${byLevel[tag]}문항 (${LEVEL_META[tag].desc})`
  ).join('\n');

  return {
    text: `전체 문항 ${questions.length}개 (활성 기준)

레벨별
${levelLine}${unclassified.length ? `\n미분류 ${unclassified.length}문항` : ''}

게임별 상위
${gameLines || '게임별 문항이 없습니다.'}`,
    copyText: `[PLAYON HQ] 전체 문항 ${questions.length}개\n${LEVEL_TAGS.map((t) => `${t} ${byLevel[t]}`).join(' · ')}`,
    links: [{ label: '문제관리 열기', to: '/hq/questions' }],
  };
}

function inactiveAndPrivateAcademies(data) {
  const academies = data.academies || [];
  const configByAcademy = {};
  for (const c of data.configs || []) {
    if (c.academy_id) configByAcademy[c.academy_id] = c;
  }
  const lastByAcademy = {};
  for (const r of data.results || []) {
    const t = new Date(r.completed_at || r.created_date).getTime();
    if (isNaN(t)) continue;
    if (!lastByAcademy[r.academy_id] || t > lastByAcademy[r.academy_id]) lastByAcademy[r.academy_id] = t;
  }
  const cutoff = Date.now() - 7 * DAY;

  const rows = [];
  for (const a of academies) {
    const reasons = [];
    const last = lastByAcademy[a.id];
    if (!last) reasons.push('7일간 학습 기록 없음');
    else if (last < cutoff) reasons.push(`최근 학습 ${daysAgoLabel(new Date(last).toISOString())}`);
    const config = configByAcademy[a.id];
    if (!config) reasons.push('홈페이지 미설정');
    else if (!config.published) reasons.push('홈페이지 비공개');
    if (reasons.length > 0) {
      rows.push({ name: a.academy_name, code: a.academy_code, reasons });
    }
  }

  const inactiveCount = rows.filter((r) => r.reasons.some((x) => x.includes('학습'))).length;
  const privateCount = rows.filter((r) => r.reasons.some((x) => x.includes('홈페이지'))).length;

  if (rows.length === 0) {
    return {
      text: '최근 7일 동안 모든 학원에 학습 기록이 있고, 홈페이지도 모두 공개 상태입니다.',
      links: [{ label: '학원관리 열기', to: '/hq/academies' }],
    };
  }

  const lines = rows
    .map((r, i) => `${i + 1}. ${r.name} (${r.code}) — ${r.reasons.join(' · ')}`)
    .join('\n');

  return {
    text: `주의가 필요한 학원 ${rows.length}곳입니다.
· 7일간 학습 기록 없음 ${inactiveCount}곳
· 홈페이지 비공개·미설정 ${privateCount}곳

${lines}

학습이 끊긴 학원에는 원장님 AI 비서의 [이탈 위험 학생]을 안내해 주세요.`,
    copyText: `[PLAYON HQ] 주의 학원 ${rows.length}곳\n${lines}`,
    links: [
      { label: '학원관리 열기', to: '/hq/academies' },
      { label: '통계 보기', to: '/hq/analytics' },
    ],
  };
}

const FALLBACK_TEXT = `이렇게 물어보실 수 있어요.
· "승인 대기 가맹점" — 가맹신청 승인 대기 목록
· "개인 도메인 요청" — 본사 확인이 필요한 도메인
· "전체 학원·학생 요약" — 활성 학원·학생 수, 오늘 학습률 TOP
· "초중고·수능 문항 현황" — 레벨별 문항 수
· "최근 7일 미접속·비공개 학원" — 챙겨야 할 학원`;

export function buildHqAnswer(question, data) {
  const q = String(question || '').replace(/\s+/g, ' ').trim();
  if (!q) return { text: FALLBACK_TEXT, chips: HQ_QUICK_COMMANDS };
  if (!data) {
    return { text: '본사 자료를 불러오지 못했습니다. 잠시 후 다시 물어봐 주세요.', chips: HQ_QUICK_COMMANDS };
  }

  if (/가맹|승인|신청/.test(q)) return pendingFranchise(data);
  if (/도메인|주소/.test(q)) return domainRequests(data);
  if (/문항|문제|레벨|초등|중등|고등|수능|커리큘럼/.test(q)) return questionStatus(data);
  if (/미접속|비공개|주의|관리 필요|위험|끊긴/.test(q)) return inactiveAndPrivateAcademies(data);
  if (/요약|학생|학원|학습률|현황|통계/.test(q)) return academyStudentOverview(data);

  return { text: FALLBACK_TEXT, chips: HQ_QUICK_COMMANDS };
}
