import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LANGS } from '../../../shared/strings';
import { inr } from '../../../shared/terms';
import type { CaseStatus, CaseView } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';
import { useOfficer } from './OfficerLayout';
import { ago, Outcome } from './SessionsTable';

const FILTERS: { id: CaseStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'waiting', label: 'Waiting' }, { id: 'passed', label: 'Understood' }, { id: 'flagged', label: 'Needs officer' },
];

export function Loans() {
  const { version } = useOfficer();
  const [cases, setCases] = useState<CaseView[] | null>(null);
  const [filter, setFilter] = useState<CaseStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const nav = useNavigate();
  useEffect(() => { api.cases().then(setCases).catch(() => setCases([])); }, [version]);

  const shown = useMemo(() => (cases ?? []).filter((c) =>
    (filter === 'all' || c.status === filter) && (!q || c.borrowerName.toLowerCase().includes(q.toLowerCase()) || c.code.includes(q))), [cases, filter, q]);
  const count = (f: CaseStatus | 'all') => (cases ?? []).filter((c) => f === 'all' || c.status === f).length;

  return (
    <main className="officer">
      <div className="officer-head">
        <div><h1>Loans</h1><p className="lede">Each loan has its own terms, link and code. A borrower can be checked again at any time.</p></div>
        <Link className="tbtn primary" to="/officer/loans/new"><Icon name="plus" />New loan check</Link>
      </div>
      <div className="list-tools">
        <div className="seg-control" role="tablist" aria-label="Filter loans">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
              {f.label} <span className="count">{count(f.id)}</span>
            </button>
          ))}
        </div>
        <label className="search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or code" aria-label="Search loans" /></label>
      </div>
      <section className="panel flush">
        {cases === null ? <p className="muted pad">Loading…</p> : shown.length === 0 ? (
          <div className="pad"><p className="muted">{cases.length ? 'No loans match.' : 'No loans yet. Create the first one.'}</p></div>
        ) : (
          <div className="table-wrap">
            <table className="sessions loans">
              <thead><tr><th>Borrower</th><th>Loan</th><th>Every week</th><th>Status</th><th>Last result</th><th>Repaid</th><th>Code</th><th>Set up</th></tr></thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="clickable" tabIndex={0} onClick={() => nav(`/officer/loans/${c.id}`)}
                    onKeyDown={(e) => { if (e.key === 'Enter') nav(`/officer/loans/${c.id}`); }}>
                    <td><strong>{c.borrowerName}</strong>{c.lang && <span className="muted small-lang" lang={c.lang}> {LANGS[c.lang].name}</span>}</td>
                    <td>{inr(c.terms.principal)} <span className="muted">over {c.terms.weeks} weeks</span></td>
                    <td>{inr(c.terms.weekly)}</td>
                    <td><Outcome status={c.status} /></td>
                    <td>{c.lastScore === null ? <span className="muted">–</span> : <span className="score"><span className="score-bar"><span style={{ width: `${c.lastScore}%` }} /></span>{c.lastScore}%</span>}</td>
                    <td><span className="repaid-mini" title={`${c.paidWeeks} of ${c.terms.weeks} weeks`}><span style={{ width: `${(c.paidWeeks / c.terms.weeks) * 100}%` }} /></span> {c.paidWeeks}/{c.terms.weeks}</td>
                    <td><code className="code-chip">{c.code}</code></td>
                    <td className="muted">{ago(c.createdAt)} by {c.createdBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
