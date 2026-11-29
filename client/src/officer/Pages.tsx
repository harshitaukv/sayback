// Smaller officer pages: all checks, activity log and team management.
import { useEffect, useState, type FormEvent } from 'react';
import type { AuditEntry, Officer, Role, SessionView } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';
import { useOfficer } from './OfficerLayout';
import { ago, SessionsTable } from './SessionsTable';

export function Checks() {
  const { version } = useOfficer();
  const [sessions, setSessions] = useState<SessionView[] | null>(null);
  useEffect(() => { api.sessions(200).then(setSessions).catch(() => setSessions([])); }, [version]);
  return (
    <main className="officer">
      <div className="officer-head"><div><h1>Checks</h1>
        <p className="lede">Every understanding check, with the borrower’s own words and its sealed record. Practice checks are included.</p></div></div>
      <section className="panel flush">
        {sessions === null ? <p className="muted pad">Loading…</p> : sessions.length === 0 ? <p className="muted pad">No checks yet.</p>
          : <SessionsTable sessions={sessions} onChange={(u) => setSessions((l) => l!.map((s) => (s.id === u.id ? u : s)))} />}
      </section>
    </main>
  );
}

export function Activity() {
  const { version } = useOfficer();
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  useEffect(() => { api.audit().then(setLog).catch(() => setLog([])); }, [version]);
  return (
    <main className="officer">
      <div className="officer-head"><div><h1>Activity</h1>
        <p className="lede">Who signed in and what they changed. Failed sign-ins are recorded too.</p></div></div>
      <section className="panel">
        {log === null ? <p className="muted">Loading…</p> : log.length === 0 ? <p className="muted">Nothing recorded yet.</p> : (
          <ol className="timeline">
            {log.map((a) => (
              <li key={a.id} className={a.action === 'Failed sign-in' ? 'warn' : ''}>
                <span className="t-when">{ago(a.at)}</span>
                <span className="t-what"><strong>{a.action}</strong>{a.detail && <span> {a.detail}</span>}</span>
                <span className="t-who">{a.actor ?? 'Unknown'}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

export function Team() {
  const { officer } = useOfficer();
  const [users, setUsers] = useState<Officer[]>([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'officer' as Role });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = () => api.users().then(setUsers).catch(() => undefined);
  useEffect(() => { void load(); }, []);

  if (officer.role !== 'admin') return <main className="officer"><div className="empty"><h2>Only administrators can manage the team</h2></div></main>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const u = await api.addUser(form);
      setMsg({ ok: true, text: `${u.name} can now sign in with ${u.email}.` });
      setForm({ name: '', email: '', password: '', role: 'officer' });
      void load();
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
  };

  return (
    <main className="officer">
      <div className="officer-head"><div><h1>Team</h1><p className="lede">Loan officers see every loan and check. Administrators can also add people and clear data.</p></div></div>
      <div className="grid-form">
        <section className="panel">
          <h2>People with access</h2>
          <ul className="people">
            {users.map((u) => (
              <li key={u.id}>
                <span className="avatar" aria-hidden="true">{u.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                <span className="who-text"><strong>{u.name}</strong><span>{u.email}</span></span>
                <span className={`role ${u.role}`}>{u.role === 'admin' ? 'Administrator' : 'Loan officer'}</span>
              </li>
            ))}
          </ul>
        </section>
        <form className="panel form" onSubmit={submit}>
          <h2>Add a team member</h2>
          <label className="field"><span>Full name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label className="field"><span>Work email</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
          <label className="field"><span>Temporary password</span>
            <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={10} autoComplete="new-password" />
            <small>At least 10 characters, with letters and a number or symbol.</small></label>
          <label className="field"><span>Role</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="officer">Loan officer</option><option value="admin">Administrator</option>
            </select></label>
          {msg && <p className={msg.ok ? 'success-note' : 'form-error'} role="status"><Icon name={msg.ok ? 'check' : 'alert'} />{msg.text}</p>}
          <div className="form-actions"><button className="tbtn primary" type="submit"><Icon name="plus" />Add to team</button></div>
        </form>
      </div>
    </main>
  );
}
