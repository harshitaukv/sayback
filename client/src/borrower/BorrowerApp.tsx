import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BRAND_NATIVE, LANGS, LANG_ORDER, T, UI } from '../../../shared/strings';
import { DEFAULT_LOAN, derive, inr, type DerivedTerms } from '../../../shared/terms';
import type { LangCode, PublicCase } from '../../../shared/types';
import { api } from '../api';
import { BrandMark, Icon, type IconName } from '../components/Icon';
import { loadVoices, voiceMode, type VoiceMode } from '../voice/speech';
import { SayBackFlow } from './flow';
import { LoanVisual } from './LoanVisual';
import { Orb } from './Orb';
import { Slip } from './Slip';

// Highlights every number the borrower said, so a misheard amount is easy to spot.
function Highlighted({ text }: { text: string }) {
  const parts = text.split(/([\d०-९০-৯౦-౯௦-௯][\d,०-९০-৯౦-౯௦-௯]*)/g);
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}</>;
}

/** /check for a practice loan, /c/:token for a borrower's own loan. */
export function BorrowerPage() {
  const { token } = useParams();
  const [loan, setLoan] = useState<{ terms: DerivedTerms; pub: PublicCase | null } | null>(token ? null : { terms: derive(DEFAULT_LOAN), pub: null });
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<LangCode | null>(null);
  const hl: LangCode = lang ?? loan?.pub?.lang ?? 'en';
  useEffect(() => {
    if (!token) return;
    api.publicCase(token).then((pub) => setLoan({ terms: pub.terms, pub })).catch((e: Error) => setError(e.message));
  }, [token]);

  return (
    <div className="borrower-shell">
      <header className="b-top">
        <Link className="brand" to="/" aria-label="SayBack home"><BrandMark size={30} /><span>SayBack</span>
          {hl !== 'en' && <span className="brand-native static" lang={hl}>{BRAND_NATIVE[hl]}</span>}</Link>
        {loan && !loan.pub && <span className="chip" lang={hl}>{UI[hl].practice}</span>}
        <Link className="text-btn" to="/" lang={hl}>{UI[hl].exit}</Link>
      </header>
      {error ? (
        <main className="stage">
          <div className="empty-state"><Icon name="alert" /><h1>This loan link did not open</h1><p>{error}</p>
            <Link className="btn primary" to="/">Enter a code instead</Link></div>
        </main>
      ) : !loan ? (
        <main className="stage"><p className="muted loading">Opening your loan…</p></main>
      ) : (
        <BorrowerApp key={token ?? 'practice'} terms={loan.terms} token={token ?? null} pub={loan.pub} onLang={setLang} />
      )}
    </div>
  );
}

