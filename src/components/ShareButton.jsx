import React, { useCallback, useState } from "react";
import { Share2, Check } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { copyText } from "@/lib/siteAddress";

/**
 * ShareButton — 사이트(소개서·학생 홈) 공유하기 버튼
 *
 * · 모바일·지원 브라우저: navigator.share 로 기기 공유 시트(카카오톡·문자·SNS)를 연다.
 * · PC 등 미지원 브라우저: 주소를 클립보드에 복사하고 토스트로 안내한다.
 */

/** 사이트 주소(해시 라우트 제외) */
export function getSiteUrl() {
  if (typeof window === "undefined") return "";
  const { origin, pathname } = window.location;
  return `${origin}${pathname.replace(/index\.html?$/i, "")}`;
}

/** 공유 실행 — "shared" | "copied" | "cancelled" | "failed" */
export async function shareLink({ title, text, url }) {
  const target = url || getSiteUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: target });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
      /* 공유 시트를 못 열면 복사로 대체 */
    }
  }
  return (await copyText(target)) ? "copied" : "failed";
}

const DEFAULT_TITLE = "플레이온 — 학원 전용 게임 기반 영어 학습 플랫폼";
const DEFAULT_TEXT = "게임·교재·AI 선생님·출결·수납까지 한 곳에서. 플레이온을 함께 써 보세요 🙂";

export default function ShareButton({
  url,
  title = DEFAULT_TITLE,
  text = DEFAULT_TEXT,
  label = "공유하기",
  className = "",
  iconClassName = "h-3.5 w-3.5",
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = useCallback(async () => {
    const result = await shareLink({ title, text, url: url || getSiteUrl() });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
      toast({ title: "링크가 복사되었습니다", description: "카카오톡·문자에 붙여넣어 공유하세요." });
    } else if (result === "failed") {
      toast({
        title: "링크를 복사하지 못했습니다",
        description: "주소창의 주소를 길게 눌러 복사해 주세요.",
        variant: "destructive",
      });
    }
  }, [title, text, url]);

  return (
    <button
      type="button"
      onClick={handleShare}
      data-testid="share-button"
      aria-label="공유하기"
      className={className}
    >
      {copied ? <Check className={iconClassName} /> : <Share2 className={iconClassName} />}
      <span>{label}</span>
    </button>
  );
}
