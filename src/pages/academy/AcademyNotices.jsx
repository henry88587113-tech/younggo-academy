import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { isFirestore, refreshCollections } from '@/api/firestoreDb';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { copyText } from '@/lib/parentReport';
import { useLiveRefresh } from '@/lib/useLiveRefresh';
import { buildAcademyManifest } from '@/lib/pwaInstall';
import {
  ArrowLeft,
  Megaphone,
  Pin,
  Bell,
  BellRing,
  Copy,
  Pencil,
  Trash2,
  Loader2,
  CheckCircle2,
  Info,
  ExternalLink,
  Plus,
  X,
} from 'lucide-react';
import {
  ACADEMY_NOTICE_COLLECTION,
  NOTICE_CATEGORIES,
  noticeCategory,
  sortNotices,
  filterNoticesForAcademy,
  noticeTimeLabel,
  noticePermission,
  noticePushSupported,
  iosPushNeedsHomeScreen,
  requestNoticePermission,
  showAcademyNotification,
  buildNoticeShareMessage,
  IOS_PUSH_NOTE,
  NOTICE_PUSH_LIMIT_NOTE,
  academyHomeUrl,
} from '@/lib/academyNotice';

const EMPTY_FORM = { id: null, category: 'normal', pinned: false, title: '', body: '' };

/**
 * AcademyNotices — 원장 화면 [📢 공지·알림] (#/academy/notices · 0원)
 *
 *  1. 긴급 / 일반 / 휴원·보강 / 행사 공지를 쓰고, 상단 고정(pin)할 수 있다.
 *     → 모든 공지는 academy_id 로만 저장·조회한다 (다른 학원 공지와 절대 섞이지 않음).
 *  2. [카톡·문자 공지 복사] → 학부모·학생에게 보낼 문구를 클립보드에 복사 (유료 알림톡 0원).
 *  3. [앱 알림 보내기] → 브라우저 Notification(서비스워커 showNotification)으로 이 기기에 바로 알림.
 *     → 학생·학부모는 학원 홈(#/a/<학원코드>)의 [🔔 공지 알림 받기]를 누르면 새 공지를 알림으로 받는다.
 *     → 아이폰은 홈 화면에 앱을 추가한 뒤 알림을 허용해야 푸시를 받을 수 있다.
 *  4. 모든 화면 문구는 useKLang().t() 로 6개국어(ko·en·ja·vi·id·zh) 번역한다.
 */
