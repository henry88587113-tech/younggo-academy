import React from 'react';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { academySitePath } from '@/lib/academySiteStatus';

/**
 * AcademySiteButton — 가맹점 공개 홈페이지(#/a/{academy_code})를 새 탭으로 여는 버튼.
 *
 * published:
 *   true      → 공개 (뱃지 없음)
 *   false     → 설정은 있지만 비공개 ('비공개' 뱃지)
 *   null/undefined → 설정 없음 ('미설정' 뱃지)
 * 버튼은 어떤 상태에서도 항상 표시한다. (HQ가 상태와 무관하게 화면을 확인할 수 있어야 함)
 */
export default function AcademySiteButton({
  code,
  published,
  label = '홈페이지',
  variant = 'outline',
  size = 'sm',
  showBadge = true,
  className,
}) {
  if (!code) return null;

  const state = published === true ? 'public' : published === false ? 'private' : 'unset';
  const stateLabel = state === 'public' ? '' : state === 'private' ? '비공개' : '미설정';

  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Button asChild variant={variant} size={size}>
        <Link
          to={academySitePath(code)}
          target="_blank"
          rel="noreferrer"
          title={`${code} 공개 홈페이지를 새 탭에서 엽니다 (#/a/${code})`}
          aria-label={`${code} 학원 홈페이지 보기 (새 탭)`}
        >
          <Globe className="w-4 h-4 mr-1.5" />
          {label}
        </Link>
      </Button>
      {showBadge && stateLabel && (
        <Badge variant="secondary" className="text-[10px] font-normal px-1.5 py-0">
          {stateLabel}
        </Badge>
      )}
    </span>
  );
}
