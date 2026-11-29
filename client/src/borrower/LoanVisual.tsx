/*
 * Pictures that explain a loan, shown while SayBack speaks. Every picture is drawn from the borrower's
 * real amounts, so what they see is the actual arithmetic of their loan:
 *   borrow  - a fan of banknotes adding up to the loan amount, and a ribbon of the weeks to repay
 *   fee     - the money bar loses its fee slice before it reaches the hand: borrow - fee = in hand
 *   weekly  - one tile per week; the total grows as the weeks fill
 *   late    - a missed week turns red, and the late fees for 1, 2 and 3 missed weeks grow as bars
 *   cost    - "you get" against "you pay back": the gap is the extra cost, split into interest and fee
 * Every scene is built to fit a 300 px wide phone as well as a full screen.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { ScreenText } from '../../../shared/strings';
import { inr, type DerivedTerms } from '../../../shared/terms';
import type { Gap } from '../../../shared/types';

export type Scene = 'borrow' | 'fee' | 'weekly' | 'late' | 'cost';

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const d = (ms: number) => ({ animationDelay: `${ms}ms` }) as CSSProperties;
const pct = (n: number, of: number) => `${Math.max(0, Math.min(100, (n / of) * 100))}%`;

/** A number that counts up, so the borrower sees the total being built. */
export function CountUp({ to, ms = 1100, delay = 0 }: { to: number; ms?: number; delay?: number }) {
  const [v, setV] = useState(reduced() ? to : 0);
  useEffect(() => {
    if (reduced()) { setV(to); return; }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return <>{inr(v)}</>;
}

/** A sensible note size for the fan: at most 10 notes. */
function noteUnit(principal: number): number {
  for (const u of [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]) if (principal / u <= 10) return u;
  return 100000;
}

/** One banknote, drawn in CSS: coloured paper, a watermark circle, the value. */
function Note({ value, style }: { value: number; style?: CSSProperties }) {
  return (
    <span className="lv-note" style={style}>
      <i className="lv-note-seal">₹</i>
      <b>{new Intl.NumberFormat('en-IN').format(value)}</b>
    </span>
  );
}

function BorrowScene({ terms, u }: { terms: DerivedTerms; u: ScreenText }) {
  const unit = noteUnit(terms.principal);
  const count = Math.max(1, Math.round(terms.principal / unit));
  const weeks = Math.min(terms.weeks, 26);
  return (
    <>
      <div className="lv-hero tone-week"><span className="lv-label">{u.vBorrow}</span><strong className="lv-amount"><CountUp to={terms.principal} /></strong></div>
      <div className="lv-fan" style={{ ['--n' as string]: count }} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => <Note key={i} value={unit} style={{ ...d(i * 80), ['--i' as string]: i }} />)}
      </div>
      <p className="lv-note-cap">{count} × {inr(unit)} · {u.vNotes.replace('{unit}', inr(unit))}</p>
      <div className="lv-ribbon" aria-hidden="true">
        {Array.from({ length: weeks }, (_, i) => <i key={i} style={d(700 + i * 45)}>{weeks <= 16 ? i + 1 : ''}</i>)}
      </div>
      <p className="lv-cap tone-violet">{u.vWeeks.replace('{weeks}', String(terms.weeks))}</p>
    </>
  );
}