function BorrowerApp({ terms, token, pub, onLang }: { terms: DerivedTerms; token: string | null; pub: PublicCase | null; onLang: (l: LangCode | null) => void }) {
  const params = new URLSearchParams(window.location.search);
  const flow = useMemo(() => new SayBackFlow({
    terms, caseToken: token, firstName: pub?.firstName ?? null, presetLang: pub?.lang ?? null,
    fast: params.has('fast'), demo: params.has('demo') || undefined,
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const s = useSyncExternalStore(flow.subscribe, flow.getSnapshot);
  const lang: LangCode = s.lang ?? pub?.lang ?? 'en';
  useEffect(() => { onLang(s.lang); }, [s.lang, onLang]);
  const u = UI[lang];
  const t = T[lang];
  const bindLevel = useCallback((sink: ((l: number) => void) | null) => { flow.levelSink = sink; }, [flow]);
  const [voices, setVoices] = useState<Record<LangCode, VoiceMode> | null>(null);

  useEffect(() => {
    void loadVoices().then(() => setVoices(Object.fromEntries(LANG_ORDER.map((c) => [c, voiceMode(c)])) as Record<LangCode, VoiceMode>));
    return () => flow.reset();
  }, [flow]);

  const coins: { label: string; icon: IconName }[] = [
    { label: u.coinWeekly, icon: 'calendar' }, { label: u.coinLate, icon: 'clock' }, { label: u.coinExtra, icon: 'rupee' },
  ];
  const loanLines = [
    { k: u.lnBorrow, v: inr(terms.principal), sub: u.lnWeeks.replace('{weeks}', String(terms.weeks)) },
    { k: u.lnHand, v: inr(terms.receive), sub: `− ${inr(terms.fee)}` },
    { k: u.lnWeekly, v: inr(terms.weekly), sub: `${u.lnTotal} ${inr(terms.total)}` },
    { k: u.lnLate, v: inr(terms.lateFee), sub: '' },
  ];

  return (
    <main className={`stage${s.slip ? ' done' : ''}`}>
      <ol className="coins" aria-label="Progress">
        {coins.map((c, i) => {
          const st = s.coins[i];
          const glyph: IconName = st === 'done' ? 'check' : st === 'help' ? 'phone' : c.icon;
          return (
            <li key={i} className={`coin ${st}`} aria-current={st === 'now' ? 'step' : undefined}>
              <span className="coin-disc"><Icon name={glyph} /></span><span>{c.label}</span>
            </li>
          );
        })}
      </ol>

      <section className="speaker" aria-live="polite">
        <h1 className="caption" lang={lang}>{s.caption}</h1>
        {s.sub && <p className="sub" lang={lang}>{s.sub}</p>}
      </section>

      {s.scene !== null && <LoanVisual terms={terms} scene={s.scene} u={u} focus={s.focus} lang={lang} />}

      {(s.speaking || s.tour) && (
        <div className="skip-bar" lang={lang}>
          {s.tour && <button className="skip-tour" onClick={flow.skipTour}><Icon name="check" />{u.skipTour}</button>}
          {s.speaking && <button className="skip-btn" onClick={flow.skip} aria-label={u.skip}>{u.skip}<Icon name="skipnext" /></button>}
        </div>
      )}

      {s.fact !== null ? (
        <section className="loan-card compact" aria-label={u.yourLoan} lang={lang}>
          <p className="loan-card-title"><Icon name="rupee" />{u.yourLoan}</p>
          <ul>
            {loanLines.map((l, i) => (
              <li key={i} className={i === s.fact ? 'on' : i < s.fact! ? 'seen' : ''}>
                <span className="lk">{l.k}</span>
                <span className="lv">{l.v}</span>
                {l.sub && <span className="ls">{l.sub}</span>}
              </li>
            ))}
          </ul>
        </section>
      ) : !s.slip && s.scene === null && <Orb state={s.orb} label={s.orbLabel} meterLive={s.meterLive} bindLevel={bindLevel} />}

      {s.heard && s.heard.text && (
        <section className="heard" aria-live="polite">
          <p className="heard-label">{u.heardLabel}</p>
          <p className={`heard-text${s.heard.live ? ' live' : ''}`}><Highlighted text={s.heard.text} /></p>
        </section>
      )}

      <div className="actions">
        {s.actions === 'start' && <button className="btn primary" onClick={flow.start}><Icon name="mic" />{u.start}</button>}
        {s.actions === 'languages' && (
          <div className="lang-grid">
            {LANG_ORDER.map((code) => (
              <button key={code} className={`btn lang${code === pub?.lang ? ' suggested' : ''}`} onClick={() => flow.tapLanguage(code)} lang={code}>
                <span className="lang-native">{LANGS[code].name}</span>
                <span className="lang-latin">{LANGS[code].latin}</span>
                {code === pub?.lang && <span className="lang-tag">{UI[code].suggested}</span>}
                {voices && voices[code] === 'none' && <span className="lang-tag quiet">{UI[code].textOnly}</span>}
              </button>
            ))}
          </div>
        )}
        {(s.actions === 'yesno' || s.actions === 'yesno+officer') && (
          <>
            <button className="btn yes" onClick={() => flow.tapYesNo('yes')}><Icon name="check" />{t.yes}</button>
            <button className="btn no" onClick={() => flow.tapYesNo('no')}><Icon name="x" />{t.no}</button>
          </>
        )}
        {(s.actions === 'understood' || s.actions === 'understood+officer') && (
          <>
            <button className="btn yes" onClick={flow.tapContinue}><Icon name="check" />{u.continueBtn}</button>
            <button className="btn again" onClick={flow.tapAgain}><Icon name="refresh" />{u.again}</button>
          </>
        )}
        {(s.actions === 'officer' || s.actions === 'yesno+officer' || s.actions === 'understood+officer') && (
          <button className="btn officer" onClick={flow.tapOfficer}><Icon name="phone" />{t.officer}</button>
        )}
      </div>

      {s.slip && <Slip slip={s.slip} lang={lang} terms={terms} myLink={token ? `/my/${token}` : '/my/practice'} onAgain={() => { flow.reset(); flow.start(); }} />}
      {s.notice && <p className="notice" role="alert" lang={lang}><Icon name="info" /><span>{s.notice}</span></p>}

      <details className="helper">
        <summary>Demo helper: try it without a microphone</summary>
        <p>For judges and testing. Each button sends a pretend answer to whatever SayBack is waiting for.</p>
        <label className="check">
          <input type="checkbox" checked={s.demo} onChange={(e) => flow.setDemo(e.target.checked)} />
          Do not use the microphone
        </label>
        <div className="helper-btns">
          <button type="button" onClick={() => flow.simulate('right')}>Right answer</button>
          <button type="button" onClick={() => flow.simulate('partly')}>Partly right</button>
          <button type="button" onClick={() => flow.simulate('wrong')}>Wrong answer</button>
          <button type="button" onClick={() => flow.simulate('noisy')}>Noisy or unclear</button>
          <button type="button" onClick={() => flow.simulate('silent')}>Silence</button>
        </div>
      </details>
    </main>
  );
}
