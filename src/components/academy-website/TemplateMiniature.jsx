import React from 'react';

/**
 * TemplateMiniature
 * 템플릿 선택 카드 내 CSS-only miniature preview.
 * 각 템플릿의 레이아웃 특징을 축소해서 보여준다.
 * 새 이미지 asset 생성 없이 CSS로만 구현.
 */
export default function TemplateMiniature({ templateId, primary, secondary, available }) {
  if (!available) {
    return <div className="h-16 rounded bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">준비 중</div>;
  }

  const p = primary || '#2563EB';
  const s = secondary || '#FFFFFF';

  const renderMiniature = () => {
    switch (templateId) {
      case 'TEMPLATE-01':
        // CLASSIC: 중앙 정렬 hero + 카드
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col">
            <div className="h-2 bg-white border-b border-slate-200" />
            <div className="flex-1 flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${p}, ${p}cc)` }}>
              <div className="w-8 h-1.5 bg-white/80 rounded" />
            </div>
            <div className="h-3 bg-white flex items-center justify-center gap-0.5">
              <div className="w-3 h-1 bg-slate-200 rounded" />
              <div className="w-3 h-1 bg-slate-200 rounded" />
            </div>
          </div>
        );
      case 'TEMPLATE-02':
        // KIDS: 둥근 카드, 밝은 배경
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col" style={{ backgroundColor: s }}>
            <div className="h-2 rounded-t" style={{ backgroundColor: p }} />
            <div className="flex-1 flex items-center justify-center">
              <div className="w-6 h-6 rounded-full" style={{ backgroundColor: p }} />
            </div>
            <div className="h-3 flex items-center justify-center gap-1 pb-1">
              <div className="w-4 h-1.5 rounded-full" style={{ backgroundColor: p }} />
            </div>
          </div>
        );
      case 'TEMPLATE-03':
        // MODERN: 넓은 여백, 좌측 정렬, accent line
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col bg-white">
            <div className="h-2 border-b border-slate-100" />
            <div className="flex-1 flex items-center px-2">
              <div className="w-0.5 h-6 mr-2" style={{ backgroundColor: p }} />
              <div className="space-y-1">
                <div className="w-10 h-1.5 bg-slate-800 rounded" />
                <div className="w-6 h-1 bg-slate-300 rounded" />
              </div>
            </div>
            <div className="h-2 bg-slate-50" />
          </div>
        );
      case 'TEMPLATE-04':
        // PREMIUM: 중앙 정렬, 얇은 accent line, 고급스러운 여백
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col bg-white">
            <div className="h-2 border-b border-slate-200" />
            <div className="flex-1 flex flex-col items-center justify-center gap-1">
              <div className="w-4 h-px" style={{ backgroundColor: p }} />
              <div className="w-10 h-1.5 bg-slate-800 rounded" />
              <div className="w-6 h-1 bg-slate-300 rounded" />
            </div>
            <div className="h-2" style={{ backgroundColor: s }} />
          </div>
        );
      case 'TEMPLATE-05':
        // ACADEMIC: 좌측 accent bar, 정보 중심
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col bg-white">
            <div className="h-3 border-b-2" style={{ borderColor: p }}>
              <div className="px-1.5 pt-1">
                <div className="w-8 h-1.5 bg-slate-800 rounded" />
              </div>
            </div>
            <div className="flex-1 px-1.5 py-1 space-y-1">
              <div className="flex items-center gap-1">
                <div className="w-0.5 h-2" style={{ backgroundColor: p }} />
                <div className="w-6 h-1 bg-slate-300 rounded" />
              </div>
              <div className="flex gap-0.5">
                <div className="w-3 h-1.5 bg-slate-100 rounded" />
                <div className="w-3 h-1.5 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
        );
      case 'TEMPLATE-06':
        // PLAY: 역동적, 게임 카드 느낌
        return (
          <div className="h-16 rounded overflow-hidden flex flex-col">
            <div className="h-2 bg-white border-b border-slate-200" />
            <div className="flex-1 flex items-center justify-center" style={{ background: `linear-gradient(120deg, ${p}, ${p}aa)` }}>
              <div className="flex gap-0.5">
                <div className="w-3 h-4 bg-white/90 rounded-sm" />
                <div className="w-3 h-4 bg-white/70 rounded-sm" />
              </div>
            </div>
            <div className="h-3 bg-white flex items-center justify-center">
              <div className="w-5 h-1.5 rounded-full" style={{ backgroundColor: p }} />
            </div>
          </div>
        );
      default:
        return <div className="h-16 rounded bg-slate-100" />;
    }
  };

  return renderMiniature();
}