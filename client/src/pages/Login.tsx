import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { BrandMark, Icon } from '../components/Icon';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<{ email: string; password: string } | null>(null);
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next')?.startsWith('/officer') ? params.get('next')! : '/officer';

  useEffect(() => {
    api.me().then(() => nav(next, { replace: true })).catch(() => undefined);
    api.demoLogin().then(setDemo).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await api.login(email, password); nav(next, { replace: true }); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <div className="login">
      <aside className="login-side">
        <Link className="brand on-dark" to="/"><BrandMark size={34} /><span>SayBack</span></Link>
        <p className="login-statement">A thumbprint shows a borrower agreed. Their own words show they understood.</p>
        <ul className="login-points">
          <li><Icon name="check" />Set up a loan check in under a minute</li>
          <li><Icon name="check" />See results live, in the borrower’s own words</li>
          <li><Icon name="check" />Sealed records for every check</li>
        </ul>
      </aside>
      <main className="login-main">
        <form className="login-form" onSubmit={submit}>
          <h1>Loan officer sign in</h1>
          <p className="muted">Use the account your administrator created for you.</p>
          <label className="field"><span>Work email</span>
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
          <label className="field"><span>Password</span>
            <span className="input-wrap">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="reveal" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </span></label>
          {error && <p className="form-error" role="alert"><Icon name="alert" />{error}</p>}
          <button className="tbtn primary big full" type="submit" disabled={busy}><Icon name="lock" />{busy ? 'Signing in…' : 'Sign in'}</button>
          {demo && (
            <div className="demo-box">
              <p><strong>Demo account for judges</strong><br />{demo.email}<br />{demo.password}</p>
              <button type="button" className="tbtn" onClick={() => { setEmail(demo.email); setPassword(demo.password); }}>Fill in</button>
            </div>
          )}
          <p className="muted small"><Link to="/">Back to the SayBack home page</Link></p>
        </form>
      </main>
    </div>
  );
}
