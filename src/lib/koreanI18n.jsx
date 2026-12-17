import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Globe2 } from 'lucide-react';
import { KOREAN_STRINGS } from './koreanStrings.js';
import { cn } from './utils';

/**
 * koreanI18n — 코리언클릭 국제교육원 6개국어 지원 (KO / EN / JA / VI / ID / ZH)
 *
 * 왜 브라우저 자동번역에 맡기지 않는가
 *  · 자동번역은 문장을 됐다 됐다 바꾸고, 한국어 예문·단어까지 번역해 교재를 망친다.
 *    (학습 대상 한국어 본문은 한국어 원문 그대로 두고, 지시문·UI만 학습자 언어로 보여야 한다)
 *  · 그래서 화면 문구는 src/lib/koreanStrings.js 의 정식 번역 사전을 쓰고,
 *    상단 언어 선택기로 즉시 바꾼다. 선택은 localStorage 에 남겨 다음 방문에도 유지된다.
 *
 * 사용법
 *   const { t, lang, setLang } = useKLang();
 *   t('모집공고로 돌아가기')            // 한국어 키 → 지금 언어 문장
 *   t('웹진 교재 {n}단원', { n: 12 })   // {변수} 치환
 *
 * 사전에 없는 키는 한국어 원문을 그대로 보여 준다. (화면이 비지 않는다)
 */

export const KOREAN_LANGS = [
  { id: 'ko', label: '한국어', short: 'KO', flag: '🇰🇷' },
  { id: 'en', label: 'English', short: 'EN', flag: '🇺🇸' },
  { id: 'ja', label: '日本語', short: 'JA', flag: '🇯🇵' },
  { id: 'vi', label: 'Tiếng Việt', short: 'VI', flag: '🇻🇳' },
  { id: 'id', label: 'Bahasa Indonesia', short: 'ID', flag: '🇮🇩' },
  { id: 'zh', label: '中文', short: 'ZH', flag: '🇨🇳' },
];

const STORAGE_KEY = 'koreanclick.lang';

/** navigator 언어 → 지원 언어 (없는 언어는 영어) */
export function detectKoreanLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && KOREAN_LANGS.some((l) => l.id === saved)) return saved;
  } catch { /* 저장소를 못 쓰는 브라우저 */ }
  const list = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || [];
  for (const raw of list) {
    const tag = String(raw || '').toLowerCase();
    if (tag.startsWith('ko')) return 'ko';
    if (tag.startsWith('ja')) return 'ja';
    if (tag.startsWith('vi')) return 'vi';
    if (tag.startsWith('id') || tag.startsWith('in')) return 'id';
    if (tag.startsWith('zh')) return 'zh';
    if (tag.startsWith('en')) return 'en';
  }
  // 국제교육원 방문자 기본값 — 영어
  return 'en';
}

/** 한국어 키 → 지금 언어 문장. {변수} 치환 지원. 사전에 없으면 한국어 원문. */
export function translateKorean(key, lang, vars) {
  if (key === null || key === undefined) return '';
  const source = String(key);
  const row = KOREAN_STRINGS[source];
  let out = lang === 'ko' ? source : (row?.[lang] || row?.en || source);
  if (vars) {
    out = out.replace(/\{(\w+)\}/g, (m, name) => (vars[name] === undefined || vars[name] === null ? m : String(vars[name])));
  }
  return out;
}

const LangContext = createContext({
  lang: 'ko',
  setLang: () => {},
  t: (key, vars) => translateKorean(key, 'ko', vars),
});

export function KoreanLangProvider({ children }) {
  const [lang, setLangState] = useState(() => detectKoreanLang());

  const setLang = useCallback((next) => {
    if (!KOREAN_LANGS.some((l) => l.id === next)) return;
    setLangState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* noop */ }
  }, []);

  // 문서 언어·자동번역 차단 — 우리가 정식 번역을 보여 주므로 브라우저가 다시 번역하지 않게 한다.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('translate', 'no');
  }, [lang]);

  const t = useCallback((key, vars) => translateKorean(key, lang, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useKLang() {
  return useContext(LangContext);
}

/**
 * KoreanLangPicker — 상단 6개국어 선택기
 *   🇰🇷 한국어 / 🇺🇸 English / 🇯🇵 日本語 / 🇻🇳 Tiếng Việt / 🇮🇩 Bahasa Indonesia / 🇨🇳 中文
 *
 * tone: 'dark' (어두운 배경 위) | 'light' (흰 배경 위)
 */
export function KoreanLangPicker({ tone = 'light', compact = false, className = '', align = 'right' }) {
  const { lang, setLang } = useKLang();
  const [open, setOpen] = useState(false);
  const current = KOREAN_LANGS.find((l) => l.id === lang) || KOREAN_LANGS[0];

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [open]);

  const dark = tone === 'dark';

  return (
    <div className={cn('relative inline-block text-left', className)} translate="no" data-testid="korean-lang-picker">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid="korean-lang-button"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition',
          dark ? 'border-white/35 bg-white/10 text-white hover:bg-white/20' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
        )}
      >
        <Globe2 className="h-3.5 w-3.5" />
        <span>{current.flag}</span>
        <span>{compact ? current.short : current.label}</span>
        <ChevronDown className={cn('h-3.5 w-3.5 transition', open ? 'rotate-180' : '')} />
      </button>

      {open ? (
        <>
          <button type="button" aria-label="close" tabIndex={-1} onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default" />
          <ul
            role="listbox"
            data-testid="korean-lang-menu"
            className={cn(
              'absolute z-50 mt-1 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl',
              align === 'right' ? 'right-0' : 'left-0',
            )}
          >
            {KOREAN_LANGS.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={l.id === lang}
                  data-testid={`korean-lang-option-${l.id}`}
                  onClick={() => { setLang(l.id); setOpen(false); }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition',
                    l.id === lang ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100',
                  )}
                >
                  <span className="text-base">{l.flag}</span>
                  <span className="flex-1">{l.label}</span>
                  <span className={cn('text-[10px] font-bold tracking-wider', l.id === lang ? 'text-white/70' : 'text-slate-400')}>{l.short}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

export default KoreanLangProvider;
