import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, ArrowRight, Crown, Medal, RefreshCw, Target, Gamepad2 } from 'lucide-react';
import SectionBadge from './SectionBadge';
import { academySite_getPublicRanking } from '@/lib/academySite';

const TABS = ['전체', '초등', '중등', '고등'];

function rankIcon(rank) {
  if (rank === 1) return <Crown className="w-4 h-4 text-amber-500" />;
  if (rank === 2) return <Medal className="w-4 h-4 text-slate-400" />;
  if (rank === 3) return <Medal className="w-4 h-4 text-amber-700" />;
  return <span className="text-xs font-bold text-slate-400">{rank}</span>;
}

/**
 * AcademyRankingSection
 * TEMPLATE-01~06 공통 RANKING 섹션.
 * 학원 자체 실시간 TOP 랭킹(전체 / 초등 / 중등 / 고등)을 공개 사이트에 보여 준다.
 * 학생 실명은 서버에서 마스킹되어 내려온다.
 */
export default function AcademyRankingSection({ academy, config, primaryText, secondaryBg, variant = 'light' }) {
  const [tab, setTab] = useState('전체');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const academyCode = academy?.academy_code;

  useEffect(() => {
    if (!config?.show_ranking || !academyCode) return undefined;
    let active = true;
    setLoading(true);
    (async () => {
      const res = await academySite_getPublicRanking(academyCode);
      if (!active) return;
      if (res?.success) {
        setData(res.data);
        setError(null);
      } else if (res?.error_code === 'SITE-022') {
        // 아직 공개 전인 사이트 미리보기 — 오류 대신 빈 상태로 보여 준다.
        setData(null);
        setError(null);
      } else {
        setError(res?.error_message || '랭킹을 불러오지 못했습니다.');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [academyCode, config?.show_ranking]);

  if (!config?.show_ranking) return null;

  const bgCls = variant === 'tinted' ? '' : variant === 'dark' ? 'bg-slate-900 text-white' : 'bg-white';
  const rows = tab === '전체' ? data?.overall || [] : data?.levels?.[tab] || [];
  const updated = data?.updated_at
    ? new Date(data.updated_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <section
      id="academy-ranking"
      className={`py-16 sm:py-20 ${bgCls}`}
      style={variant === 'tinted' ? { backgroundColor: 'var(--academy-secondary)' } : undefined}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <SectionBadge icon={Trophy} label="RANKING" primaryText={primaryText} secondaryBg={secondaryBg} />
          <h2 className={`text-2xl sm:text-3xl font-bold mb-2 ${variant === 'dark' ? 'text-white' : 'text-slate-900'}`}>
            학원 자체 실시간 TOP 랭킹
          </h2>
          <p className={`text-sm ${variant === 'dark' ? 'text-slate-300' : 'text-slate-500'}`}>
            우리 학원 학생들의 게임 학습 점수입니다. 매일 업데이트됩니다.
          </p>
        </div>

        <div className="flex items-center justify-center gap-1.5 mb-4">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                tab === t
                  ? 'text-white border-transparent'
                  : 'bg-white/70 text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
              style={tab === t ? { backgroundColor: 'var(--academy-primary)' } : undefined}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
            <span className="text-[11px] font-semibold text-slate-500">
              {tab === '전체' ? '학원 전체' : `${tab} 반`} TOP 5
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              {loading ? '불러오는 중' : updated ? `${updated} 기준` : '실시간'}
            </span>
          </div>

          {error && <p className="px-4 py-6 text-center text-xs text-rose-500">{error}</p>}

          {!error && !loading && rows.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-slate-400">
              아직 이 탭의 학습 기록이 없습니다. 게임을 플레이하면 랭킹에 바로 반영됩니다.
            </p>
          )}

          {rows.map((row) => (
            <div
              key={`${tab}-${row.rank}-${row.student_name}`}
              className={`flex items-center gap-3 px-4 py-3 border-b border-slate-50 last:border-0 ${
                row.rank <= 3 ? 'bg-amber-50/40' : ''
              }`}
            >
              <div className="w-6 flex justify-center shrink-0">{rankIcon(row.rank)}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 truncate">{row.student_name}</p>
                <p className="text-[11px] text-slate-400 truncate">{row.class_name || '반 미배정'}</p>
              </div>
              <div className="flex items-center gap-3 text-right shrink-0">
                <div className="hidden sm:block">
                  <p className="text-[10px] text-slate-400">참여</p>
                  <p className="text-xs font-semibold text-slate-700">{row.total_plays}회</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">정확도</p>
                  <p className="text-xs font-bold" style={primaryText}>{row.accuracy}%</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">점수</p>
                  <p className="text-sm font-bold text-slate-900">{row.total_score}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Target className="w-3.5 h-3.5" /> 정확도·점수 합산
          </span>
          <span className="inline-flex items-center gap-1">
            <Gamepad2 className="w-3.5 h-3.5" /> 18종 게임 전체 반영
          </span>
          {data?.total_sessions ? <span>누적 {data.total_sessions}회 플레이</span> : null}
        </div>

        {config.show_student_login && (
          <div className="text-center mt-6">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={primaryText}>
              로그인 후 내 랭킹 확인
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
