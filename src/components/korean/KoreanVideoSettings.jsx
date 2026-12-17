import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Loader2, Save, Settings2 } from 'lucide-react';
import { APPS_SCRIPT_SNIPPET, loadWebhookSetting, saveWebhookSetting } from '@/lib/koreanVideo.js';

/**
 * KoreanVideoSettings — Before/After 영상 → 구글 드라이브 연동 (관리자·원장 설정)
 *
 * 성헌님 확정(2026-12-17 추가)
 *  · 오늘 저녁 알려 주실 구글 드라이브 계정에 맞춰, Apps Script 웹앱을 배포하고
 *    **웹훅 URL 1줄**만 여기에 붙여 넣으면 즉시 연동된다.
 *  · 연동 전에도 학생 화면은 Firestore 메타데이터 + 로컬 미리보기로 안전하게 동작한다.
 */
export default function KoreanVideoSettings({ accent = '#B4232A', compact = false }) {
  const [url, setUrl] = useState('');
  const [pin, setPin] = useState('');
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadWebhookSetting().then((value) => setUrl(value || ''));
  }, []);

  async function save() {
    setBusy('save');
    setError('');
    const res = await saveWebhookSetting(url, pin);
    setBusy('');
    if (!res.ok) {
      setError('저장하지 못했습니다 — 본사 관리자 번호(8자리)를 확인해 주세요. (이 브라우저에는 임시 저장)');
      return;
    }
    setSaved(res.remote ? '저장했습니다 — 학원 전체(학생 기기)에 적용됩니다.' : '이 브라우저에 저장했습니다. (서버 저장은 관리자 번호 확인 후)');
    setTimeout(() => setSaved(''), 4000);
  }

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setCopied(false); }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="korean-video-settings">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900"><Settings2 className="h-4 w-4" style={{ color: accent }} /> 30초 말하기 영상 · 드라이브 연결 (0원)</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            Apps Script 웹앱 URL을 한 줄 붙여 넣으면, 학생이 올린 Before/After 영상이 그대로 학원 드라이브 폴더에 쌓입니다. (연동 전에는 이 기기 미리보기)
          </p>
        </div>
        {url ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">연결됨</span> : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">연결 전</span>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Apps Script 웹훅 URL</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            data-testid="korean-video-webhook"
            className="w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 font-mono text-xs outline-none focus:border-slate-600"
          />
        </label>
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          type="password"
          inputMode="numeric"
          maxLength={8}
          placeholder="관리자 번호 8자리"
          data-testid="korean-video-webhook-pin"
          className="w-36 rounded-xl border-2 border-slate-300 px-3 py-2.5 text-xs outline-none focus:border-slate-600"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy === 'save'}
          data-testid="korean-video-webhook-save"
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
          style={{ backgroundColor: accent }}
        >
          {busy === 'save' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} 저장
        </button>
      </div>
      {saved ? <p className="mt-1.5 text-[11px] font-semibold text-emerald-700" data-testid="korean-video-webhook-saved">{saved}</p> : null}
      {error ? <p className="mt-1.5 text-[11px] font-semibold text-rose-600" data-testid="korean-video-webhook-error">{error}</p> : null}

      <details className="mt-3">
        <summary className="cursor-pointer text-[11px] font-bold text-slate-600">처음 한 번만: Apps Script 코드 복사해서 배포하기</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-500">
          <li>drive.google.com 에서 영상을 모을 폴더를 만들고 주소의 폴더 ID를 복사합니다.</li>
          <li>script.google.com → 새 프로젝트 → 아래 코드 붙여넣기 (FOLDER_ID만 바꾸기).</li>
          <li>배포 → 새 배포 → 웹 앱 · 실행: 나 · 액세스: 모든 사용자 → 배포 → 웹 앱 URL 복사.</li>
          <li>위 입력칸에 붙여 넣고 저장 — 끝. 학생 영상이 드라이브 폴더로 자동 저장됩니다.</li>
        </ol>
        <button type="button" onClick={copyScript} data-testid="korean-video-script-copy" className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-600">
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {copied ? '복사됨' : 'Apps Script 코드 복사'}
        </button>
        <pre className="mt-2 max-h-52 overflow-auto rounded-xl bg-slate-900 p-3 text-[10px] leading-relaxed text-slate-100" data-testid="korean-video-script">{APPS_SCRIPT_SNIPPET}</pre>
        <a href="https://script.google.com/home" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 underline">
          <ExternalLink className="h-3 w-3" /> Apps Script 열기
        </a>
      </details>

      {!compact ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          영상 원본은 Firestore에 저장하지 않습니다. 학원에는 이름·반·Before/After·동의 여부 같은 <b>목록 정보만</b> 남고, 파일은 드라이브에만 쌓입니다.
        </p>
      ) : null}
    </section>
  );
}
