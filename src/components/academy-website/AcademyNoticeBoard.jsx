import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import { Megaphone, Bell, BellRing, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { useKLang } from '@/lib/koreanI18n.jsx';
import {
  ACADEMY_NOTICE_COLLECTION,
  noticeCategory,
  sortNotices,
  filterNoticesForAcademy,
  noticeTime,
  noticeTimeMs,
  noticeTimeLabel,
  noticePermission,
  noticePushSupported,
  iosPushNeedsHomeScreen,
  requestNoticePermission,
  showAcademyNotification,
  getNoticeSeenAt,
  setNoticeSeenAt,
  setNoticeAlertOn,
  IOS_PUSH_NOTE,
  academyHomeUrl,
} from '@/lib/academyNotice';

const COLLAPSED_COUNT = 3;

/**
 * AcademyNoticeBoard — 학원 공개 홈(#/a/<slug>) 맨 위의 '📢 학원 공지사항' 카드
 *
 *  · 이 학원(academy_id)의 공지만 골라서 보여 준다 — 다른 학원 공지는 절대 섞이지 않는다.
 *  · 상단 고정(pinned) 먼저, 그다음 최신순.
 *  · [🔔 공지 알림 받기] 를 누르면 브라우저 알림을 허용받아 이 기기에서 새 공지를 알림으로 띄운다.
 *    (유료 푸시 서버 없이 0원 — 앱을 열거나 다시 볼 때 새 공지를 확인하는 방식)
 */
export default function AcademyNoticeBoard({ th, academy, academyCode, academyName, logoUrl }) {
  const { t } = useKLang();
  const academyId = academy?.id;
  const accent = th?.accent || '#2563EB';
  const tokens = th?.t || {};
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [perm, setPerm] = useState(() => noticePermission());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const noticesRef = useRef([]);
  noticesRef.current = notices;

  const load = useCallback(
    async ({ refresh = false } = {}) => {
      if (!academyId) {
        setNotices([]);
        setLoading(false);
        return;
      }
      try {
        if (refresh && isFirestore()) await refreshCollections([ACADEMY_NOTICE_COLLECTION]);
        const rows = await base44.entities.AcademyNotice.filter({ academy_id: academyId }, '-created_date', 50);
        // 서버 조회 결과라도 academy_id 가 같은 공지만 정확히 한 번 더 거른다 (누수 방지)
        const mine = sortNotices(filterNoticesForAcademy(rows, academyId));
        setNotices(mine);

        // 알림이 허용된 기기라면, 새로 올라온 공지를 알림으로 띄운다.
        if (noticePermission() === 'granted' && mine.length) {
          const latest = mine.reduce((a, b) => (noticeTimeMs(b) > noticeTimeMs(a) ? b : a), mine[0]);
          const latestIso = noticeTime(latest);
          const seen = getNoticeSeenAt(academyCode);
          if (!seen) {
            if (latestIso) setNoticeSeenAt(academyCode, latestIso);
          } else if (latestIso && noticeTimeMs(latest) > Date.parse(seen)) {
            const fresh = mine.filter((n) => noticeTimeMs(n) > Date.parse(seen));
            const top = sortNotices(fresh)[0] || latest;
            const cat = noticeCategory(top?.category);
            await showAcademyNotification({
              title: t('📢 [{name}] {category} 공지', { name: academyName || t('학원'), category: t(cat.label) }),
              body: top?.title || '',
              url: academyHomeUrl(academyCode),
              icon: logoUrl || undefined,
              tag: `academy-notice-${top?.id || 'new'}`,
            });
            if (latestIso) setNoticeSeenAt(academyCode, latestIso);
          }
        }
      } catch (e) {
        setNotices([]);
      } finally {
        setLoading(false);
      }
    },
    [academyId, academyCode, academyName, logoUrl, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  // 앱으로 다시 돌아왔을 때(화면이 보일 때) 새 공지를 한 번 더 확인한다.
  useEffect(() => {
    const onVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        load({ refresh: true });
      }
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const visible = useMemo(
    () => (expanded ? notices : notices.slice(0, COLLAPSED_COUNT)),
    [notices, expanded],
  );

  const handleBell = async () => {
    if (busy) return;
    setMessage('');
    if (!noticePushSupported()) {
      setMessage(
        iosPushNeedsHomeScreen()
          ? t(IOS_PUSH_NOTE)
          : t('이 브라우저에서는 공지 알림을 지원하지 않아요.'),
      );
      return;
    }
    if (iosPushNeedsHomeScreen()) {
      setMessage(t(IOS_PUSH_NOTE));
      return;
    }
    const cur = noticePermission();
    if (cur === 'denied') {
      setPerm('denied');
      setMessage(t('알림이 차단되어 있어요. 주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 허용으로 바꿔 주세요.'));
      return;
    }
    setBusy(true);
    const res = await requestNoticePermission();
    setPerm(res === 'unsupported' ? 'unsupported' : res);
    if (res === 'granted') {
      setNoticeAlertOn(academyCode, true);
      const latest = noticesRef.current[0] || null;
      if (latest && noticeTime(latest)) setNoticeSeenAt(academyCode, noticeTime(latest));
      await showAcademyNotification({
        title: t('🔔 {name} 공지 알림이 켜졌어요', { name: academyName || t('학원') }),
        body: t('새 공지가 올라오면 이 폰으로 바로 알려드릴게요.'),
        url: academyHomeUrl(academyCode),
        icon: logoUrl || undefined,
        tag: `academy-notice-on-${academyCode || ''}`,
      });
      setMessage(t('공지 알림이 켜졌어요! 새 공지가 올라오면 알려드릴게요.'));
    } else if (res === 'denied') {
      setMessage(t('알림이 차단되어 있어요. 주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 허용으로 바꿔 주세요.'));
    } else if (res === 'default') {
      setMessage(t('알림을 허용하면 새 공지가 올라올 때 바로 알려드려요.'));
    } else {
      setMessage(
        iosPushNeedsHomeScreen()
          ? t(IOS_PUSH_NOTE)
          : t('이 브라우저에서는 공지 알림을 지원하지 않아요.'),
      );
    }
    setBusy(false);
  };

  if (!academy) return null;

  const bellOn = perm === 'granted';
  const ink = tokens.ink || '#0F172A';
  const muted = tokens.muted || '#64748B';
  const borderColor = tokens.border || '#E2E8F0';

  return (
    <section
      id="notices"
      data-testid="academy-notice-board"
      className="relative"
      style={{ backgroundColor: tokens.page || 'transparent' }}
    >
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-8">
        <div
          className="overflow-hidden rounded-2xl border p-4 sm:p-5"
          style={{
            ...(th?.cardStyle || {}),
            borderLeft: `4px solid ${accent}`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: th?.accentSoft || 'rgba(37,99,235,0.1)', color: accent }}
              >
                <Megaphone className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold sm:text-base" style={{ color: ink }}>
                  📢 {t('학원 공지사항')}
                </h2>
                <p className="truncate text-[10.5px] sm:text-[11px]" style={{ color: muted }}>
                  {t('{name}의 새 소식만 모아서 보여드려요.', { name: academyName })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleBell}
              disabled={busy}
              data-testid="academy-notice-bell"
              data-state={perm}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors disabled:opacity-60"
              style={
                bellOn
                  ? { backgroundColor: '#ECFDF5', color: '#047857', border: '1px solid #6EE7B7' }
                  : { backgroundColor: accent, color: th?.accentInk || '#FFFFFF', border: `1px solid ${accent}` }
              }
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : bellOn ? (
                <BellRing className="h-3.5 w-3.5" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              {bellOn ? t('공지 알림 켜짐') : t('🔔 공지 알림 받기')}
            </button>
          </div>

          {message ? (
            <p
              data-testid="academy-notice-status"
              className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11.5px] leading-relaxed text-amber-800"
            >
              {message}
            </p>
          ) : null}

          {loading ? (
            <div className="flex items-center gap-2 py-3 text-[12px] text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('공지 불러오는 중…')}
            </div>
          ) : notices.length === 0 ? (
            <p
              data-testid="academy-notice-empty"
              className="mt-3 rounded-xl border border-dashed px-3 py-3 text-center text-[12px]"
              style={{ color: muted, borderColor }}
            >
              {t('아직 등록된 공지가 없어요.')}
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-2" data-testid="academy-notice-list">
                {visible.map((n) => {
                  const cat = noticeCategory(n.category);
                  return (
                    <li
                      key={n.id}
                      data-testid="academy-notice-item"
                      data-notice-id={n.id}
                      className="rounded-xl border px-3 py-2.5"
                      style={{ borderColor, backgroundColor: 'transparent' }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: cat.bg, color: cat.color, border: `1px solid ${catokens.border}` }}
                        >
                          {cat.emoji} {t(cat.label)}
                        </span>
                        {n.pinned ? (
                          <span className="inline-flex items-center rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            📌 {t('상단 고정')}
                          </span>
                        ) : null}
                        <span className="ml-auto text-[10px] tabular-nums" style={{ color: muted }}>
                          {noticeTimeLabel(n)}
                        </span>
                      </div>
                      <p className="mt-1.5 break-words text-[13.5px] font-bold leading-snug" style={{ color: ink }}>
                        {n.title}
                      </p>
                      {n.body ? (
                        <p
                          className="mt-1 whitespace-pre-line break-words text-[12px] leading-relaxed"
                          style={{ color: muted }}
                        >
                          {n.body}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {notices.length > COLLAPSED_COUNT ? (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  data-testid="academy-notice-more"
                  className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold"
                  style={{ color: accent }}
                >
                  {expanded ? (
                    <>
                      {t('접기')} <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      {t('공지 {n}개 더보기', { n: notices.length - COLLAPSED_COUNT })} <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