export default function AcademyNotices() {
  const { academy, academy_id, academy_name, academy_code, logo_url, primary_color } = useCurrentAcademy();
  const { t } = useKLang();
  const { toast } = useToast();

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [perm, setPerm] = useState(() => noticePermission());
  const [pushBusyId, setPushBusyId] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!academy_id) {
        setNotices([]);
        setLoading(false);
        return;
      }
      try {
        if (!silent && isFirestore()) await refreshCollections([ACADEMY_NOTICE_COLLECTION]);
        const rows = await base44.entities.AcademyNotice.filter({ academy_id }, '-created_date', 100);
        // 서버 조회 결과라도 academy_id 가 같은 공지만 정확히 거른다.
        setNotices(sortNotices(filterNoticesForAcademy(rows, academy_id)));
      } catch (e) {
        setNotices([]);
      } finally {
        setLoading(false);
      }
    },
    [academy_id],
  );

  useEffect(() => {
    load();
  }, [load]);

  useLiveRefresh(load, {
    collections: [ACADEMY_NOTICE_COLLECTION],
    intervalMs: 20000,
    enabled: !!academy_id,
  });

  const resetForm = () => setForm(EMPTY_FORM);

  const startEdit = (n) => {
    setForm({
      id: n.id,
      category: noticeCategory(n.category).key,
      pinned: !!n.pinned,
      title: n.title || '',
      body: n.body || '',
    });
    if (typeof document !== 'undefined') {
      document.getElementById('notice-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const saveNotice = async () => {
    if (saving) return;
    const title = form.title.trim();
    if (!title) {
      toast({ variant: 'destructive', title: t('공지 제목을 입력해 주세요.') });
      return;
    }
    if (!academy_id) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const payload = {
        academy_id,
        academy_code: academy_code || '',
        category: form.category,
        pinned: !!form.pinned,
        title,
        body: form.body.trim(),
      };
      if (form.id) {
        const updated = await base44.entities.AcademyNotice.update(form.id, { ...payload, updated_at: nowIso });
        setNotices((prev) => sortNotices(prev.map((n) => (n.id === form.id ? { ...n, ...payload, ...updated } : n))));
        toast({ title: t('공지를 수정했습니다.') });
      } else {
        const created = await base44.entities.AcademyNotice.create({ ...payload, created_at: nowIso });
        setNotices((prev) => sortNotices([...prev, created]));
        toast({
          title: form.pinned ? t('상단 고정 공지를 등록했습니다.') : t('공지를 등록했습니다.'),
          description: t('학원 홈페이지 맨 위 [📢 학원 공지사항]에 바로 보입니다.'),
        });
      }
      resetForm();
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || t('공지 저장에 실패했습니다.') });
    }
    setSaving(false);
  };

  const deleteNotice = async (n) => {
    if (typeof window !== 'undefined' && !window.confirm(t('{title} 공지를 삭제할까요?', { title: n.title }))) return;
    try {
      await base44.entities.AcademyNotice.delete(n.id);
      setNotices((prev) => prev.filter((x) => x.id !== n.id));
      if (form.id === n.id) resetForm();
      toast({ title: t('공지를 삭제했습니다.') });
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || t('공지 삭제에 실패했습니다.') });
    }
  };

  const togglePin = async (n) => {
    const next = !n.pinned;
    try {
      const updated = await base44.entities.AcademyNotice.update(n.id, { pinned: next });
      setNotices((prev) => sortNotices(prev.map((x) => (x.id === n.id ? { ...x, ...updated, pinned: next } : x))));
      toast({ title: next ? t('상단에 고정했습니다.') : t('상단 고정을 해제했습니다.') });
    } catch (e) {
      toast({ variant: 'destructive', title: e?.message || t('고정 변경에 실패했습니다.') });
    }
  };

  const copyNotice = async (n) => {
    const text = buildNoticeShareMessage({ academyName: academy_name, academyCode: academy_code, notice: n, t });
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(n.id);
      setTimeout(() => setCopiedId(''), 2000);
      toast({
        title: t('카톡·문자에 붙여넣을 공지 문구를 복사했어요.'),
        description: t('학부모·학생 단체방에 그대로 붙여넣어 주세요. (알림톡 비용 0원)'),
      });
    } else {
      toast({ variant: 'destructive', title: t('복사하지 못했습니다. 다시 눌러 주세요.') });
    }
  };

  const enablePush = async () => {
    if (!noticePushSupported()) {
      toast({
        title: iosPushNeedsHomeScreen() ? t('아이폰은 홈 화면 앱에서 알림을 켤 수 있어요') : t('이 브라우저는 알림을 지원하지 않아요'),
        description: iosPushNeedsHomeScreen() ? t(IOS_PUSH_NOTE) : undefined,
      });
      return;
    }
    if (iosPushNeedsHomeScreen()) {
      toast({ title: t('아이폰은 홈 화면에 앱을 추가한 뒤 알림을 허용해야 푸시를 받을 수 있어요'), description: t(IOS_PUSH_NOTE) });
      return;
    }
    const res = await requestNoticePermission();
    setPerm(res);
    if (res === 'granted') {
      toast({ title: t('알림이 켜졌어요.'), description: t('이제 공지를 알림으로 보낼 수 있어요.') });
    } else if (res === 'denied') {
      toast({ variant: 'destructive', title: t('알림이 차단되어 있어요.'), description: t('주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 허용으로 바꿔 주세요.') });
    } else if (res === 'default') {
      toast({ title: t('알림 권한을 허용해야 보낼 수 있어요.') });
    }
  };

  const sendPush = async (n) => {
    if (pushBusyId) return;
    if (!noticePushSupported()) {
      toast({
        title: iosPushNeedsHomeScreen() ? t('아이폰은 홈 화면 앱에서 알림을 켤 수 있어요') : t('이 브라우저는 알림을 지원하지 않아요'),
        description: iosPushNeedsHomeScreen() ? t(IOS_PUSH_NOTE) : undefined,
      });
      return;
    }
    if (iosPushNeedsHomeScreen()) {
      toast({ title: t('아이폰은 홈 화면에 앱을 추가한 뒤 알림을 허용해야 푸시를 받을 수 있어요'), description: t(IOS_PUSH_NOTE) });
      return;
    }
    setPushBusyId(n.id);
    const res = await requestNoticePermission();
    setPerm(res);
    if (res === 'granted') {
      const cat = noticeCategory(n.category);
      const manifest = buildAcademyManifest({
        academyName: academy_name,
        academyCode: academy_code,
        logoUrl: logo_url || academy?.logo_url,
        primaryColor: primary_color || academy?.primary_color,
      });
      const ok = await showAcademyNotification({
        title: t('📢 [{name}] {category} 공지', { name: academy_name || t('학원'), category: t(cat.label) }),
        body: `${n.title}${n.body ? `\n${String(n.body).slice(0, 120)}` : ''}`,
        url: academyHomeUrl(academy_code),
        icon: logo_url || manifest.icons?.[0]?.src || undefined,
        tag: `academy-notice-${n.id}`,
      });
      if (ok) {
        const at = new Date().toISOString();
        try {
          await base44.entities.AcademyNotice.update(n.id, { notified_at: at });
          setNotices((prev) => prev.map((x) => (x.id === n.id ? { ...x, notified_at: at } : x)));
        } catch (e) {
          /* 알림 발송 기록은 실패해도 알림 자체는 이미 떴다 */
        }
        toast({ title: t('이 기기로 공지 알림을 보냈어요.'), description: t(NOTICE_PUSH_LIMIT_NOTE) });
      } else {
        toast({ variant: 'destructive', title: t('알림을 띄우지 못했습니다.'), description: t('브라우저 알림 설정을 확인해 주세요.') });
      }
    } else if (res === 'denied') {
      toast({ variant: 'destructive', title: t('알림이 차단되어 있어요.'), description: t('주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 허용으로 바꿔 주세요.') });
    } else if (res === 'default') {
      toast({ title: t('알림 권한이 필요해요.'), description: t('알림을 허용하면 공지를 알림으로 보낼 수 있어요.') });
    } else {
      toast({ variant: 'destructive', title: t('이 브라우저는 알림을 지원하지 않아요.') });
    }
    setPushBusyId('');
  };

  const permLabel =
    perm === 'granted'
      ? t('켜짐')
      : perm === 'denied'
        ? t('차단됨')
        : perm === 'unsupported'
          ? t('지원 안 함')
          : t('꺼짐');
  const homeUrl = academyHomeUrl(academy_code);

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="academy-notices-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/academy/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="mt-2 flex flex-wrap items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            📢 {t('공지·알림')}
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">{t('원장·관리자')}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{t('0원')}</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            {t('학원 공지를 쓰면 우리 학원 홈페이지(#/a/{code}) 맨 위 📢 학원 공지사항에 바로 보여요. 이 학원 공지사항만 따로 저장되어 다른 학원에는 절대 보이지 않아요.', { code: academy_code || t('학원 코드') })}
          </p>
        </div>
        <div>
          {homeUrl ? (
            <a
              href={homeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
            >
              {t('{name} 홈페이지 보기', { name: academy_name || t('학원') })} <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>
      </div>

      {/* 알림 동작 안내 (솔직한 한계 포함) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-800">
            <Bell className="h-4 w-4 text-indigo-500" /> {t('공지 알림 상태')}
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                perm === 'granted' ? 'bg-emerald-50 text-emerald-700' : perm === 'denied' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'
              }`}
              data-testid="notice-push-perm"
            >
              {permLabel}
            </span>
          </p>
          {perm !== 'granted' ? (
            <Button size="sm" variant="outline" onClick={enablePush} data-testid="notice-enable-push">
              <Bell className="mr-1.5 h-3.5 w-3.5" /> {t('이 기기 알림 허용')}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> {t('이 기기에서 알림을 보낼 수 있어요')}
            </span>
          )}
        </div>
        <ul className="mt-2 space-y-1 text-[11.5px] leading-relaxed text-slate-500">
          <li>· {t('학생·학부모는 학원 홈의 [🔔 공지 알림 받기]를 누르면 새 공지를 알림으로 받아요.')}</li>
          <li>· <b className="text-slate-700">{t(IOS_PUSH_NOTE)}</b></li>
          <li className="flex items-start gap-1">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{t(NOTICE_PUSH_LIMIT_NOTE)}</span>
          </li>
        </ul>
      </div>

      {/* 공지 작성 / 수정 */}
      <div id="notice-form" className="rounded-2xl border border-slate-200 bg-white p-5" data-testid="notice-form">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-900">
            {form.id ? <Pencil className="h-4 w-4 text-indigo-500" /> : <Plus className="h-4 w-4 text-indigo-500" />}
            {form.id ? t('공지 수정') : t('새 공지 쓰기')}
          </h2>
          {form.id ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-500 hover:text-slate-800"
              data-testid="notice-form-cancel"
            >
              <X className="h-3.5 w-3.5" /> {t('수정 취소')}
            </button>
          ) : null}
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <Label className="text-[12px] font-semibold text-slate-700">{t('분류')}</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5" data-testid="notice-form-categories">
              {NOTICE_CATEGORIES.map((c) => {
                const active = form.category === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setForm((f) => ({ ...f, category: c.key }))}
                    data-testid={`notice-form-category-${c.key}`}
                    className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors"
                    style={
                      active
                        ? { backgroundColor: c.color, borderColor: c.color, color: '#FFFFFF' }
                        : { backgroundColor: c.bg, borderColor: c.border, color: c.color }
                    }
                  >
                    {c.emoji} {t(c.label)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="notice-title" className="text-[12px] font-semibold text-slate-700">{t('제목')}</Label>
            <Input
              id="notice-title"
              data-testid="notice-form-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t('예) 내일(수) 폭설로 오후 수업 휴원합니다')}
              maxLength={80}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="notice-body" className="text-[12px] font-semibold text-slate-700">{t('내용')}</Label>
            <Textarea
              id="notice-body"
              data-testid="notice-form-body"
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              placeholder={t('학부모·학생에게 전할 내용을 편하게 적어 주세요. (줄바꿈 그대로 보여요)')}
              rows={4}
              maxLength={2000}
              className="mt-1"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-pressed={!!form.pinned}
              onClick={() => setForm((f) => ({ ...f, pinned: !f.pinned }))}
              data-testid="notice-form-pin"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                form.pinned
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Pin className="h-3.5 w-3.5" /> {t('상단 고정')} {form.pinned ? 'ON' : 'OFF'}
            </button>
            <div className="flex items-center gap-2">
              {form.id ? (
                <Button variant="outline" onClick={resetForm}>
                  {t('취소')}
                </Button>
              ) : null}
              <Button onClick={saveNotice} disabled={saving} data-testid="notice-form-save">
                {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Megaphone className="mr-1.5 h-4 w-4" />}
                {form.id ? t('수정 저장') : t('공지 등록')}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 공지 목록 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-900">
            <Megaphone className="h-4 w-4 text-rose-500" /> {t('등록된 공지')}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600" data-testid="notice-count">
              {t('{n}개', { n: notices.length })}
            </span>
          </h2>
          <p className="text-[11px] text-slate-400">{t('상단 고정 📌 먼저, 그다음 최신순으로 보여요.')}</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
          </div>
        ) : notices.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 py-8 text-center text-[12.5px] text-slate-400" data-testid="notice-empty">
            {t('아직 등록된 공지가 없어요. 위에서 첫 공지를 써 보세요!')}
          </p>
        ) : (
          <ul className="mt-4 space-y-3" data-testid="notice-list">
            {notices.map((n) => {
              const cat = noticeCategory(n.category);
              return (
                <li
                  key={n.id}
                  data-testid="notice-card"
                  data-notice-id={n.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                      style={{ backgroundColor: cat.bg, color: cat.color, border: `1px solid ${cat.border}` }}
                    >
                      {cat.emoji} {t(cat.label)}
                    </span>
                    {n.pinned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-[10.5px] font-bold text-white">
                        <Pin className="h-3 w-3" /> {t('상단 고정')}
                      </span>
                    ) : null}
                    {n.notified_at ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{t('알림 보냄')}</span>
                    ) : null}
                    <span className="ml-auto text-[10.5px] tabular-nums text-slate-400">{noticeTimeLabel(n)}</span>
                  </div>

                  <h3 className="mt-1.5 break-words text-[15px] font-bold leading-snug text-slate-900" data-testid="notice-card-title">
                    {n.title}
                  </h3>
                  {n.body ? (
                    <p className="mt-1 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-slate-600" data-testid="notice-card-body">
                      {n.body}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => copyNotice(n)} data-testid={`notice-copy-${n.id}`} className="h-8 text-[11.5px]">
                      {copiedId === n.id ? <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                      {copiedId === n.id ? t('복사됨') : t('카톡·문자 공지 복사')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => sendPush(n)}
                      disabled={pushBusyId === n.id}
                      data-testid={`notice-push-${n.id}`}
                      className="h-8 text-[11.5px]"
                    >
                      {pushBusyId === n.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <BellRing className="mr-1 h-3.5 w-3.5" />}
                      {t('앱 알림 보내기')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => togglePin(n)} data-testid={`notice-pin-${n.id}`} className="h-8 text-[11.5px]">
                      <Pin className="mr-1 h-3.5 w-3.5" /> {n.pinned ? t('고정 해제') : t('상단 고정')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => startEdit(n)} data-testid={`notice-edit-${n.id}`} className="h-8 text-[11.5px]">
                      <Pencil className="mr-1 h-3.5 w-3.5" /> {t('수정')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteNotice(n)}
                      data-testid={`notice-delete-${n.id}`}
                      className="h-8 text-[11.5px] text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" /> {t('삭제')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
