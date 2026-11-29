import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import type { Officer } from '../../../shared/types';
import { api, ApiError } from '../api';
import { BrandMark, Icon } from '../components/Icon';

export interface OfficerCtx {
  officer: Officer;
  version: number;      // goes up whenever the server reports a change, so pages refetch
  live: boolean;
  bump: () => void;
}
export const useOfficer = () => useOutletContext<OfficerCtx>();

/** Signed-in shell for loan officers. Redirects to sign-in, and keeps one live event stream for every page. */
export function OfficerLayout() {
  const [officer, setOfficer] = useState<Officer | null>(null);
  const [version, setVersion] = useState(0);
  const [live, setLive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    api.me().then(setOfficer).catch((e) => {
      if (e instanceof ApiError && e.status === 401) nav(`/login?next=${encodeURIComponent(loc.pathname)}`, { replace: true });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!officer) return;
    const es = new EventSource('/api/events');
    let t: ReturnType<typeof setTimeout> | null = null;
    const changed = (msg?: string) => () => {
      if (msg) { setToast(msg); setTimeout(() => setToast(null), 4000); }
      if (t) clearTimeout(t);
      t = setTimeout(() => setVersion((v) => v + 1), 150);
    };
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('session', changed('A borrower just finished a check'));
    es.addEventListener('active', changed('A borrower started a check'));
    es.addEventListener('removed', changed());
    es.addEventListener('case', changed());
    es.addEventListener('cleared', changed());
    return () => { es.close(); if (t) clearTimeout(t); };
  }, [officer]);

  const signOut = async () => { await api.logout().catch(() => undefined); nav('/login', { replace: true }); };

  if (!officer) return <div className="officer-loading"><BrandMark size={40} /><p className="muted">Checking your sign-in…</p></div>;

  const tab = ({ isActive }: { isActive: boolean }) => (isActive ? 'otab on' : 'otab');
  return (
    <div className="officer-shell">
      <header className="o-top">
        <Link className="brand" to="/officer"><BrandMark size={30} /><span>SayBack</span><span className="brand-sub">Lender console</span></Link>
        <nav className="o-nav" aria-label="Loan officer">
          <NavLink to="/officer" end className={tab}>Overview</NavLink>
          <NavLink to="/officer/loans" className={tab}>Loans</NavLink>
          <NavLink to="/officer/checks" className={tab}>Checks</NavLink>
          <NavLink to="/officer/activity" className={tab}>Activity</NavLink>
          {officer.role === 'admin' && <NavLink to="/officer/team" className={tab}>Team</NavLink>}
        </nav>
        <div className="o-right">
          <span className={`live ${live ? 'on' : ''}`} role="status" title="Updates arrive the moment a borrower finishes"><span className="dot" />{live ? 'Live' : 'Offline'}</span>
          <Link className="tbtn primary" to="/officer/loans/new"><Icon name="plus" />New loan check</Link>
          <div className="who-am-i">
            <span className="avatar" aria-hidden="true">{officer.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
            <span className="who-text"><strong>{officer.name}</strong><span>{officer.role === 'admin' ? 'Administrator' : 'Loan officer'}</span></span>
            <button className="icon-btn" onClick={signOut} title="Sign out" aria-label="Sign out"><Icon name="logout" /></button>
          </div>
        </div>
      </header>
      {toast && <p className="toast" role="status"><Icon name="spark" />{toast}</p>}
      <Outlet context={{ officer, version, live, bump: () => setVersion((v) => v + 1) } satisfies OfficerCtx} />
    </div>
  );
}
