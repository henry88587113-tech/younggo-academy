import React from 'react';
import { COLOR_PALETTE } from '@/lib/academySite';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

/**
 * WebsiteColorPalette
 * 미리 정의된 안전한 색상 palette에서 선택.
 * 자유 HEX 입력 대신 1차 palette 방식.
 */
export default function WebsiteColorPalette({ primary, secondary, onChange }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">대표 색상</label>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {COLOR_PALETTE.map((c) => {
          const selected = primary?.toLowerCase() === c.primary.toLowerCase();
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => onChange({ primary: c.primary, secondary: c.secondary })}
              className={cn(
                'relative rounded-lg border-2 p-2 transition-all text-center',
                selected
                  ? 'border-slate-900 ring-2 ring-slate-200'
                  : 'border-slate-200 hover:border-slate-300'
              )}
            >
              <div
                className="w-full h-8 rounded mb-1"
                style={{ backgroundColor: c.primary }}
              />
              <span className="text-[10px] font-medium text-slate-600">{c.name}</span>
              {selected && (
                <Check className="absolute top-1 right-1 w-3.5 h-3.5 text-slate-900" />
              )}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <div
          className="w-5 h-5 rounded border border-slate-200"
          style={{ backgroundColor: primary }}
        />
        <span className="text-xs font-mono text-slate-500">{primary}</span>
      </div>
    </div>
  );
}