function FeeScene({ terms, u, focus }: { terms: DerivedTerms; u: ScreenText; focus: boolean }) {
  const feeW = Math.max(3, (terms.fee / terms.principal) * 100);
  return (
    <>
      <div className="lv-eq" role="img" aria-label={`${inr(terms.principal)} − ${inr(terms.fee)} = ${inr(terms.receive)}`}>
        <span className="lv-eq-box tone-week"><small>{u.vBorrow}</small><strong>{inr(terms.principal)}</strong></span>
        <span className="lv-op">−</span>
        <span className={`lv-eq-box tone-fee cut${focus ? ' pulse' : ''}`} style={d(500)}><small>{u.vFee}</small><strong>{inr(terms.fee)}</strong></span>
        <span className="lv-op">=</span>
        <span className="lv-eq-box tone-get solid" style={d(1100)}><small>{u.vHand}</small><strong><CountUp to={terms.receive} delay={1100} /></strong></span>
      </div>
      <div className="lv-moneybar" aria-hidden="true">
        <span className="lv-mb-get" style={{ width: `${100 - feeW}%` }} />
        <span className="lv-mb-fee" style={{ width: `${feeW}%` }}><em>− {inr(terms.fee)}</em></span>
      </div>
      <div className="lv-bar-scale" aria-hidden="true"><span>₹0</span><span>{inr(terms.principal)}</span></div>
      <div className="lv-hand" aria-hidden="true">
        <svg viewBox="0 0 64 48" className="lv-hand-ic"><path d="M6 30c6-1 11-5 17-5h12a4 4 0 0 1 0 8H25m10 0h15l7-6a4 4 0 0 1 5 6l-10 9c-2 2-4 3-7 3H22L6 44" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /><rect x="22" y="6" width="26" height="15" rx="3" fill="currentColor" opacity=".9" /><circle cx="35" cy="13.5" r="3.6" fill="#fff" /></svg>
        <span><small>{u.vHand}</small><strong>{inr(terms.receive)}</strong></span>
      </div>
    </>
  );
}

function WeekTiles({ terms, missed, u }: { terms: DerivedTerms; missed: number | null; u: ScreenText }) {
  const n = terms.weeks;
  const detail = n <= 16;
  const step = Math.min(110, 1500 / n);
  return (
    <div className={`lv-weeks${detail ? ' detail' : ''}`} style={{ ['--cols' as string]: String(n <= 12 ? 4 : n <= 16 ? 4 : n <= 30 ? 6 : 8) }}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`lv-wk${i === missed ? ' missed' : ''}`} style={d(i * step)}>
          {detail && <small>{u.vWeek} {i + 1}</small>}
          {detail && <b>{i === missed ? u.vMissed : inr(terms.weekly)}</b>}
          {i === missed && <em>+{inr(terms.lateFee)}</em>}
        </span>
      ))}
    </div>
  );
}

function WeeklyScene({ terms, u }: { terms: DerivedTerms; u: ScreenText }) {
  return (
    <>
      <div className="lv-hero tone-violet split">
        <span><span className="lv-label">{u.vEach}</span><strong className="lv-amount mid">{inr(terms.weekly)}</strong></span>
        <span className="lv-times">× {terms.weeks}</span>
      </div>
      <WeekTiles terms={terms} missed={null} u={u} />
      <div className="lv-total tone-week"><span>{u.vPayBack}</span><strong><CountUp to={terms.total} ms={Math.min(1800, terms.weeks * 110)} /></strong></div>
    </>
  );
}

function LateScene({ terms, u }: { terms: DerivedTerms; u: ScreenText }) {
  const missedAt = Math.min(4, terms.weeks - 1);
  return (
    <>
      <div className="lv-hero tone-late split">
        <span><span className="lv-label">{u.vLateTotal}</span><strong className="lv-amount mid">+{inr(terms.lateFee)}</strong></span>
        <span className="lv-small">{u.vLateEach}</span>
      </div>
      <WeekTiles terms={terms} missed={missedAt} u={u} />
      <div className="lv-miss" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <div key={n} className="lv-miss-row" style={d(900 + n * 250)}>
            <span className="lv-miss-n">{u.vMissN.replace('{n}', String(n))}</span>
            <span className="lv-miss-bar"><i style={{ width: `${n * 30}%` }} /></span>
            <b>+{inr(n * terms.lateFee)}</b>
          </div>
        ))}
      </div>
    </>
  );
}

