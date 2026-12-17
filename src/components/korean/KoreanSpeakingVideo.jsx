import React, { useEffect, useRef, useState } from 'react';
import {
  Camera, CheckCircle2, Clock, FileVideo, Loader2, ShieldCheck, Square, Upload, Video, Volume2,
} from 'lucide-react';
import { getLocalWebhook, loadLocalVideos, loadWebhookSetting, uploadSpeakingVideo } from '@/lib/koreanVideo.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanSpeakingVideo — Before / After 30초 말하기 영상
 *
 * 성헌님 확정(2026-12-17 추가)
 *  · "자기소개 + 어제 한 일 3문장"을 30초 영상으로 남긴다. (수업 전 Before, 수료 전 After)
 *  · 올리기 전 **활용 동의** 체크 필수.
 *  · 폰 카메라로 바로 찍기 / 파일 선택 / 마이크 녹음 모두 가능.
 *  · 드라이브 웹훅이 연결되면 자동 전송, 아니면 이 기기 미리보기로 저장.
 *
 * 화면 원칙: 한 화면에 한 가지 행동 · 큰 버튼 · 1줄 안내.
 */
export default function KoreanSpeakingVideo({ profile, accent = '#B4232A', onChanged }) {
  const [mode, setMode] = useState('before');
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [durationSec, setDurationSec] = useState(0);
  const [recording, setRecording] = useState(false);
  const { t } = useKLang();
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [webhook, setWebhook] = useState('');
  const [mine, setMine] = useState([]);
  const videoRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    loadWebhookSetting().then((url) => setWebhook(url || getLocalWebhook()));
    const list = loadLocalVideos();
    const name = profile?.enrollment?.name || '';
    setMine(list.filter((row) => !name || row.name === name));
  }, [profile?.enrollment?.name]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
  }, []);

  function attach(f) {
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setNotice('');
  }

  async function startRecording() {
    setNotice('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setNotice(t('이 브라우저에서는 바로 녹화가 안 됩니다. 아래 [파일 선택]으로 올려 주세요.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        await videoRef.current.play().catch(() => {});
      }
      const mime = MediaRecorder.isTypeSupported?.('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setFile(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        setDurationSec(30 - secondsLeft);
        if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setSecondsLeft(30);
      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            clearInterval(timerRef.current);
            if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
            setRecording(false);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } catch {
      setNotice(t('카메라를 열 수 없습니다. 권한을 허용하거나 [파일 선택]으로 올려 주세요.'));
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setRecording(false);
  }

  async function submit() {
    if (!file) { setNotice(t('먼저 30초 영상을 찍거나 파일을 골라 주세요.')); return; }
    if (!consent) { setNotice(t('활용 동의를 체크해야 올릴 수 있습니다.')); return; }
    setBusy(true);
    setNotice('');
    const res = await uploadSpeakingVideo({
      file,
      mode,
      name: profile?.enrollment?.name || '',
      nationality: profile?.enrollment?.nationality || '',
      level: profile?.enrollment?.level || '',
      consent,
      durationSec,
    });
    setBusy(false);
    if (!res.ok) { setNotice(res.error || t('올리지 못했습니다.')); return; }
    setNotice(res.row.storage === 'drive'
      ? t('드라이브로 보냈습니다. (원장 화면에서 Before/After로 모아 봅니다)')
      : t('이 기기에 미리보기로 저장했습니다. 학원에서 드라이브를 연결하면 자동 전송됩니다.'));
    setMine((list) => [res.row, ...list].slice(0, 8));
    setFile(null);
    setPreviewUrl('');
    setConsent(false);
    onChanged?.();
  }

  const levelLabel = profile?.enrollment?.level === 'intermediate' ? t('중급반') : t('초급반');

  return (
    <section className="space-y-4" data-testid="korean-speaking-video">
      <div>
        <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[12px] font-bold text-slate-600">
          <Video className="h-4 w-4" /> {t('30초 말하기 · Before / After')}
        </span>
        <h2 className="mt-2 text-xl font-bold text-slate-900">{t('내 말하기 영상')}</h2>
        <p className="mt-1 text-base leading-relaxed text-slate-600">
          {t('① Before 또는 After 고르기 → ② 30초 말하기 → ③ 동의 체크 → 올리기')}
        </p>
      </div>

      {/* 주제 */}
      <div className="rounded-2xl border-2 border-slate-200 bg-white p-5">
        <p className="text-sm font-bold text-slate-500">{t('말할 내용 (30초)')}</p>
        <p className="mt-1 text-lg font-bold text-slate-900">{t('자기소개 + 어제 한 일 3문장')}</p>
        <div className="mt-2 space-y-1 text-sm text-slate-600">
          <p>· 안녕하세요, 저는 <b>리나</b>예요. 베트남에서 왔어요.</p>
          <p>· 어제 학교에 갔어요.</p>
          <p>· 어제 친구를 만났어요. 같이 밥을 먹었어요.</p>
        </div>
      </div>

      {/* Before / After */}
      <div className="grid grid-cols-2 gap-2">
        {[
          ['before', 'Before', t('수업 시작 전')],
          ['after', 'After', t('수료 전')],
        ].map(([id, label, sub]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            data-testid={`korean-video-mode-${id}`}
            className={cn('rounded-2xl border-2 px-4 py-3 text-left', mode === id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-800')}
          >
            <p className="text-lg font-bold">{label}</p>
            <p className={cn('text-xs', mode === id ? 'text-white/70' : 'text-slate-500')}>{sub}</p>
          </button>
        ))}
      </div>

      {/* 찍기 / 고르기 */}
      <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-5">
        <video ref={videoRef} className={cn('w-full rounded-xl bg-slate-900', recording ? 'block' : 'hidden')} playsInline muted />
        {!recording && previewUrl ? (
          <video src={previewUrl} controls className="w-full rounded-xl bg-black" data-testid="korean-video-preview" />
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              data-testid="korean-video-record"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              <Camera className="h-5 w-5" /> {t('30초 찍기')}
            </button>
          ) : (
            <button type="button" onClick={stopRecording} data-testid="korean-video-stop" className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-base font-bold text-white">
              <Square className="h-5 w-5" /> {t('그만 찍기 ({n}초)', { n: secondsLeft })}
            </button>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-300 px-4 py-3 text-sm font-bold text-slate-700">
            <FileVideo className="h-4 w-4" /> {t('파일 선택')}
            <input
              type="file"
              accept="video/*"
              capture="user"
              className="hidden"
              data-testid="korean-video-file"
              onChange={(e) => attach(e.target.files?.[0])}
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-300 px-4 py-3 text-sm font-bold text-slate-700">
            <Volume2 className="h-4 w-4" /> {t('음성만')}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              data-testid="korean-video-audio"
              onChange={(e) => attach(e.target.files?.[0])}
            />
          </label>
        </div>
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" /> {t('30초를 넘으면 자동으로 멈춥니다. 다시 찍으려면 [30초 찍기]를 다시 누르세요.')}</p>
      </div>

      {/* 동의 */}
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4" data-testid="korean-video-consent-wrap">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          data-testid="korean-video-consent"
          className="mt-1 h-5 w-5 shrink-0"
        />
        <span className="text-sm leading-relaxed text-amber-900">
          <b>{t('학습 성장 비교 및 교육 사례 활용에 동의합니다.')}</b><br />
          {t('내 Before/After 영상은 수업 성장 확인과 학원 교육 사례에만 사용됩니다. 원하지 않으면 체크하지 않아도 됩니다.')}
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={busy || !file || !consent}
          data-testid="korean-video-submit"
          className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-bold text-white disabled:opacity-40"
          style={{ backgroundColor: accent }}
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />} {t('영상 올리기')}
        </button>
        {notice ? <p className="text-sm font-semibold text-slate-600" data-testid="korean-video-notice">{notice}</p> : null}
      </div>

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        {webhook ? (
          <p className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> {t('구글 드라이브 연결됨 — 올린 영상은 학원 드라이브로 자동 전송됩니다.')}</p>
        ) : (
          <p className="flex items-start gap-1.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /> {t('아직 드라이브 연결 전입니다 — 지금은 이 기기 미리보기로만 저장되고, 학원 설정에서 웹훅 1줄을 넣으면 자동 전송됩니다.')}</p>
        )}
      </div>

      {mine.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-slate-800">{t('내가 올린 영상')}</p>
          <ul className="mt-2 space-y-1.5" data-testid="korean-video-mine">
            {mine.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="font-bold text-slate-700">{row.mode === 'after' ? 'After' : 'Before'} · {new Date(row.created_at).toLocaleDateString('ko-KR')}</span>
                <span className="text-xs text-slate-500">{row.storage === 'drive' ? t('드라이브 전송') : t('이 기기 미리보기')}{row.duration_sec ? ` · ${t('{n}초', { n: row.duration_sec })}` : ''}</span>
                {row.preview_url ? <a href={row.preview_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-slate-700 underline">{t('미리보기')}</a> : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400">{t('원장 화면에서는 Before/After · 동의 여부로 걸러 보고 목록을 내려받을 수 있습니다.')}</p>
        </div>
      ) : null}
    </section>
  );
}
