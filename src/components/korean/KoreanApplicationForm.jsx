import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Clock, Loader2, MessageCircle, Send, UserRound, Mail, Phone, Globe2, Users,
} from 'lucide-react';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import { KOREAN_DOMAINS } from '@/data/koreanLevelTest.js';
import { loadEnrollment } from '@/lib/koreanStudy.js';
import { loadLearner } from '@/lib/koreanCourse.js';
import { KOREAN_RECRUIT, KOREAN_RECRUIT_CLASS_IDS, isRecruitOpen, validateApplication } from '@/data/koreanRecruit2027.js';
import { korean_applySubmit } from '@/lib/koreanRecruit.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanApplicationForm — 2027년 1년 과정 수강 신청서
 *
 * 흐름
 *   3분 입학진단 결과 → 이 신청서(배정된 반이 미리 선택됨) → 제출 → 신청번호 안내
 *   진단을 이미 본 학생·바로 신청하는 학생은 ?apply=1 로 이 화면부터 연다.
 *
 * 필수 항목 (성헌님 지시)
 *   이름 · 국적 · 전화번호 · 왓츠앱 닉네임/번호(채팅 연결) · 이메일 · 성별
 * 자동 기록
 *   레벨테스트 반 · 5영역 점수 · 초급/중급 점수 · 신청 일시
 *
 * 저장은 서버 함수(korean_apply)가 Firestore KoreanApplication 에 한다.
 * 신청서에는 개인정보가 있으므로 완료 화면에서도 다시 보여 주지 않는다(신청번호·반만).
 */
const EMPTY = {
  name: '', nationality: '', phone: '', whatsapp: '', email: '', gender: '',
};

