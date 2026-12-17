/**
 * koreanRanking.js — 학원 랭킹 (웹진 이해 확인 + 게임 최고점)
 *
 * 두 곳을 합친다.
 *  · 이 브라우저 기록 — 로그인 없이 배우는 학습자도 내 점수를 바로 본다.
 *  · 학원(서버) `korean_ranking` — 다른 학생 점수. 없으면 내 점수만 보여 준다.
 *
 * 서버가 없거나 실패해도 화면은 그대로 동작한다(오류를 띄우지 않고 내 기록만).
 */
import { loadKoreanProfile } from './koreanStudy.js';

function normalizeName(value) {
  return String(value || '').trim().toLowerCase();
}

export async function loadRanking(academyCode = 'koreanclick') {
  const profile = loadKoreanProfile(academyCode);
  const myName = profile?.enrollment?.name || '';
  const rows = [];

  if (myName) {
    rows.push({ name: myName, points: profile.score || 0, level: profile.level, me: true });
  }

  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_ranking', { academy_code: academyCode });
    const data = res?.data ?? res;
    const remote = data?.success ? (data.data?.rows || []) : [];
    for (const row of remote) {
      const name = String(row.name || '').trim();
      if (!name) continue;
      if (myName && normalizeName(name) === normalizeName(myName)) {
        // 같은 이름이면 서버 점수와 내 점수 중 높은 쪽을 쓴다
        const mine = rows.find((r) => r.me);
        if (mine) mine.points = Math.max(mine.points, Number(row.points) || 0);
        continue;
      }
      rows.push({ name, points: Number(row.points) || 0, level: row.level || '', me: false });
    }
  } catch {
    /* 서버가 없으면 내 기록만 */
  }

  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return { rows };
}
