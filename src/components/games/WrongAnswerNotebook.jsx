/**
 * WrongAnswerNotebook.jsx — 틀린 문항 목록(문제 · 내 답 빨강 취소선 · 정답 초록 · 해설).
 * 게임 종료 화면과 #/wrong-notebook(누적 오답노트)·학생 오답노트 화면에서 함께 쓴다.
 */
import React from 'react';
import { X, Check, Lightbulb } from 'lucide-react';
import { normalizeWrongItem, gameTypeLabel } from '@/lib/wrongAnswerNotebook';

function SentenceWithHighlight({ text, answer }) {
  const src = String(text || '');
  const ans = String(answer || '').trim();
  if (!ans) return src;
  const at = src.toLowerCase().indexOf(ans.toLowerCase());
  if (at < 0) return src;
  return (
    <>
      {src.slice(0, at)}
      <span style={{ color: 'var(--g-success-text)', fontWeight: 900 }}>{src.slice(at, at + ans.length)}</span>
      {src.slice(at + ans.length)}
    </>
  );
}

export default function WrongAnswerNotebook({
  items = [], emptyText, showGameType = true, compact = false, emptyHint, onRemove, dueLabels,
}) {
  const norm = (items || []).map((it) => normalizeWrongItem(it)).filter((x) => x && x.prompt);
  if (norm.length === 0) {
    return (
      <div className="gcomp-perfect">
        <div className="big">🎉</div>
        <div className="t">{emptyText || '틀린 문제가 없어요!'}</div>
        {emptyHint ? <div className="s">{emptyHint}</div> : null}
      </div>
    );
  }
  return (
    <div className="wrn-list" data-testid="wrong-answer-notebook">
      {norm.map((it, i) => (
        <article className="wrn-item" key={`${it.prompt}-${i}`} data-testid="wrong-note-item">
          <div className="wrn-head">
            <span className="wrn-no">Q{i + 1}</span>
            {showGameType && it.gameType ? (
              <span className="gq-chip is-plain">{gameTypeLabel(it.gameType)}</span>
            ) : null}
            {it.wrongCount > 1 ? <span className="gq-chip is-plain">{it.wrongCount}번 틀림</span> : null}
            {dueLabels && dueLabels[it.key] ? (
              <span className="gq-chip is-plain" data-testid="wrong-note-due">🗓 {dueLabels[it.key]}</span>
            ) : null}
            {it.emoji ? <span aria-hidden="true">{it.emoji}</span> : null}
            {onRemove ? (
              <button
                type="button"
                onClick={() => onRemove(it.raw || it)}
                title="이 오답 지우기"
                aria-label="이 오답 지우기"
                data-testid="wrong-note-remove"
                style={{
                  marginLeft: 'auto', width: 26, height: 26, borderRadius: 8,
                  border: '1px solid var(--g-border)', background: 'var(--g-panel)',
                  color: 'var(--g-danger-text)', cursor: 'pointer', fontSize: 13, lineHeight: 1,
                }}
              >
                ✕
              </button>
            ) : null}
          </div>
          <p className="wrn-prompt">{it.prompt}</p>
          <div className="wrn-answers">
            <div className="wrn-ans my" data-testid="wrong-note-my-answer">
              <span className="k">내 답</span>
              <X size={14} aria-hidden="true" />
              <span className="v">{it.userAnswer}</span>
            </div>
            <div className="wrn-ans correct" data-testid="wrong-note-correct-answer">
              <span className="k">정답</span>
              <Check size={14} aria-hidden="true" />
              <span className="v">{it.correct}</span>
            </div>
          </div>
          {it.explanation ? (
            <p className="wrn-exp" data-testid="wrong-note-explanation">
              <Lightbulb size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4, color: 'var(--g-warn-text)' }} />
              <SentenceWithHighlight text={it.explanation} answer={it.correct} />
            </p>
          ) : null}
          {!compact && it.image ? (
            <img
              src={it.image}
              alt="문제 그림"
              style={{ marginTop: 8, maxHeight: 160, borderRadius: 10, border: '1px solid var(--g-border)' }}
            />
          ) : null}
        </article>
      ))}
    </div>
  );
}
