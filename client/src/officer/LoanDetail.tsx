import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { LANGS } from '../../../shared/strings';
import { inr } from '../../../shared/terms';
import type { CaseView, SessionView } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';
import { useOfficer } from './OfficerLayout';
import { ago, Outcome, SessionsTable } from './SessionsTable';

export function LoanDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { version } = useOfficer();
  const [data, setData] = useState<{ case: CaseView; checks: SessionView[] } | null>(null);
  const [missing, setMissing] = useState(false);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const nav = useNavigate();

  useEffect(() => { api.caseDetail(id!).then(setData).catch(() => setMissing(true)); }, [id, version]);
  const link = data ? `${window.location.origin}/c/${data.case.token}` : '';
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#10263B', light: '#FFFFFF' } }).then(setQr).catch(() => setQr(''));
  }, [link]);

  if (missing) return <main className="officer"><div className="empty"><h2>This loan was not found</h2><p>It may have been deleted.</p><Link className="tbtn" to="/officer/loans">Back to loans</Link></div></main>;
  if (!data) return <main className="officer"><p className="muted">Loading…</p></main>;
  const c = data.case;

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  const remove = async () => {
    if (!confirmDel) { setConfirmDel(true); setTimeout(() => setConfirmDel(false), 3500); return; }
    await api.deleteCase(c.id);
    nav('/officer/loans');
  };

  return (
    <main className="officer">
      <div className="officer-head">
        <div>
          <Link className="back" to="/officer/loans"><Icon name="chevron" />Loans</Link>
          <h1>{c.borrowerName}</h1>
          <p className="lede"><Outcome status={c.status} /> <span className="muted">Set up {ago(c.createdAt)} by {c.createdBy}{c.lang ? `, prefers ${LANGS[c.lang].latin}` : ''}</span></p>
        </div>
        <button className={`tbtn ${confirmDel ? 'danger' : ''}`} onClick={remove}><Icon name="trash" />{confirmDel ? 'Click again to delete' : 'Delete loan'}</button>
      </div>

      {params.has('new') && c.checks === 0 && (
        <p className="success-note"><Icon name="check" />Loan created. Hand the borrower this code or QR, or open the check on this device.</p>
      )}

      <div className="grid-share">
        <section className="panel share">
          <h2>Give the borrower their check</h2>
          <div className="share-body">
            {qr && <img className="qr" src={qr} alt="QR code that opens this borrower's loan check" width={180} height={180} />}
            <div className="share-info">
              <p className="share-label">Code to enter on the SayBack home page</p>
              <p className="big-code" aria-label={`Code ${c.code.split('').join(' ')}`}>{c.code.slice(0, 3)}<span> </span>{c.code.slice(3)}</p>
              <p className="share-label">Or send this private link</p>
              <div className="copy-row"><input readOnly value={link} aria-label="Borrower link" onFocus={(e) => e.target.select()} />
                <button className="tbtn" onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy'}</button></div>
              <a className="tbtn primary" href={`/c/${c.token}`} target="_blank" rel="noopener"><Icon name="mic" />Open the check on this device</a>
            </div>
          </div>
          <p className="muted small"><Icon name="lock" /> The link shows only the borrower’s first name and loan terms. Results are visible only to signed-in officers.</p>
        </section>

        <section className="panel">
          <h2>Loan terms</h2>
          <dl className="terms-list">
            <div><dt>Loan amount</dt><dd>{inr(c.terms.principal)}</dd></div>
            <div><dt>Processing fee</dt><dd>{inr(c.terms.fee)}</dd></div>
            <div><dt>In the borrower’s hand</dt><dd>{inr(c.terms.receive)}</dd></div>
            <div><dt>Weekly instalment</dt><dd>{inr(c.terms.weekly)} × {c.terms.weeks}</dd></div>
            <div><dt>Total to repay</dt><dd>{inr(c.terms.total)}</dd></div>
            <div><dt>Late fee per missed week</dt><dd>{inr(c.terms.lateFee)}</dd></div>
            <div className="hl"><dt>Total extra cost</dt><dd>{inr(c.terms.extra)}</dd></div>
            <div><dt>Flat yearly rate</dt><dd>{c.terms.flatAnnualRate}%</dd></div>
            <div className="repaid"><dt>Repaid (marked by borrower)</dt><dd>
              <span className="repaid-bar"><span style={{ width: `${(c.paidWeeks / c.terms.weeks) * 100}%` }} /></span>
              {c.paidWeeks} of {c.terms.weeks} weeks · {inr(c.paidWeeks * c.terms.weekly)}</dd></div>
          </dl>
        </section>
      </div>

      <section className="panel">
        <h2>Checks for this loan</h2>
        {data.checks.length === 0
          ? <p className="muted">No check yet. The result appears here the moment the borrower finishes.</p>
          : <SessionsTable sessions={data.checks} showBorrower={false}
              onChange={(u) => setData((d) => d && { ...d, checks: d.checks.map((s) => (s.id === u.id ? u : s)) })} />}
      </section>
    </main>
  );
}
