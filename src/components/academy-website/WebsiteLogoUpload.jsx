import React, { useRef, useState } from 'react';
import { Upload, Loader2, Image as ImageIcon, RotateCcw, Link2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fileToResizedDataUrl, dataUrlSize, LOGO_MAX_SIZE } from '@/lib/logoImage';

/**
 * WebsiteLogoUpload — 학원 로고 파일 업로드.
 *
 * 파일 선택 → 정사각 256px PNG 로 자동 축소해 DataURL 로 저장한다.
 * 업로드한 값은 AcademySiteConfig.logo_url (또는 Academy.logo_url) 에 그대로 들어가
 * 공개 홈페이지 헤더/푸터, 학생 사이드바, 원장 대시보드, PWA 앱 아이콘에 함께 반영된다.
 * 값이 없으면 학원 이름 첫 글자(기본 이니셜)로 표시된다.
 */
export default function WebsiteLogoUpload({
  label,
  value,
  onChange,
  hint,
  size = 72,
  square = true,
  maxSize = LOGO_MAX_SIZE,
  accept = 'image/png,image/jpeg,image/webp,image/svg+xml',
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [showUrl, setShowUrl] = useState(false);
  const fileRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await fileToResizedDataUrl(file, { maxSize, square });
      onChange(dataUrl);
    } catch (e) {
      setError(e?.message || '로고를 처리하지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const isData = typeof value === 'string' && value.startsWith('data:');
  const kb = dataUrlSize(value ? value : '');

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <label className="text-sm font-medium">{label}</label>
          {hint ? <p className="text-xs text-slate-400 mt-0.5">{hint}</p> : null}
        </div>
        {isData && kb > 0 ? (
          <span className="text-[10px] text-emerald-600 inline-flex items-center gap-1 shrink-0">
            <Check className="w-3 h-3" />
            {square ? `${maxSize}px PNG` : '자동 축소 PNG'} · {Math.round(kb / 1024)}KB
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <div
            className="rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden w-full h-full"
          >
            {value ? (
              <img src={value} alt={`${label} 미리보기`} className="w-full h-full object-contain" />
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <ImageIcon className="w-5 h-5 text-slate-300" />
                <span className="text-[10px] text-slate-400">기본 이니셜</span>
              </div>
            )}
          </div>
          {value ? (
            <button
              type="button"
              data-testid="academy-logo-remove"
              aria-label="로고 이미지 삭제"
              title="로고 이미지 삭제 (기본 이니셜로 되돌리기)"
              disabled={uploading}
              onClick={() => {
                onChange('');
                setError(null);
              }}
              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>

        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? '처리 중...' : value ? '로고 이미지 바꾸기' : '로고 이미지 업로드'}
            </Button>
            {value ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  onChange('');
                  setError(null);
                }}
                title="로고를 지우고 학원 이름 첫 글자로 표시합니다"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                기본 이니셜로 초기화
              </Button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowUrl((v) => !v)}
              className="text-[11px] text-slate-400 underline underline-offset-2 hover:text-slate-600"
            >
              {showUrl ? '주소 입력 닫기' : '이미지 주소로 입력'}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            {square
              ? `PNG·JPG·WEBP·SVG → 정사각 ${maxSize}px PNG 자동 축소 · 원본 20MB 이하 · 홈페이지·앱 아이콘에 함께 적용`
              : '이미지는 긴 변 기준으로 자동 축소해 저장합니다(원본 20MB 이하).'}
          </p>
          {showUrl ? (
            <div className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <Input
                value={isData ? '' : value || ''}
                onChange={(e) => onChange(e.target.value)}
                placeholder="https://.../logo.png"
                className="text-xs h-8"
              />
            </div>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-xs text-red-600">{error}</p> : null}

      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
