import { UI } from '../../../shared/strings';
import type { DerivedTerms } from '../../../shared/terms';
import type { LangCode, QuestionId } from '../../../shared/types';
import { LoanGlance } from './LoanVisual';
import { Link } from 'react-router-dom';
import { CT } from '../../../shared/companion';
import { Icon } from '../components/Icon';
import type { SlipData } from './flow';

// The result, shaped like a loan slip, in the borrower's language. A saved check carries its sealed receipt code.
export function Slip({ slip, lang, terms, onAgain, myLink }: { slip: SlipData; lang: LangCode; terms: DerivedTerms; onAgain: () => void; myLink?: string }) {
  const u = UI[lang];
  const label: Record<QuestionId, string> = { weekly: u.coinWeekly, late: u.coinLate, extra: u.coinExtra };

  if (slip.kind === 'declined') {
    return (
      <section className="slip flag" aria-live="polite">
        <div className="slip-head"><span className="slip-badge"><Icon name="phone" /></span><div>
          <h2>{u.declinedTitle}</h2>
          <p className="slip-sub">{u.declinedSub}</p>
        </div></div>
        <button className="btn primary" onClick={onAgain}><Icon name="play" />{u.startAgain}</button>
      </section>
    );
  }

  const C = 2 * Math.PI * 36;
  return (
    <section className={`slip ${slip.passed ? 'pass' : 'flag'}`} aria-live="polite">
      <div className="slip-head">
        {slip.score !== undefined ? (
          <svg className="slip-ring" viewBox="0 0 84 84" role="img" aria-label={`${slip.score}%`}>
            <circle className="track" cx="42" cy="42" r="36" fill="none" strokeWidth="8" />
            <circle className="bar" cx="42" cy="42" r="36" fill="none" strokeWidth="8" transform="rotate(-90 42 42)"
              strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - slip.score / 100)).toFixed(1)} />
            <text x="42" y="48" textAnchor="middle">{slip.score}%</text>
          </svg>
        ) : (
          <span className="slip-badge"><Icon name={slip.passed ? 'check' : 'phone'} /></span>
        )}
        <div>
          <h2>{slip.passed ? u.passTitle : u.flagTitle}</h2>
          <p className="slip-sub">{slip.passed ? u.passSub : u.flagSub}</p>
        </div>
      </div>
      <ul>
        {slip.rows?.map((r) => (
          <li key={r.q}>
            <span>{label[r.q]}</span>
            {r.verdict === 'first' && <span className="verdict ok"><Icon name="check" />{u.vFirst}</span>}
            {r.verdict === 'help' && <span className="verdict ok"><Icon name="check" />{u.vHelp}</span>}
            {r.verdict === 'officer' && <span className="verdict help"><Icon name="phone" />{u.vOfficer}</span>}
            {r.verdict === 'skipped' && <span className="verdict skip">{u.vSkip}</span>}
          </li>
        ))}
      </ul>
      {slip.saved && slip.receipt
        ? <p className="receipt"><Icon name="shield" /><span>{u.sealed.split('{code}')[0]}<strong>{slip.receipt}</strong>{u.sealed.split('{code}')[1]}</span></p>
        : <p className="slip-foot">{u.notSaved}</p>}
      <LoanGlance terms={terms} u={u} lang={lang} />
      <div className="slip-actions">
        {myLink && <Link className="btn primary my-open" to={myLink}><Icon name="wallet" />{CT[lang].openMyLoan}</Link>}
        <button className={`btn ${myLink ? 'ghost' : 'primary'}`} onClick={onAgain}><Icon name="play" />{u.startAgain}</button>
      </div>
    </section>
  );
}
