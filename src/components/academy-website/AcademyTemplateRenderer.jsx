import React from 'react';
import AcademyLuxeSite from './AcademyLuxeSite';
import { ACADEMY_THEMES, normalizeTemplateId } from '@/lib/academyThemes';

/**
 * Template Registry
 * 10종 프리미엄 테마(TEMPLATE-01~10)는 모두 AcademyLuxeSite 하나가 그린다.
 * 테마별 차이는 src/lib/academyThemes.js 의 토큰(히어로 구성·타이포·카드 질감·포인트 컬러)이 만든다.
 * 알 수 없는 template_id(옛 값 포함)는 normalizeTemplateId 가 기본 테마로 되돌린다.
 */
const TEMPLATE_REGISTRY = ACADEMY_THEMES.reduce((acc, t) => {
  acc[t.id] = AcademyLuxeSite;
  return acc;
}, {});

export default function AcademyTemplateRenderer({ academy, config, enabled_games, is_preview }) {
  const templateId = normalizeTemplateId(config?.template_id);
  const Template = TEMPLATE_REGISTRY[templateId] || AcademyLuxeSite;
  // 게임 카드는 GAME-001 → GAME-009 순서로 보여 준다 (18종 게임 흐름).
  const games = [...(enabled_games || [])].sort((a, b) => String(a.game_code).localeCompare(String(b.game_code)));
  return (
    <Template
      academy={academy}
      config={{ ...config, template_id: templateId }}
      enabled_games={games}
      is_preview={is_preview}
    />
  );
}

export { TEMPLATE_REGISTRY };