/** "You get" against "you pay back", on one scale. The gap is the full cost of the loan. */
export function CostBars({ terms, u, focus, animate = true }: { terms: DerivedTerms; u: ScreenText; focus?: Gap; animate?: boolean }) {
  const pulse = (part: 'fee' | 'interest' | 'all') =>
    (focus === 'forgot_fee' || focus === 'only_fee') ? part === 'fee'
      : focus === 'no_interest' ? part === 'interest' || part === 'all'
      : focus ? part === 'all' : false;
  return (
    <div className={`lv-cost${animate ? ' anim' : ''}`}>
      <div className="lv-cost-row">
        <div className="lv-cost-top"><span>{u.vGet}</span><strong className="c-get">{inr(terms.receive)}</strong></div>
        <span className="lv-track"><span className="lv-seg get" style={{ width: pct(terms.receive, terms.total) }} /></span>
      </div>
      <div className="lv-cost-row">
        <div className="lv-cost-top"><span>{u.vPayBack}</span><strong className="c-week">{inr(terms.total)}</strong></div>
        <span className="lv-track">
          <span className="lv-seg get dim" style={{ width: pct(terms.receive, terms.total) }} />
          {terms.fee > 0 && <span className={`lv-seg fee${pulse('fee') ? ' pulse' : ''}`} style={{ width: pct(terms.fee, terms.total) }} />}
          <span className={`lv-seg int${pulse('interest') ? ' pulse' : ''}`} style={{ width: pct(terms.interest, terms.total) }} />
        </span>
      </div>
      <div className="lv-keys">
        <span className={`lv-key int${pulse('interest') ? ' pulse' : ''}`}><i />{u.vInterest} <b>{inr(terms.interest)}</b></span>
        {terms.fee > 0 && <span className={`lv-key fee${pulse('fee') ? ' pulse' : ''}`}><i />{u.vFee} <b>{inr(terms.fee)}</b></span>}
      </div>
      <div className={`lv-extra${pulse('all') ? ' pulse' : ''}`}>
        <small>{u.vExtra}</small>
        <strong>{animate ? <CountUp to={terms.extra} delay={700} /> : inr(terms.extra)}</strong>
        <span>{inr(terms.total)} − {inr(terms.receive)}</span>
      </div>
    </div>
  );
}

export function LoanVisual({ terms, scene, u, focus = null, lang, compact = false }: {
  terms: DerivedTerms; scene: Scene; u: ScreenText; focus?: Gap; lang: string; compact?: boolean;
}) {
  return (
    <section className={`lv lv-${scene}${compact ? ' compact' : ''}`} key={scene + (focus ?? '')} lang={lang} aria-live="polite">
      {scene === 'borrow' && <BorrowScene terms={terms} u={u} />}
      {scene === 'fee' && <FeeScene terms={terms} u={u} focus={focus === 'forgot_fee' || focus === 'only_fee'} />}
      {scene === 'weekly' && <WeeklyScene terms={terms} u={u} />}
      {scene === 'late' && <LateScene terms={terms} u={u} />}
      {scene === 'cost' && <CostBars terms={terms} u={u} focus={focus} />}
    </section>
  );
}

/** The result slip's "loan at a glance": the cost bars plus a what-if slider for missed weeks. */
export function LoanGlance({ terms, u, lang }: { terms: DerivedTerms; u: ScreenText; lang: string }) {
  const [miss, setMiss] = useState(0);
  const max = Math.min(terms.weeks, 8);
  return (
    <section className="glance" lang={lang}>
      <h3>{u.vGlance}</h3>
      <CostBars terms={terms} u={u} animate={false} />
      <label className="whatif">
        <span className="whatif-q">{u.vMissN.replace('{n}', String(miss))}</span>
        <input type="range" min={0} max={max} step={1} value={miss} onChange={(e) => setMiss(Number(e.target.value))}
          aria-valuetext={`${miss}`} />
      </label>
      <div className="whatif-out">
        <span><small>{u.vLateTotal}</small><strong className={miss ? 'late' : ''}>+{inr(miss * terms.lateFee)}</strong></span>
        <span><small>{u.vNewTotal}</small><strong>{inr(terms.total + miss * terms.lateFee)}</strong></span>
      </div>
    </section>
  );
}
