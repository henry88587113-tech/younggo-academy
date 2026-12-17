/**
 * koreanVideo.js — Before / After 30초 말하기 영상 (0원 Google Drive 연동)
 *
 * 성헌님 확정(2026-12-17 추가)
 *  · 학생이 "자기소개 + 어제 한 일 3문장"을 30초 영상으로 남긴다. (Before / After)
 *  · 올리기 전에 **"학습 성장 비교 및 교육 사례 활용 동의"**를 반드시 받는다.
 *  · 영상 파일은 구글 드라이브로 보낸다 — 비용 0원. 방법은 **Apps Script 웹훅 URL 1줄**.
 *    (관리자·원장 설정 화면에서 입력 → 즉시 연동)
 *  · 웹훅이 아직 없으면 **Firestore 메타데이터 + 이 기기 미리보기**로 안전하게 동작한다.
 *    (영상 원본을 Firestore에 넣지 않는다 — 용량·비용·개인정보 때문)
 *
 * 저장 위치
 *  · 설정   : Firestore `KoreanSetting` (id=koreanclick) + 이 브라우저
 *  · 메타   : Firestore `KoreanVideo` + 이 브라우저 (이름·반·모드·동의·드라이브 상태)
 *  · 원본   : Google Drive(웹훅) → 없으면 이 브라우저 메모리(미리보기, 새로고침하면 사라짐)
 */
import { syncLearnerRemote } from './koreanStudy.js';

const SETTING_KEY = 'playon_korean_video_webhook_v1';
const VIDEO_KEY = 'playon_korean_videos_v1';

export const VIDEO_SECRET_HINT = 'koreanclick-2026';

/** 관리자 설정 화면에 그대로 붙여 넣는 Apps Script 코드 */
export const APPS_SCRIPT_SNIPPET = `// 코리언클릭 · 30초 말하기 영상 → 내 구글 드라이브 (비용 0원)
// 1) drive.google.com 에서 영상을 모을 폴더를 만들고 주소의 ID를 복사해 FOLDER_ID 에 넣습니다.
// 2) 배포 → 새 배포 → 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포 → 웹 앱 URL 복사
// 3) 학원 설정 화면에 그 URL을 붙여 넣으면 끝. (아래 SECRET 은 앱과 같은 값)
const FOLDER_ID = '여기에_드라이브_폴더_ID';
const SECRET = '${VIDEO_SECRET_HINT}';

function doPost(e) {
  try {
    const p = e.parameter || {};
    if (p.secret !== SECRET) return ContentService.createTextOutput('bad secret');
    const bytes = Utilities.base64Decode(p.data || '');
    if (!bytes.length) return ContentService.createTextOutput('empty');
    const name = (p.name || 'student') + '_' + (p.mode || 'before') + '_' + new Date().toISOString();
    const blob = Utilities.newBlob(bytes, p.mime || 'video/webm', name + '.webm');
    const file = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
    file.setDescription([p.name, p.level, p.mode, 'consent=' + p.consent].join(' | '));
    return ContentService.createTextOutput(JSON.stringify({ ok: true, id: file.getId() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput('error: ' + err);
  }
}`;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch { return fallback; }
}

function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* noop */ }
}

/* ------------------------------------------------------------------ */
/* 웹훅 설정                                                          */
/* ------------------------------------------------------------------ */

export function getLocalWebhook() {
  try { return String(localStorage.getItem(SETTING_KEY) || '').trim(); } catch { return ''; }
}

export function setLocalWebhook(url) {
  try { localStorage.setItem(SETTING_KEY, String(url || '').trim()); } catch { /* noop */ }
  return getLocalWebhook();
}

