import { useState, type ReactNode } from 'react';
import { QUESTION_LABELS } from '../../../shared/strings';
import type { Stats } from '../../../shared/types';

// Shared hover tooltip: positioned next to the pointer, inside the chart's own box.
function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; body: ReactNode } | null>(null);
  const bind = (body: ReactNode) => ({
    onMouseMove: (e: React.MouseEvent<HTMLElement>) => {
      const box = (e.currentTarget.closest('.chart') as HTMLElement).getBoundingClientRect();
      setTip({ x: e.clientX - box.left + 14, y: e.clientY - box.top + 14, body });
    },
    onMouseLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const box = (e.currentTarget.closest('.chart') as HTMLElement).getBoundingClientRect();
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left - box.left + 8, y: r.bottom - box.top + 6, body });
    },
    onBlur: () => setTip(null),
    tabIndex: 0,
  });
  const node = tip ? <div className="tip" style={{ left: tip.x, top: tip.y }} role="tooltip">{tip.body}</div> : null;
  return { bind, node };
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** Where borrowers get stuck: for each loan term, how many understood first time, after help, or needed a person. */
export function ConfusionMap({ stats }: { stats: Stats }) {
  const { bind, node } = useTip();
  const segs = [
    { key: 'firstTry', label: 'Understood first time', cls: 'seg-first' },
    { key: 'afterHelp', label: 'Understood after re-explaining', cls: 'seg-help' },
    { key: 'needsOfficer', label: 'Needed the loan officer', cls: 'seg-officer' },
  ] as const;
  const hardest = [...stats.perQuestion].filter((q) => q.answered > 0)
    .sort((a, b) => (b.afterHelp + b.needsOfficer) / b.answered - (a.afterHelp + a.needsOfficer) / a.answered)[0];

  return (
    <div className="chart">
      <ul className="legend" aria-label="Legend">
        {segs.map((s) => <li key={s.key}><span className={`swatch ${s.cls}`} />{s.label}</li>)}
      </ul>
      <div className="stack-rows">
        {stats.perQuestion.map((q) => (
          <div className="stack-row" key={q.q}>
            <span className="row-label">{QUESTION_LABELS[q.q]}</span>
            <div className="stack" aria-label={`${QUESTION_LABELS[q.q]}: ${q.firstTry} first time, ${q.afterHelp} after help, ${q.needsOfficer} needed officer`}>
              {q.answered === 0 && <span className="stack-empty">No answers yet</span>}
              {segs.map((s) => {
                const n = q[s.key];
                if (!n) return null;
                const w = pct(n, q.answered);
                return (
                  <span key={s.key} className={`seg ${s.cls}`} style={{ flexGrow: n }}
                    {...bind(<><strong>{QUESTION_LABELS[q.q]}</strong><br />{s.label}: {n} of {q.answered} ({w}%)</>)}>
                    {w >= 14 ? `${w}%` : ''}
                  </span>
                );
              })}
            </div>
            <span className="row-n">{q.answered}</span>
          </div>
        ))}
      </div>
      {hardest && hardest.afterHelp + hardest.needsOfficer > 0 && (
        <p className="insight">
          <strong>{QUESTION_LABELS[hardest.q]}</strong> is the term borrowers misunderstand most:{' '}
          {pct(hardest.afterHelp + hardest.needsOfficer, hardest.answered)}% needed it explained again. Consider changing how it is explained at the counter.
        </p>
      )}
      {node}
    </div>
  );
}
