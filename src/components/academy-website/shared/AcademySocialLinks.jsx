import React from 'react';
import { Instagram, Youtube, FileText } from 'lucide-react';

/**
 * AcademySocialLinks
 * instagram_url, blog_url, youtube_url이 있을 때만 아이콘 링크 표시.
 * 빈 URL이면 아이콘/빈 자리 표시 금지.
 *
 * variant: 'dark' (어두운 배경용) | 'light' (밝은 배경용)
 */
export default function AcademySocialLinks({ config, variant = 'dark' }) {
  const links = [];
  if (config.instagram_url) links.push({ url: config.instagram_url, Icon: Instagram, label: '인스타그램' });
  if (config.blog_url) links.push({ url: config.blog_url, Icon: FileText, label: '블로그' });
  if (config.youtube_url) links.push({ url: config.youtube_url, Icon: Youtube, label: '유튜브' });

  if (links.length === 0) return null;

  const iconCls = variant === 'dark'
    ? 'text-slate-400 hover:text-white'
    : 'text-slate-500 hover:text-slate-900';

  return (
    <div className="flex items-center gap-4">
      {links.map(({ url, Icon, label }) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={iconCls}
          aria-label={label}
          title={label}
        >
          <Icon className="w-5 h-5" />
        </a>
      ))}
    </div>
  );
}