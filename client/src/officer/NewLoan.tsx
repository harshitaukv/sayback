import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LANGS, LANG_ORDER, T } from '../../../shared/strings';
import { checkTerms, derive, fillTerms, inr, type LoanTerms } from '../../../shared/terms';
import type { LangCode } from '../../../shared/types';
import { api } from '../api';
import { Icon } from '../components/Icon';

const FIELDS: { key: keyof LoanTerms; label: string; hint: string; prefix?: string }[] = [
  { key: 'principal', label: 'Loan amount', hint: 'Amount sanctioned', prefix: '₹' },
  { key: 'weeks', label: 'Number of weeks', hint: 'Weekly instalments' },
  { key: 'weekly', label: 'Weekly instalment', hint: 'Paid every week', prefix: '₹' },
  { key: 'fee', label: 'Processing fee', hint: 'Cut before disbursal', prefix: '₹' },
  { key: 'lateFee', label: 'Late fee', hint: 'For each missed week', prefix: '₹' },
];

export function NewLoan() {
  const [name, setName] = useState('');
  const [lang, setLang] = useState<LangCode | ''>('');
  const [form, setForm] = useState<Record<keyof LoanTerms, string>>({ principal: '10000', weeks: '12', weekly: '950', fee: '200', lateFee: '50' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const terms: LoanTerms = useMemo(() => ({
    principal: Number(form.principal), weeks: Number(form.weeks), weekly: Number(form.weekly), fee: Number(form.fee), lateFee: Number(form.lateFee),
  }), [form]);
  const problem = checkTerms(terms);
  const d = problem ? null : derive(terms);
  const previewLang: LangCode = lang || 'en';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Enter the borrower’s name.');
    if (problem) return setError(problem);
    setBusy(true); setError(null);
    try {
      const c = await api.createCase(name.trim(), terms, lang || null);
      nav(`/officer/loans/${c.id}?new=1`);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <main className="officer">
      <div className="officer-head">
        <div>
          <Link className="back" to="/officer/loans"><Icon name="chevron" />Loans</Link>
          <h1>New loan check</h1>
          <p className="lede">Enter the terms exactly as they are in the loan agreement. SayBack reads them to the borrower and checks their answers against them.</p>
        </div>
      </div>
      <div className="grid-form">
        <form className="panel form" onSubmit={submit} noValidate>
          <h2>Borrower</h2>
          <div className="field-row">
            <label className="field grow"><span>Full name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={80} placeholder="e.g. Sunita Devi" required />
            </label>
            <label className="field"><span>Preferred language</span>
              <select value={lang} onChange={(e) => setLang(e.target.value as LangCode | '')}>
                <option value="">Ask the borrower</option>
                {LANG_ORDER.map((c) => <option key={c} value={c}>{LANGS[c].latin} ({LANGS[c].name})</option>)}
              </select>
            </label>
          </div>
          <h2>Loan terms</h2>
          <div className="field-grid">
            {FIELDS.map((f) => (
              <label className="field" key={f.key}><span>{f.label}</span>
                <span className={`input-wrap${f.prefix ? ' has-prefix' : ''}`}>
                  {f.prefix && <span className="prefix">{f.prefix}</span>}
                  <input inputMode="numeric" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value.replace(/[^\d]/g, '') })} required />
                </span>
                <small>{f.hint}</small>
              </label>
            ))}
          </div>
          {(error || problem) && <p className="form-error" role="alert"><Icon name="alert" />{error ?? problem}</p>}
          <div className="form-actions">
            <button className="tbtn primary big" type="submit" disabled={busy}><Icon name="link" />{busy ? 'Creating…' : 'Create link and code'}</button>
            <Link className="tbtn" to="/officer/loans">Cancel</Link>
          </div>
        </form>

        <aside className="panel preview" aria-live="polite">
          <h2>What the borrower will hear</h2>
          {d ? (
            <>
              <dl className="sums">
                <div><dt>In their hand</dt><dd>{inr(d.receive)}</dd></div>
                <div><dt>Total to repay</dt><dd>{inr(d.total)}</dd></div>
                <div className="hl"><dt>Total extra cost</dt><dd>{inr(d.extra)}</dd></div>
                <div><dt>Flat yearly rate</dt><dd>{d.flatAnnualRate}%</dd></div>
              </dl>
              <ol className="script" lang={previewLang}>
                {(['fact1', 'fact2', 'fact3', 'fact4'] as const).map((k) => <li key={k}>{fillTerms(T[previewLang][k], d)}</li>)}
              </ol>
              <p className="muted small">Then SayBack asks for the weekly amount ({inr(d.weekly)}), the late fee ({inr(d.lateFee)}) and the total extra cost ({inr(d.extra)}).</p>
            </>
          ) : <p className="muted">{problem}</p>}
        </aside>
      </div>
    </main>
  );
}
