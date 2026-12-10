import React from 'react';
import Template01Classic from './Template01Classic';
import Template02Kids from './Template02Kids';
import Template03Modern from './Template03Modern';
import Template04Premium from './Template04Premium';
import Template05Academic from './Template05Academic';
import Template06Play from './Template06Play';

/**
 * Template Registry
 * template_id → 컴포넌트 매핑.
 * 알 수 없는 template_id는 안전하게 TEMPLATE-01 fallback.
 */
const TEMPLATE_REGISTRY = {
  'TEMPLATE-01': Template01Classic,
  'TEMPLATE-02': Template02Kids,
  'TEMPLATE-03': Template03Modern,
  'TEMPLATE-04': Template04Premium,
  'TEMPLATE-05': Template05Academic,
  'TEMPLATE-06': Template06Play,
};

/**
 * AcademyTemplateRenderer
 * config.template_id에 따라 적절한 템플릿 컴포넌트를 렌더링.
 * 알 수 없는 template_id는 TEMPLATE-01 fallback.
 */
export default function AcademyTemplateRenderer({ academy, config, enabled_games, is_preview }) {
  const Template = TEMPLATE_REGISTRY[config?.template_id] || Template01Classic;
  return (
    <Template
      academy={academy}
      config={config}
      enabled_games={enabled_games}
      is_preview={is_preview}
    />
  );
}

export { TEMPLATE_REGISTRY };