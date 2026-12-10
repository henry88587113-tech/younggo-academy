import { base44 } from '@/api/base44Client';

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

export const TEMPLATE_OPTIONS = [
  { id: 'TEMPLATE-01', name: 'CLASSIC',  desc: '깔끔하고 신뢰감 있는 영어학원', available: true },
  { id: 'TEMPLATE-02', name: 'KIDS',     desc: '밝고 친근한 유치/초등 영어학원', available: true },
  { id: 'TEMPLATE-03', name: 'MODERN',   desc: '깔끔하고 세련된 초중등 영어학원', available: true },
  { id: 'TEMPLATE-04', name: 'PREMIUM',  desc: '고급스럽고 절제된 프리미엄 어학원', available: true },
  { id: 'TEMPLATE-05', name: 'ACADEMIC', desc: '전문적인 중고등/내신/입시 영어', available: true },
  { id: 'TEMPLATE-06', name: 'PLAY',     desc: '역동적인 게임 학습 참여형 영어학원', available: true },
];

/** 공개 랭킹 (학원 자체 실시간 TOP 랭킹) */
export async function academySite_getPublicRanking(academy_code) {
  const res = await base44.functions.invoke('academySite_getPublicRanking', { academy_code });
  return res?.data ?? res;
}

/** 레벨 체험 문제 3개 (초등/중등/고등/수능 × 8종 게임) */
export async function academySite_getTrialQuiz({ academy_code, level, game_code }) {
  const res = await base44.functions.invoke('academySite_getTrialQuiz', { academy_code, level, game_code });
  return res?.data ?? res;
}

/** 체험 문제 채점 (서버 채점) */
export async function academySite_checkTrialAnswer({ question_id, submitted_answer }) {
  const res = await base44.functions.invoke('academySite_checkTrialAnswer', { question_id, submitted_answer });
  return res?.data ?? res;
}