/** 서버(Firestore) 설정 읽기 — 실패하면 이 브라우저 값 */
export async function loadWebhookSetting() {
  const local = getLocalWebhook();
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_getSetting', { academy_code: 'koreanclick', key: 'video_webhook' });
    const data = res?.data ?? res;
    const remote = data?.success ? String(data.data?.value || '').trim() : '';
    if (remote) {
      setLocalWebhook(remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

/** 웹훅 저장 — 관리자·원장이 1줄 입력 */
export async function saveWebhookSetting(url, pin = '') {
  const value = String(url || '').trim();
  setLocalWebhook(value);
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_saveSetting', { academy_code: 'koreanclick', key: 'video_webhook', value, pin });
    const data = res?.data ?? res;
    return { ok: !!data?.success, remote: !!data?.success };
  } catch {
    return { ok: true, remote: false };
  }
}

/* ------------------------------------------------------------------ */
/* 영상 메타 기록                                                     */
/* ------------------------------------------------------------------ */

export function loadLocalVideos() {
  const all = readJson(VIDEO_KEY, {});
  const list = all.koreanclick;
  return Array.isArray(list) ? list : [];
}

function saveLocalVideo(row) {
  const all = readJson(VIDEO_KEY, {});
  const list = Array.isArray(all.koreanclick) ? all.koreanclick : [];
  all.koreanclick = [row, ...list].slice(0, 40);
  writeJson(VIDEO_KEY, all);
  return row;
}

/**
 * 영상 올리기
 * @param {{file: File|Blob, mode:'before'|'after', name:string, level:string, nationality:string, consent:boolean, durationSec?:number, mime?:string}} input
 */
export async function uploadSpeakingVideo(input) {
  const { file, mode, name, level, nationality, consent } = input;
  if (!file) return { ok: false, error: '영상 파일이 없습니다.' };
  if (!consent) return { ok: false, error: '활용 동의를 먼저 체크해 주세요.' };
  const maxBytes = 60 * 1024 * 1024;
  if (file.size > maxBytes) return { ok: false, error: '영상은 60MB까지 올릴 수 있습니다. (30초 권장)' };

  const webhook = await loadWebhookSetting();
  const base64 = await blobToBase64(file);
  let storage = 'local';
  let driveStatus = 'not-configured';
  if (webhook) {
    try {
      const params = new URLSearchParams({
        secret: VIDEO_SECRET_HINT,
        name: name || 'student',
        level: level || '',
        mode,
        consent: consent ? 'yes' : 'no',
        mime: file.type || input.mime || 'video/webm',
        filename: `${(name || 'student').replace(/\s+/g, '_')}_${mode}.webm`,
        data: base64,
      });
      await fetch(webhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: params.toString(),
      });
      storage = 'drive';
      driveStatus = 'sent';
    } catch {
      storage = 'local';
      driveStatus = 'failed';
    }
  }

  const row = {
    id: `kv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    mode,
    name: String(name || '').slice(0, 20),
    nationality: String(nationality || '').slice(0, 40),
    level: level || '',
    consent: true,
    consent_at: new Date().toISOString(),
    duration_sec: Math.max(0, Math.round(Number(input.durationSec) || 0)),
    size_bytes: file.size,
    mime: file.type || input.mime || 'video/webm',
    storage,
    drive_status: driveStatus,
    created_at: new Date().toISOString(),
    preview_url: storage === 'local' ? URL.createObjectURL(file) : '',
  };
  saveLocalVideo(row);

  // 메타데이터만 서버에 (원본 영상은 올리지 않는다)
  const learnerId = (() => {
    try {
      return JSON.parse(localStorage.getItem('playon_korean_enrollment_v1') || '{}').koreanclick?.learnerId || '';
    } catch { return ''; }
  })();
  if (learnerId) {
    await syncLearnerRemote({
      action: 'video',
      academy_code: 'koreanclick',
      learner_id: learnerId,
      learner_name: name,
      nationality,
      level,
      video: {
        mode,
        consent: true,
        consent_at: row.consent_at,
        duration_sec: row.duration_sec,
        size_bytes: row.size_bytes,
        mime: row.mime,
        storage,
        drive_status: driveStatus,
        created_at: row.created_at,
      },
    });
  }
  return { ok: true, row };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/** 서버에 쌓인 영상 메타 목록 (원장 화면) */
export async function fetchRemoteVideos(academyCode = 'koreanclick') {
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_listVideos', { academy_code: academyCode });
    const data = res?.data ?? res;
    return data?.success ? (data.data?.videos || []) : [];
  } catch {
    return [];
  }
}

export function videosToCsv(rows) {
  const header = ['이름', '국적', '반', '구분', '동의', '올린 시각', '길이(초)', '저장', '드라이브'];
  const lines = [header.join(',')];
  for (const row of rows || []) {
    lines.push([
      row.name, row.nationality, row.level === 'intermediate' ? '중급반' : '초급반',
      row.mode === 'after' ? 'After' : 'Before', row.consent ? '동의' : '미동의',
      row.created_at || '', row.duration_sec || '', row.storage === 'drive' ? '드라이브' : '기기',
      row.drive_status || '',
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  }
  return lines.join('\n');
}
