import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LANGS } from '../../../shared/strings';
import type { CaseView, Health, SessionView, Stats } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';
import { ConfusionMap } from './Charts';
import { useOfficer } from './OfficerLayout';
import { ago, SessionsTable } from './SessionsTable';

export function Overview() {
  const { officer, version, bump } = useOfficer();
  const [stats, setStats] = useState<Stats | null>(null);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [cases, setCases] = useState<CaseView[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    Promise.all([api.stats(), api.sessions(8), api.cases()]).then(([st, ss, cs]) => { setStats(st); setSessions(ss); setCases(cs); }).catch(() => undefined);
  }, [version]);
  useEffect(() => { api.health().then(setHealth).catch(() => undefined); }, []);

  const seed = async () => { setBusy(true); try { await api.seed(); bump(); } finally { setBusy(false); } };
  const clear = async () => {
    if (!confirmClear) { setConfirmClear(true); setTimeout(() => setConfirmClear(false), 3500); return; }
    setConfirmClear(false); setBusy(true);
    try { await api.clearAll(); bump(); } finally { setBusy(false); }
  };

  const attention = cases.filter((c) => c.status === 'flagged').slice(0, 5);
  const waiting = cases.filter((c) => c.status === 'waiting').slice(0, 4);
  const empty = stats !== null && stats.total === 0 && stats.loans.total === 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <main className="officer">
      <div className="officer-head">
        <div>
          <h1>{greeting}, {officer.name.split(' ')[0]}</h1>
          <p className="lede">Borrowers who explain their loan back to SayBack appear here the moment they finish.</p>
        </div>
        {health?.demo && (
          <div className="toolbar">
            <button className="tbtn" onClick={seed} disabled={busy}><Icon name="spark" />Add sample loans</button>
            {officer.role === 'admin' && (
              <button className={`tbtn ${confirmClear ? 'danger' : ''}`} onClick={clear} disabled={busy || empty}>
                <Icon name="trash" />{confirmClear ? 'Click again to clear all' : 'Clear all'}
              </button>
            )}
          </div>
        )}
      </div>

      <section className="band" aria-label="Summary">
        <div className="stat"><span className="stat-n">{stats?.loans.total ?? '–'}</span><span className="stat-l">Loans set up</span></div>
        <div className="stat"><span className="stat-n">{stats?.loans.waiting ?? '–'}</span><span className="stat-l">Waiting for a check</span></div>
        <div className="stat"><span className="stat-n good">{stats?.passed ?? '–'}</span><span className="stat-l">Understood their loan</span></div>
        <div className="stat"><span className="stat-n warn">{stats?.flagged ?? '–'}</span><span className="stat-l">Sent to a loan officer</span></div>
        <div className="stat"><span className="stat-n">{stats ? `${stats.avgScore}%` : '–'}</span><span className="stat-l">Average understanding</span></div>
      </section>

      {empty ? (
        <section className="empty">
          <h2>Set up your first loan check</h2>
          <p>Enter a borrower’s loan terms. SayBack gives you a link, a QR code and a 6-digit code for the borrower’s phone, and their result arrives here.</p>
          <div className="empty-actions">
            <Link className="tbtn primary" to="/officer/loans/new"><Icon name="plus" />New loan check</Link>
            {health?.demo && <button className="tbtn" onClick={seed} disabled={busy}><Icon name="spark" />Add sample loans</button>}
          </div>
        </section>
      ) : (
        <>
          <div className="grid-2">
            <section className="panel">
              <h2>Where borrowers get stuck</h2>
              {stats && <ConfusionMap stats={stats} />}
              {stats && stats.byLanguage.length > 0 && (
                <p className="langs">Languages used: {stats.byLanguage.map((l) => (
                  <span key={l.lang} className="lang-chip" lang={l.lang}>{LANGS[l.lang].name} <b>{l.count}</b></span>))}
                </p>
              )}
            </section>
            <section className="panel">
              <h2>Needs your attention</h2>
              {attention.length === 0 ? <p className="muted">Nobody is waiting for your help.</p> : (
                <ul className="attention">
                  {attention.map((c) => (
                    <li key={c.id}><Link className="att" to={`/officer/loans/${c.id}`}>
                      <span className="att-main"><strong>{c.borrowerName}</strong><span>Needs a personal explanation, {c.lastCheckAt ? ago(c.lastCheckAt) : ''}</span></span>
                      <Icon name="chevron" />
                    </Link></li>
                  ))}
                </ul>
              )}
              {waiting.length > 0 && (
                <>
                  <h3 className="mini-h">Waiting for their check</h3>
                  <ul className="attention">
                    {waiting.map((c) => (
                      <li key={c.id}><Link className="att quiet" to={`/officer/loans/${c.id}`}>
                        <span className="att-main"><strong>{c.borrowerName}</strong><span>Code {c.code}, set up {ago(c.createdAt)}</span></span>
                        <Icon name="chevron" />
                      </Link></li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          <section className="panel">
            <div className="panel-head"><h2>Latest checks</h2><Link className="text-link" to="/officer/checks">All checks<Icon name="arrow" /></Link></div>
            {sessions.length ? <SessionsTable sessions={sessions} demo={!!health?.demo}
              onChange={(u) => setSessions((l) => l.map((s) => (s.id === u.id ? u : s)))} /> : <p className="muted">No checks yet.</p>}
          </section>
        </>
      )}

      {health && <p className="foot-note">
        Answer checking: {health.judge === 'ai' ? 'AI model, with built-in rules as fallback' : 'built-in rules (AI key not set)'}.
        {' '}Cloud voice: {health.cloudVoice === 'on' ? 'on' : 'key not set, browser voices only'}. Version {health.version}.
      </p>}
    </main>
  );
}
