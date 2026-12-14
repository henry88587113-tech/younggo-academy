import { base44 } from '@/api/base44Client';
import { ACADEMY_THEMES } from './academyThemes';

export async function academySite_getMyConfig() {
  const res = await base44.functions.invoke('academySite_getMyConfig', {});
  return res?.data ?? res;
}

export async function academySite_saveMyConfig(payload) {
  const res = await base44.functions.invoke('academySite_saveMyConfig', payload);
  return res?.data ?? res;
}

export async function academySite_getPublic(academy_code) {
  const res = await base44.functions.invoke('academySite_getPublic', { academy_code });
  return res?.data ?? res;
}

export async function academySite_previewMyConfig() {
  const res = await base44.functions.invoke('academySite_previewMyConfig', {});
  return res?.data ?? res;
}

export const COLOR_PALETTE = [
  { name: 'Navy',   primary: '#1e3a5f', secondary: '#f0f4f8' },
  { name: 'Blue',   primary: '#2563EB', secondary: '#eff6ff' },
  { name: 'Green',  primary: '#059669', secondary: '#ecfdf5' },
  { name: 'Purple', primary: '#7c3aed', secondary: '#f5f3ff' },
  { name: 'Orange', primary: '#ea580c', secondary: '#fff7ed' },
  { name: 'Red',    primary: '#dc2626', secondary: '#fef2f2' },
];

export const TEMPLATE_OPTIONS = ACADEMY_THEMES.map((t) => ({
  id: t.id,
  name: t.name,
  tag: t.tag,
  desc: t.desc,
  available: true,
  palette: t.palette,
  hero: t.hero,
  dark: t.dark,
}));

/** 공개 랭킹 (학원 자체 실시간 TOP 랭킹) */
export async function academySite_getPublicRanking(academy_code) {
  const res = await base44.functions.invoke('academySite_getPublicRanking', { academy_code });
  return res?.data ?? res;
}

/** 레벨 체험 문제 3개 (초등/중등/고등/수능 × 18종 게임) */
export async function academySite_getTrialQuiz({ academy_code, level, game_code }) {
  const res = await base44.functions.invoke('academySite_getTrialQuiz', { academy_code, level, game_code });
  return res?.data ?? res;
}

/** 체험 문제 채점 (서버 채점) */
export async function academySite_checkTrialAnswer({ question_id, submitted_answer }) {
  const res = await base44.functions.invoke('academySite_checkTrialAnswer', { question_id, submitted_answer });
  return res?.data ?? res;
}
