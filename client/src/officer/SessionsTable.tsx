import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { LANGS, QUESTION_LABELS } from '../../../shared/strings';
import type { SessionView, Verdict } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';

export function ago(ts: number): string {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

const VERDICT_TEXT: Record<Verdict, string> = { correct: 'Right', partial: 'Partly right', wrong: 'Wrong', unclear: 'Unclear' };

export function Outcome({ status }: { status: SessionView['status'] | 'waiting' }) {
  if (status === 'active') return <span className="badge active"><Icon name="mic" />In progress</span>;
  if (status === 'waiting') return <span className="badge waiting"><Icon name="clock" />Waiting for check</span>;
  if (status === 'passed') return <span className="badge passed"><Icon name="check" />Understood</span>;
  return <span className="badge flagged"><Icon name="phone" />Needs officer</span>;
}

function Seal({ s }: { s: SessionView }) {
  if (s.sealValid === null) return <span className="muted">Not sealed yet</span>;
  return s.sealValid
    ? <span className="seal ok" title="The stored words match the seal made when the check finished"><Icon name="shield" />{s.receipt}</span>
    : <span className="seal bad" title="A stored word was changed after the check was sealed"><Icon name="alert" />Edited after sealing</span>;
}

/** Every check with its result, seal and the borrower's own words. */
export function SessionsTable({ sessions, onChange, showBorrower = true, demo = true }: {
  sessions: SessionView[]; onChange?: (s: SessionView) => void; showBorrower?: boolean; demo?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const tamper = async (id: string) => onChange?.(await api.tamper(id));
  const cols = showBorrower ? 7 : 6;

  return (
    <div className="table-wrap">
      <table className="sessions">
        <thead><tr>
          <th>When</th>{showBorrower && <th>Borrower</th>}<th>Language</th><th>Result</th><th>Understanding</th><th>Sealed record</th>
          <th><span className="sr">Details</span></th>
        </tr></thead>
        <tbody>
          {sessions.map((s) => (
            <Fragment key={s.id}>
              <tr id={`row-${s.id}`} className={open === s.id ? 'is-open' : ''}>
                <td>{ago(s.createdAt)}</td>
                {showBorrower && <td>{s.caseId && s.borrowerName
                  ? <Link className="cell-link" to={`/officer/loans/${s.caseId}`}>{s.borrowerName}</Link>
                  : <span className="muted">Practice</span>}</td>}
                <td lang={s.lang}>{LANGS[s.lang].name}</td>
                <td><Outcome status={s.status} /></td>
                <td>{s.status === 'active' ? <span className="muted">–</span> : (
                  <span className="score"><span className="score-bar"><span style={{ width: `${s.score}%` }} /></span>{s.score}%</span>
                )}</td>
                <td><Seal s={s} /></td>
                <td><button className="expand" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                  {open === s.id ? 'Hide' : 'Show'} answers</button></td>
              </tr>
              {open === s.id && (
                <tr className="detail"><td colSpan={cols}>
                  {s.flagReason && <p className="flag-reason"><Icon name="phone" />{s.flagReason}</p>}
                  <div className="answers">
                    {s.results.map((r) => (
                      <div className="answer-q" key={r.q}>
                        <h3>{QUESTION_LABELS[r.q]}</h3>
                        {r.attempts.length === 0 ? <p className="muted">Not checked</p> : (
                          <ol>{r.attempts.map((a, i) => (
                            <li key={i}>
                              <span className={`v v-${a.status}`}>{VERDICT_TEXT[a.status]}</span>
                              <span className="said" lang={s.lang}>“{a.text}”</span>
                              {a.judge === 'ai' && <span className="muted"> (AI)</span>}
                            </li>
                          ))}</ol>
                        )}
                      </div>
                    ))}
                  </div>
                  {demo && s.status !== 'active' && s.sealValid && (
                    <p className="seal-demo">The seal proves these words have not changed since the check finished.{' '}
                      <button className="linkish" onClick={() => tamper(s.id)}>Test it: edit one stored answer</button></p>
                  )}
                </td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
