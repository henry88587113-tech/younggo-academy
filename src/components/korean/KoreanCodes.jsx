import React, { useMemo } from 'react';
import { barcodeSvg } from '@/lib/barcode128.js';
import { qrSvg } from '@/lib/qrEncode.js';

/**
 * KoreanBarcode · KoreanQr — 학생증·수료증에 들어가는 코드 그림
 *
 * 둘 다 SVG 문자열을 그대로 그린다(외부 라이브러리·이미지 요청 0). 인쇄/확대에 강하다.
 */
export function KoreanBarcode({ value, height = 44, className = '', showText = true }) {
  const svg = useMemo(() => {
    try {
      return barcodeSvg(String(value || ''), { height, showText });
    } catch {
      return '';
    }
  }, [value, height, showText]);
  if (!svg) return <span className="text-[10px] text-slate-400">바코드를 만들 수 없습니다.</span>;
  return (
    <span
      className={className}
      data-testid="korean-barcode"
      data-barcode-value={String(value || '')}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function KoreanQr({ value, size = 88, className = '' }) {
  const svg = useMemo(() => {
    try {
      return qrSvg(String(value || ''), { size });
    } catch {
      return '';
    }
  }, [value, size]);
  if (!svg) return <span className="text-[10px] text-slate-400">QR을 만들 수 없습니다.</span>;
  return (
    <span
      className={className}
      data-testid="korean-qr"
      data-qr-value={String(value || '')}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
