import { CT } from '../../../shared/companion';
import { savedLoans } from '../borrower/MyLoan';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BRAND_NATIVE, HOME, LANGS, LANG_ORDER, UI } from '../../../shared/strings';
import type { LangCode } from '../../../shared/types';
import { api } from '../api';
import { firstSlideOf, PhoneDemo } from './PhoneDemo';
import { BrandMark, Icon, type IconName } from '../components/Icon';

function CodeEntry({ lang }: { lang: LangCode }) {
  const h = HOME[lang];
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [mine] = useState(() => savedLoans()[0] ?? null);
  const ready = code.length === 6;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) { setError(code.length ? h.errMore.replace('{n}', String(6 - code.length)) : h.errEmpty); input.current?.focus(); return; }
    setBusy(true); setError(null);
    try { nav(`/c/${(await api.findCode(code)).token}`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <div className="entry">
      <form className="code-card" onSubmit={submit} noValidate lang={lang}>
        <label htmlFor="code"><strong>{h.codeTitle}</strong><span>{h.codeSub}</span></label>
        <div className="code-row">
          <div className="code-input" onClick={() => input.current?.focus()}>
            {Array.from({ length: 6 }).map((_, i) => <span key={i} className={i === code.length ? 'cur' : ''}>{code[i] ?? ''}</span>)}
            <input id="code" ref={input} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }} aria-describedby="code-help" />
          </div>
          <button className={`btn primary go${ready ? ' ready' : ''}`} type="submit" disabled={busy} aria-label="Open my loan check">
            {busy ? h.opening : <>{h.go}<Icon name="arrow" /></>}
          </button>
        </div>
        <p id="code-help" className={error ? 'code-error' : 'code-help'} role={error ? 'alert' : undefined}>
          {error ?? (ready ? h.ready : <>{h.noCode} <Link to="/check">{h.practiceLink}</Link> {h.withSample}</>)}
        </p>
      </form>
      <div className="enter-row" lang={lang}>
        <Link className="btn enter-btn" to="/check"><Icon name="mic" /><span><strong>{h.practiceTitle}</strong><small>{h.practiceSub}</small></span><Icon name="arrow" /></Link>
        <Link className="btn enter-btn tone-int" to="/offer"><Icon name="scale" /><span><strong>{CT[lang].offTitle}</strong><small>{CT[lang].offSub}</small></span><Icon name="arrow" /></Link>
        {mine && <Link className="btn enter-btn tone-get" to={`/my/${mine.token}`}><Icon name="wallet" /><span><strong>{CT[lang].continueLoan}</strong><small>{mine.firstName}</small></span><Icon name="arrow" /></Link>}
        <Link className="btn enter-btn quiet" to="/login"><Icon name="lock" /><span><strong>{h.officerTitle}</strong><small>{h.officerSub}</small></span><Icon name="arrow" /></Link>
      </div>
    </div>
  );
}

const SCENE_ORDER: LangCode[] = ['hi', 'ta', 'te', 'mr', 'bn'];

const STEPS: { title: string; text: string; icon: IconName }[] = [
  { title: 'Officer sets up the loan', text: 'Real amounts from the agreement. SayBack gives a code, a QR and a link.', icon: 'rupee' },
  { title: 'Borrower picks a language', text: 'Six Indian languages, by tapping or saying its name.', icon: 'globe' },
  { title: 'The loan is read aloud', text: 'One fact at a time, with large captions and a loan card.', icon: 'speaker' },
  { title: 'Borrower says it back', text: 'Weekly amount, what a missed week costs, and the total extra cost, in their own words.', icon: 'mic' },
  { title: 'SayBack fixes the exact gap', text: 'It reads back what it heard, finds what was missed, and explains only that part.', icon: 'spark' },
  { title: 'Sealed result to the officer', text: 'Understood, or a person takes over. The record cannot be changed later.', icon: 'shield' },
];

function savedLang(): LangCode {
  try { const v = localStorage.getItem('sayback-home-lang'); return (v && v in LANGS ? v : 'en') as LangCode; } catch { return 'en'; }
}

