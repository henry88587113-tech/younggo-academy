/**
 * GameStageShell.jsx — 플레이온 모든 학습게임 공통 고퀄리티·고가독성 게임창.
 *
 *  · html[data-game-theme="A|B|C"] 로 토큰이 바뀌고(src/game-ui.css), 이 컴포넌트는 그 토큰을 쓴다.
 *    기본값 A 클린 화이트 — 2026-12-16 성헌님 승인.
 *  · 상단 바(뒤로가기 · 아이콘 · 제목 · 점수/콤보/타이머 배지 · 진행률 바)
 *    + 본문(문항 카드 / 보기 2×2 / 피드백 배너) + 하단 바.
 *  · 함께 내보내는 조각:
 *      GameOptionButton   — 보기 카드(번호 배지 · 정답/오답/선택 상태 · 태그)
 *      GameQuestionCard   — 문항 카드(유형 칩 + 큰 문제)
 *      GameFeedbackBanner — 정답/오답 피드백 배너
 *      GameStageButton    — 테마 버튼
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Trophy, Clock } from 'lucide-react';
import { useGameUiTheme } from '@/lib/gameUiTheme';
import BgmToggle from '@/components/public/BgmToggle';

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function GameStageButton({ children, variant = 'default', size, block, className = '', ...rest }) {
  const cls = [
    'gbtn',
    variant === 'primary' ? 'is-primary' : '',
    variant === 'danger' ? 'is-danger' : '',
    variant === 'success' ? 'is-success' : '',
    size === 'lg' ? 'is-lg' : '',
    block ? 'is-block' : '',
    className,
  ].filter(Boolean).join(' ');
  return <button type="button" className={cls} {...rest}>{children}</button>;
}

export function GameQuestionCard({ chip, chips, children, className = '', style }) {
  return (
    <div className={`gq-card ${className}`} style={style}>
      {(chip || (chips && chips.length > 0)) && (
        <div className="gq-chip-row">
          {chip ? <span className="gq-chip">{chip}</span> : null}
          {(chips || []).map((c, i) => (
            <span key={i} className={`gq-chip ${c.plain ? 'is-plain' : ''}`}>{c.label ?? c}</span>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

export function GameFeedbackBanner({ type = 'info', title, desc, icon, children, testId }) {
  const tone = type === 'success' ? 'is-success' : type === 'danger' ? 'is-danger' : 'is-info';
  return (
    <div className={`gfb ${tone}`} role="status" aria-live="polite" data-testid={testId || 'game-feedback'}>
      <span className="gfb-icon" aria-hidden="true">{icon || (type === 'success' ? '✓' : type === 'danger' ? '✕' : 'i')}</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        {title && <p className="gfb-title">{title}</p>}
        {desc && <p className="gfb-desc">{desc}</p>}
        {children}
      </div>
    </div>
  );
}

/**
 * 보기 카드 (2×2 큰 버튼).
 *   label    — 보기 글자
 *   index    — 0-based 순서 (A/B/C/D 배지, 시안 B 는 컬러 번호 1~4)
 *   state    — 'idle' | 'selected' | 'correct' | 'wrong' | 'dim'
 *   showTag  — '정답' | '내가 고른 답' | undefined
 */
export function GameOptionButton({
  label, index = 0, state = 'idle', showTag, onClick, disabled, testId, style, className = '',
}) {
  const cls = ['gopt'];
  if (state === 'selected') cls.push('is-selected');
  if (state === 'correct') cls.push('is-correct');
  if (state === 'wrong') cls.push('is-wrong');
  if (state === 'dim') cls.push('is-dim');
  const theme = useGameUiTheme();
  // 시안 A·C 는 알파벳(A·B·C·D), 시안 B 는 1~4 번호
  const badge = theme === 'B' ? String(index + 1) : OPTION_LETTERS[index % OPTION_LETTERS.length];
  return (
    <button
      type="button"
      className={`${cls.join(' ')} ${className}`}
      data-idx={index}
      data-state={state}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      style={style}
    >
      {showTag && <span className="gopt-tag">{showTag}</span>}
      <span className="gopt-badge" aria-hidden="true">{badge}</span>
      <span className="gopt-text">{label}</span>
      {state === 'correct' && <span className="gopt-state" aria-hidden="true">✓</span>}
      {state === 'wrong' && <span className="gopt-state" aria-hidden="true">✕</span>}
    </button>
  );
}

export default function GameStageShell({
  title,
  emoji = '🎮',
  subtitle,
  score,
  combo,
  current = 1,
  total = 1,
  timer,
  timerText,
  timerDangerAt,
  hideProgress = false,
  backTo,
  backLabel,
  onBack,
  feedback,
  children,
  footer,
  narrow,
  embedded,
  showHeader = true,
  bodyClassName = '',
  headerExtra,
  testId = 'game-stage',
}) {
  const theme = useGameUiTheme();
  const safeTotal = Math.max(1, total || 1);
  const progress = Math.max(0, Math.min(100, (Math.min(current, safeTotal) / safeTotal) * 100));
  const urgent = timer !== undefined && timer !== null && timer <= (timerDangerAt ?? 3);

  return (
    <div
      className={`game-stage ${embedded ? 'is-embedded' : ''}`}
      data-game-theme={theme}
      data-testid={testId}
      style={embedded ? undefined : { minHeight: 'auto' }}
    >
      <div className={`game-stage-frame ${narrow ? 'is-narrow' : ''}`}>
        {showHeader && (
          <header className="gsh-head">
            <div className="gsh-head-row">
              <div className="gsh-head-left">
                {onBack ? (
                  <button type="button" className="gsh-back" onClick={onBack} data-testid="game-back">
                    <ArrowLeft size={15} /> {backLabel || '뒤로'}
                  </button>
                ) : backTo ? (
                  <Link to={backTo} className="gsh-back" data-testid="game-back">
                    <ArrowLeft size={15} /> {backLabel || '뒤로'}
                  </Link>
                ) : null}
                <span className="gsh-icon" aria-hidden="true">{emoji}</span>
                <div style={{ minWidth: 0 }}>
                  <h1 className="gsh-title">{title}</h1>
                  <p className="gsh-sub">{subtitle || `${current} / ${safeTotal}`}</p>
                </div>
              </div>
              <div className="gsh-pills">
                <BgmToggle size="sm" />
                {headerExtra}
                {timer !== undefined && timer !== null && (
                  <span className={`gsh-pill ${urgent ? 'is-danger' : 'is-strong'}`} data-testid="game-timer">
                    <Clock size={15} /> {timerText || `${timer}초`}
                  </span>
                )}
                {score !== undefined && (
                  <span className="gsh-pill is-strong" data-testid="game-score">
                    <Trophy size={15} /> {Number(score || 0).toLocaleString()}
                  </span>
                )}
                {combo >= 2 && <span className="gsh-pill">🔥 {combo}콤보</span>}
              </div>
            </div>
            {!hideProgress && (
              <div className="gsh-progress">
                <div
                  className="gsh-progress-track"
                  role="progressbar"
                  aria-valuenow={Math.round(progress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="gsh-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <span className="gsh-progress-label">
                  <b>{Math.min(current, safeTotal)}</b> / {safeTotal}
                </span>
              </div>
            )}
          </header>
        )}

        <div className={`gsh-body ${bodyClassName}`}>
          {feedback}
          {children}
        </div>

        {footer && <footer className="gsh-foot">{footer}</footer>}
      </div>
    </div>
  );
}