export default function KoreanApplicationForm({
  academyCode = 'koreanclick',
  academyName = '코리언클릭 국제교육원',
  accent = '#B4232A',
  soft = '#FFF5F2',
  logoUrl = '',
  initialLevel = 'beginner',
  testResult = null,
  onBack,
}) {
  const { t } = useKLang();
  const [form, setForm] = useState(EMPTY);
  const [classId, setClassId] = useState(KOREAN_RECRUIT_CLASS_IDS.includes(initialLevel) ? initialLevel : 'beginner');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState(null);
  const open = isRecruitOpen();

  /* 진단을 이미 본 학생이면 이름·국적·반·5영역 점수를 그대로 채워 둔다 */
  const saved = useMemo(() => {
    const enrollment = loadEnrollment(academyCode);
    const learner = loadLearner();
    return { enrollment, learner };
  }, [academyCode]);

  /* 레벨테스트 없이 바로 온 경우 이전에 남아 있던 저장값·데모 값을 채우지 않고 빈 상태로 시작한다.
     방금 본 입학진단 결과(testResult)가 있을 때만 그 결과를 반영한다. */
  const result = testResult || null;

  useEffect(() => {
    if (!testResult) {
      setForm(EMPTY);
      setClassId('beginner');
      return;
    }
    const e = testResult.enrollment || saved.enrollment;
    setForm((prev) => ({
      ...prev,
      name: prev.name || e?.name || '',
      nationality: prev.nationality || e?.nationality || '',
    }));
    if (KOREAN_RECRUIT_CLASS_IDS.includes(testResult.level)) setClassId(testResult.level);
  }, [saved.enrollment, testResult]);

  const classInfo = KOREAN_RECRUIT.classes[classId];
  const domainLabels = useMemo(() => {
    const map = {};
    for (const d of KOREAN_DOMAINS) map[d.id] = d.label;
    return map;
  }, []);

  function set(field) {
    return (e) => {
      const value = e?.target ? e.target.value : e;
      setForm((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));
      setServerError('');
    };
  }

  async function submit(e) {
    e?.preventDefault?.();
    if (busy) return;
    const checked = validateApplication({ ...form, class_id: classId });
    setErrors(checked.errors);
    if (!checked.ok) return;

    setBusy(true);
    setServerError('');
    const res = await korean_applySubmit({
      academy_code: academyCode,
      ...form,
      class_id: classId,
      level_score: result?.score || 0,
      domains: result?.domains || {},
      part_a: result?.partA || null,
      part_b: result?.partB || null,
      source: testResult ? 'test' : 'direct',
    });
    setBusy(false);
    if (res?.success) {
      setDone(res.data || { application_no: '', class_label: classInfo.label, class_time: classInfo.time_label });
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setServerError(res?.error_message || t('신청서를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
  }

  /* ───────── 제출 완료 ───────── */
  if (done) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6" data-testid="korean-apply-done">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="p-6 text-center text-white sm:p-9" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
            <CheckCircle2 className="mx-auto h-10 w-10" />
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{t('2027 수강 신청이 접수되었습니다')}</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/85">
              {t('원장님이 확인한 뒤 왓츠앱·이메일로 수업 안내를 보내 드립니다.')}
            </p>
          </div>
          <div className="space-y-4 p-6 sm:p-8">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 px-4 py-3">
                <p className="text-[11px] font-bold text-slate-400">{t('신청번호')}</p>
                <p className="mt-1 text-base font-bold text-slate-900" data-testid="korean-apply-no">{done.application_no || '-'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 px-4 py-3">
                <p className="text-[11px] font-bold text-slate-400">{t('배정 반')}</p>
                <p className="mt-1 text-base font-bold text-slate-900" data-testid="korean-apply-class">{done.class_label || classInfo.label}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 px-4 py-3">
                <p className="text-[11px] font-bold text-slate-400">{t('수업 시간')}</p>
                <p className="mt-1 text-base font-bold text-slate-900">{done.class_time || `${KOREAN_RECRUIT.day} ${classInfo.time_label}`}</p>
              </div>
            </div>

            {/* 신청 직후 할 일 — ① 앱 설치(전원 필수) ② 30초 자기소개(Before) 영상 */}
            <div className="rounded-2xl border-2 p-4 sm:p-5" style={{ borderColor: `${accent}33`, backgroundColor: soft }}>
              <p className="text-base font-bold text-slate-900">{t('신청은 끝났습니다. 이제 두 가지만 해 주세요.')}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white" data-testid="korean-apply-install-required">
                <AlertCircle className="h-3.5 w-3.5" /> {t('참여자 전원 앱 설치 필수')}
              </p>

              <div className="mt-3 space-y-2.5">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ backgroundColor: accent }}>1</span>
                    {t('앱 설치하기')}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{t('수업·예습·게임·학생증이 모두 앱에서 열립니다. 설치하지 않으면 수업에 참여할 수 없습니다.')}</p>
                  <div className="mt-2" data-testid="korean-apply-install">
                    <AcademyAppInstall academyName={academyName} academyCode={academyCode} logoUrl={logoUrl} primaryColor={accent} variant="button" />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ backgroundColor: accent }}>2</span>
                    {t('첫 수업 전 30초 자기소개(Before) 영상 올리기')}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{t('신청서 제출과는 별개입니다. 앱에서 30초 자기소개를 찍어 올려 주세요. 1년 뒤 성장을 비교하는 자료가 됩니다.')}</p>
                  <Link
                    to={`/a/${academyCode}/korean?tab=speak`}
                    data-testid="korean-apply-video"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-xl px-5 py-3 text-sm font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {t('30초 자기소개 영상 올리기')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <Link
                to={`/a/${academyCode}/korean`}
                data-testid="korean-apply-hub"
                className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-600 underline underline-offset-2"
              >
                {t('내 학습 화면 열기')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {t('신청번호를 저장해 두시면 문의할 때 빠릅니다. 접수 확인은 원장님 화면의 신청자 목록에서도 볼 수 있습니다.')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ───────── 신청서 ───────── */
  const inputClass = 'mt-1.5 w-full rounded-xl border-2 px-4 py-3 text-base outline-none focus:border-slate-600';
  const fieldClass = (field) => cn(inputClass, errors[field] ? 'border-rose-400' : 'border-slate-300');

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6" data-testid="korean-apply-form">
      <button
        type="button"
        onClick={() => onBack?.()}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 underline-offset-2 hover:underline"
        data-testid="korean-apply-back"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> {t('모집공고로 돌아가기')}
      </button>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="p-6 text-white sm:p-8" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/70">{t('2027년 1년 과정 · 수강 신청서')}</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{t(academyName)}</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/85">
            {t('매주 목요일 1시간 · 초급반 20:00~21:00 / 중급반 21:00~22:00 (KST) · 반별 정원 20명')}
          </p>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          {!open ? (
            <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700" data-testid="korean-apply-closed">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {t('2027년 모집 기간(2026. 12. 17. ~ 2027. 1. 2.)이 아닙니다. 다음 모집 안내를 기다려 주세요.')}
            </p>
          ) : null}

          {/* 반 선택 — 진단 결과로 미리 선택된다 */}
          <div>
            <p className="inline-flex items-center gap-1.5 text-base font-bold text-slate-800">
              <Users className="h-4 w-4" /> {t('신청할 반')} *
            </p>
            <p className="mt-0.5 text-sm text-slate-500">
              {result ? t('입학진단 결과로 {label}이(가) 선택되어 있습니다. 바꾸려면 눌러 주세요.', { label: t(KOREAN_RECRUIT.classes[result.level]?.label || '초급반') }) : t('레벨테스트를 하지 않았다면 초급반부터 시작하는 것을 권합니다.')}
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {KOREAN_RECRUIT_CLASS_IDS.map((id) => {
                const c = KOREAN_RECRUIT.classes[id];
                const active = classId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setClassId(id)}
                    data-testid={`korean-apply-class-${id}`}
                    data-active={active ? 'true' : 'false'}
                    className={cn('rounded-2xl border-2 p-4 text-left transition', active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:bg-slate-50')}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-bold">{c.emoji} {t(c.period_label)} · {t(c.label)}</span>
                      {active ? <CheckCircle2 className="h-4 w-4" /> : null}
                    </span>
                    <span className={cn('mt-1 flex items-center gap-1 text-[12px]', active ? 'text-white/80' : 'text-slate-500')}>
                      <Clock className="h-3 w-3" /> {t('매주 목요일')} {c.time_label} (KST)
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.class_id ? <p className="mt-1 text-xs font-semibold text-rose-600">{errors.class_id}</p> : null}
          </div>

          {/* 이름 · 국적 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700"><UserRound className="h-4 w-4" /> {t('이름')} *</span>
              <input
                type="text"
                name="name"
                required
                autoComplete="name"
                value={form.name}
                onChange={set('name')}
                placeholder={t('예) Lina')}
                maxLength={20}
                data-testid="korean-apply-name"
                className={fieldClass('name')}
              />
              {errors.name ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.name)}</p> : null}
            </label>
            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700"><Globe2 className="h-4 w-4" /> {t('국적')} *</span>
              <input
                type="text"
                name="nationality"
                required
                value={form.nationality}
                onChange={set('nationality')}
                placeholder={t('예) Vietnam')}
                maxLength={40}
                list="korean-apply-nationality-list"
                data-testid="korean-apply-nationality"
                className={fieldClass('nationality')}
              />
              <datalist id="korean-apply-nationality-list">
                {['Vietnam', 'Indonesia', 'Thailand', 'Philippines', 'India', 'Japan', 'China', 'Brazil', 'Mexico', 'Egypt', 'Tunisia', 'Turkey', 'Russia', 'USA', 'France', 'Myanmar', 'Cambodia', 'Mongolia', 'Uzbekistan', 'Kazakhstan'].map((c) => <option key={c} value={c} />)}
              </datalist>
              {errors.nationality ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.nationality)}</p> : null}
            </label>
          </div>

          {/* 전화 · 왓츠앱 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700"><Phone className="h-4 w-4" /> {t('전화번호')} *</span>
              <input
                type="tel"
                name="phone"
                required
                autoComplete="tel"
                value={form.phone}
                onChange={set('phone')}
                placeholder="+84 90 123 4567"
                maxLength={24}
                inputMode="tel"
                data-testid="korean-apply-phone"
                className={fieldClass('phone')}
              />
              {errors.phone ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.phone)}</p> : null}
            </label>
            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700"><MessageCircle className="h-4 w-4" /> {t('왓츠앱 닉네임 / 번호')} *</span>
              <input
                type="text"
                name="whatsapp"
                required
                autoComplete="off"
                value={form.whatsapp}
                onChange={set('whatsapp')}
                placeholder={t('예) lina.nguyen / +84 90 123 4567')}
                maxLength={40}
                data-testid="korean-apply-whatsapp"
                className={fieldClass('whatsapp')}
              />
              <span className="mt-1 block text-[11px] text-slate-400">{t('수업 안내를 왓츠앱 채팅으로 보내 드립니다.')}</span>
              {errors.whatsapp ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.whatsapp)}</p> : null}
            </label>
          </div>

          {/* 이메일 · 성별 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700"><Mail className="h-4 w-4" /> {t('이메일 주소')} *</span>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={set('email')}
                placeholder="lina@example.com"
                maxLength={80}
                inputMode="email"
                data-testid="korean-apply-email"
                className={fieldClass('email')}
              />
              {errors.email ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.email)}</p> : null}
            </label>
            <div>
              <span className="text-sm font-bold text-slate-700">{t('성별')} *</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2" data-testid="korean-apply-gender">
                {KOREAN_RECRUIT.genders.map((g) => {
                  const active = form.gender === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => set('gender')(g.id)}
                      data-testid={`korean-apply-gender-${g.id}`}
                      data-active={active ? 'true' : 'false'}
                      className={cn('rounded-xl border-2 py-3 text-sm font-bold transition', active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')}
                    >
                      {t(g.label)}
                    </button>
                  );
                })}
              </div>
              {errors.gender ? <p className="mt-1 text-xs font-semibold text-rose-600">{t(errors.gender)}</p> : null}
            </div>
          </div>

          {/* 자동 기록 — 레벨테스트 반·5영역 점수 */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4" data-testid="korean-apply-auto">
            <p className="text-sm font-bold text-slate-700">{t('자동으로 함께 저장됩니다')}</p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600">
              <span>{t('배정 반')}: <b>{result ? t(KOREAN_RECRUIT.classes[result.level]?.label || classInfo.label) : t('진단 전')}</b></span>
              <span>{t('레벨점수')}: <b>{result ? t('{n}점', { n: Math.round(Number(result.score) || 0) }) : '-'}</b></span>
              <span>{t('신청 일시')}: <b>{t('지금')}</b></span>
            </div>
            {result?.domains && Object.keys(result.domains).length ? (
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="korean-apply-domains">
                {KOREAN_DOMAINS.map((d) => {
                  const row = result.domains[d.id];
                  const value = typeof row === 'object' && row !== null ? row.score : row;
                  return (
                    <span key={d.id} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {d.emoji} {t(domainLabels[d.id] || d.label)} {Math.round(Number(value) || 0)}
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>

          {serverError ? (
            <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700" data-testid="korean-apply-error">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {serverError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy || !open}
              data-testid="korean-apply-submit"
              className="inline-flex items-center gap-2 rounded-xl px-7 py-4 text-base font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              {t('2027 수강 신청서 제출하기')}
            </button>
            {!open ? <span className="text-xs font-semibold text-slate-400">{t('모집 기간이 아닙니다')}</span> : null}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t('입력한 정보는 2027년 수업 안내·반 편성 목적으로만 쓰고, 원장님과 본사만 확인합니다.')}
            {' '}{t('30초 자기소개 영상은 신청서에서 받지 않고, 제출 후 앱에서 올립니다.')}
          </p>
        </div>
      </div>
    </form>
  );
}