export function Landing() {
  const [hl, setHl] = useState<LangCode>(savedLang);
  const [scene, setScene] = useState(() => firstSlideOf(savedLang()));
  const [paused, setPaused] = useState(false);
  const [nameIdx, setNameIdx] = useState(0);
  const pick = (c: LangCode) => {
    setHl(c); setScene(firstSlideOf(c)); setPaused(true);
    try { localStorage.setItem('sayback-home-lang', c); } catch { /* private mode */ }
  };
  useEffect(() => {
    const id = setInterval(() => setNameIdx((n) => (n + 1) % SCENE_ORDER.length), 2200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="landing">
      <header className="l-nav">
        <Link className="brand" to="/" aria-label="SayBack home"><BrandMark size={32} /><span>SayBack</span>
          <span className="brand-native" key={nameIdx} lang={SCENE_ORDER[nameIdx]} aria-hidden="true">{BRAND_NATIVE[SCENE_ORDER[nameIdx]]}</span></Link>
        <nav aria-label="Sections">
          <a href="#how">How it works</a><a href="#lenders">For lenders</a><a href="#privacy">Privacy</a>
        </nav>
        <Link className="tbtn" to="/login"><Icon name="lock" /><span className="long">Loan officer sign in</span><span className="short">Officer</span></Link>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="home-langs" role="radiogroup" aria-label="Language / भाषा / மொழி / భాష / ভাষা">
            <Icon name="globe" />
            {LANG_ORDER.map((c) => (
              <button key={c} role="radio" aria-checked={hl === c} className={hl === c ? 'on' : ''} lang={c} onClick={() => pick(c)}>{LANGS[c].name}</button>
            ))}
          </div>
          <p className="name-line" lang={hl}><strong>{BRAND_NATIVE[hl]}</strong>{hl !== 'en' && <span> (SayBack)</span>}<span className="sep">{HOME[hl].meaning}</span></p>
          <h1 lang={hl} className={hl === 'en' ? '' : 'indic'}>{hl === 'en' ? 'Say your loan back before you sign.' : UI[hl].introTitle}</h1>
          <p className="hero-sub" lang={hl}>{hl === 'en'
            ? 'SayBack is a voice companion for first-time borrowers. It reads the loan in their language, then listens while they explain it in their own words, so understanding is checked before the money is released.'
            : UI[hl].introSub}</p>
          <CodeEntry lang={hl} />
        </div>
        <PhoneDemo index={scene} setIndex={setScene} paused={paused} setPaused={setPaused} />
      </section>

      <section className="lang-strip" aria-label="Languages">
        <p lang={hl}>{HOME[hl].speaksIn}</p>
        <ul>{LANG_ORDER.map((c) => <li key={c} lang={c}><span>{LANGS[c].name}</span><small>{BRAND_NATIVE[c]}</small></li>)}</ul>
      </section>

      <section className="l-section" id="how">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title}><span className="step-n">{i + 1}</span><span className="step-ic"><Icon name={s.icon} /></span>
              <h3>{s.title}</h3><p>{s.text}</p></li>
          ))}
        </ol>
      </section>

      <section className="l-section" id="lenders">
        <h2>What lenders get</h2>
        <div className="features">
          <article>
            <div className="mini mini-bars" aria-hidden="true">
              <p>Weekly amount<span style={{ ['--a' as string]: '78%', ['--b' as string]: '15%' }} /></p>
              <p>Late fee<span style={{ ['--a' as string]: '64%', ['--b' as string]: '24%' }} /></p>
              <p>Total extra cost<span style={{ ['--a' as string]: '41%', ['--b' as string]: '38%' }} /></p>
            </div>
            <h3>A confusion map</h3>
            <p>See which loan term borrowers misunderstand most, so you can change how your staff explain it.</p>
          </article>
          <article>
            <div className="mini mini-seal" aria-hidden="true">
              <span className="seal ok"><Icon name="shield" />7F3A-91C2-04BE</span>
              <span className="seal bad"><Icon name="alert" />Edited after sealing</span>
            </div>
            <h3>Records that cannot be quietly changed</h3>
            <p>Each result is sealed with HMAC-SHA256. Change one word later and the record shows it.</p>
          </article>
          <article>
            <div className="mini mini-live" aria-hidden="true">
              <p><i className="ok" />Sunita Devi<span>Understood</span></p>
              <p><i className="warn" />Lakshmi Bai<span>Needs officer</span></p>
              <p><i />Fatima Shaikh<span>Waiting</span></p>
            </div>
            <h3>Live hand-over to a person</h3>
            <p>Results arrive the moment a borrower finishes. Nobody is rejected by a machine: anyone who is stuck goes to an officer.</p>
          </article>
        </div>
      </section>

      <section className="l-section" id="privacy">
        <h2>Private and secure by design</h2>
        <ul className="trust">
          <li><Icon name="mic" /><div><strong>Consent first</strong><p>Nothing is saved until the borrower says yes. Only text is kept, never audio.</p></div></li>
          <li><Icon name="lock" /><div><strong>Officer accounts</strong><p>Results are visible only to signed-in staff. Passwords are hashed with scrypt; sign-in locks after five wrong tries.</p></div></li>
          <li><Icon name="link" /><div><strong>Minimal borrower links</strong><p>A link shows only the first name and loan terms, nothing else.</p></div></li>
          <li><Icon name="shield" /><div><strong>Sealed records</strong><p>Every finished check, with the loan terms, is sealed against later edits.</p></div></li>
          <li><Icon name="globe" /><div><strong>No paid services needed</strong><p>Runs on your own server with open-source parts. Cloud AI and voice are optional.</p></div></li>
          <li><Icon name="users" /><div><strong>Full audit trail</strong><p>Sign-ins, failed sign-ins, new loans and deletions are all recorded.</p></div></li>
        </ul>
      </section>

      <section className="cta">
        <h2>Turn “I agree” into “I understood”.</h2>
        <div className="cta-actions">
          <Link className="btn primary inverse" to="/check"><Icon name="mic" />Try a practice check</Link>
          <Link className="tbtn on-dark" to="/login">Loan officer sign in<Icon name="arrow" /></Link>
        </div>
      </section>

      <footer className="l-foot">
        <span className="brand small"><BrandMark size={22} />SayBack</span>
        <span>Built for India Runs on Voice, 2026. Theme: livelihoods and small business.</span>
      </footer>
    </div>
  );
}
