/*
 * The borrower's loan companion, after the understanding check: what is paid, what is next, answers to common
 * questions, a picture to share with family, and their rights under RBI rules. All in their language.
 * /my/:token is a real loan (payments are saved and the officer sees them). /my/practice stays on this phone.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { askIntent, CT, fmt, type AskIntent, type CompanionText } from '../../../shared/companion';
import { extractNumbers } from '../../../shared/logic';
import { schedule, daysBetween, type ScheduleItem } from '../../../shared/offer';
import { BRAND_NATIVE, LANGS, LANG_ORDER, UI } from '../../../shared/strings';
import { DEFAULT_LOAN, derive, inr, type DerivedTerms } from '../../../shared/terms';
import type { LangCode } from '../../../shared/types';
import { api } from '../api';
import { BrandMark, Icon, type IconName } from '../components/Icon';
import { listenOnce, loadVoices, Recognition, speak, stopSpeaking } from '../voice/speech';
import { CostBars, CountUp } from './LoanVisual';

type Tab = 'loan' | 'ask' | 'share' | 'rights';
const DAY = 86_400_000;

// ---------- saved loans and the practice loan, kept on this phone ----------
export interface SavedLoan { token: string; firstName: string; savedAt: number }
const SAVED_KEY = 'sayback-my-loans';
const PRACTICE_KEY = 'sayback-practice-loan';
export function savedLoans(): SavedLoan[] {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]') as SavedLoan[]; } catch { return []; }
}
export function rememberLoan(token: string, firstName: string): void {
  try {
    const rest = savedLoans().filter((l) => l.token !== token);
    localStorage.setItem(SAVED_KEY, JSON.stringify([{ token, firstName, savedAt: Date.now() }, ...rest].slice(0, 5)));
  } catch { /* private mode */ }
}
function practiceState(): { startAt: number; paid: number[] } {
  try {
    const v = JSON.parse(localStorage.getItem(PRACTICE_KEY) || 'null') as { startAt: number; paid: number[] } | null;
    if (v && typeof v.startAt === 'number') return v;
  } catch { /* fall through */ }
  // A practice loan that started 18 days ago, with week 1 paid, so week 2 shows as late.
  const fresh = { startAt: Date.now() - 18 * DAY, paid: [1] };
  try { localStorage.setItem(PRACTICE_KEY, JSON.stringify(fresh)); } catch { /* private mode */ }
  return fresh;
}
const homeLang = (): LangCode => {
  try { const v = localStorage.getItem('sayback-home-lang'); return (v && v in LANGS ? v : 'en') as LangCode; } catch { return 'en'; }
};

interface Loaded { terms: DerivedTerms; startAt: number; paid: number[]; firstName: string | null; lang: LangCode | null }

export function MyLoanPage() {
  const { token } = useParams();
  const practice = !token || token === 'practice';
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<LangCode | null>(null);

  useEffect(() => {
    if (practice) {
      const p = practiceState();
      setData({ terms: derive(DEFAULT_LOAN), startAt: p.startAt, paid: p.paid, firstName: null, lang: null });
      return;
    }
    api.publicCase(token!).then((pub) => {
      rememberLoan(token!, pub.firstName);
      setData({ terms: pub.terms, startAt: pub.startAt, paid: pub.paidWeeks, firstName: pub.firstName, lang: pub.lang });
    }).catch((e: Error) => setError(e.message));
  }, [token, practice]);

  const l: LangCode = lang ?? data?.lang ?? homeLang();
  useEffect(() => { document.documentElement.lang = LANGS[l].bcp; }, [l]);

  const setPaid = useCallback(async (week: number, paid: boolean) => {
    if (!data) return;
    if (practice) {
      const next = paid ? [...new Set([...data.paid, week])].sort((a, b) => a - b) : data.paid.filter((w) => w !== week);
      try { localStorage.setItem(PRACTICE_KEY, JSON.stringify({ startAt: data.startAt, paid: next })); } catch { /* private mode */ }
      setData({ ...data, paid: next });
    } else {
      const r = await api.setPaid(token!, week, paid);
      setData({ ...data, paid: r.paidWeeks });
    }
  }, [data, practice, token]);

  return (
    <div className="borrower-shell my-shell">
      <header className="b-top">
        <Link className="brand" to="/" aria-label="SayBack home"><BrandMark size={30} /><span>SayBack</span>
          {l !== 'en' && <span className="brand-native static" lang={l}>{BRAND_NATIVE[l]}</span>}</Link>
        {practice && <span className="chip" lang={l}>{UI[l].practice}</span>}
        <Link className="text-btn" to="/" lang={l}>{UI[l].exit}</Link>
      </header>
      {error ? (
        <main className="stage">
          <div className="empty-state"><Icon name="alert" /><h1>This loan link did not open</h1><p>{error}</p>
            <Link className="btn primary" to="/">Go to the home page</Link></div>
        </main>
      ) : !data ? (
        <main className="stage"><p className="muted loading">Opening your loan…</p></main>
      ) : (
        <Companion data={data} lang={l} onLang={setLang} practice={practice} token={practice ? null : token!} setPaid={setPaid} />
      )}
    </div>
  );
}

function Companion({ data, lang, onLang, practice, token, setPaid }: {
  data: Loaded; lang: LangCode; onLang: (l: LangCode) => void; practice: boolean; token: string | null;
  setPaid: (week: number, paid: boolean) => Promise<void>;
}) {
  const c = CT[lang];
  const [tab, setTab] = useState<Tab>(() => (['loan', 'ask', 'share', 'rights'].includes(location.hash.slice(1)) ? location.hash.slice(1) as Tab : 'loan'));
  useEffect(() => { history.replaceState(null, '', `#${tab}`); }, [tab]);
  useEffect(() => { void loadVoices(); return () => stopSpeaking(); }, []);
  const tabs: { id: Tab; label: string; icon: IconName; tone: string }[] = [
    { id: 'loan', label: c.tabLoan, icon: 'wallet', tone: 'get' },
    { id: 'ask', label: c.tabAsk, icon: 'chat', tone: 'violet' },
    { id: 'share', label: c.tabShare, icon: 'share', tone: 'week' },
    { id: 'rights', label: c.tabRights, icon: 'shield', tone: 'late' },
  ];
  return (
    <main className="my-main" lang={lang}>
      <div className="my-head">
        <div>
          <h1>{c.myLoan}{data.firstName ? <span className="my-name">, {data.firstName}</span> : null}</h1>
          <p className="muted">{inr(data.terms.principal)} · {data.terms.weeks} × {inr(data.terms.weekly)}</p>
        </div>
        <label className="lang-select"><Icon name="globe" />
          <select value={lang} onChange={(e) => onLang(e.target.value as LangCode)} aria-label="Language">
            {LANG_ORDER.map((k) => <option key={k} value={k}>{LANGS[k].name}</option>)}
          </select>
        </label>
      </div>
      <nav className="my-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`my-tab tone-${t.tone}${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
      </nav>
      {practice && <p className="my-practice"><Icon name="info" />{c.practiceNote}</p>}
      {tab === 'loan' && <LoanTab data={data} c={c} lang={lang} setPaid={setPaid} />}
      {tab === 'ask' && <AskTab data={data} c={c} lang={lang} />}
      {tab === 'share' && <ShareTab data={data} c={c} lang={lang} />}
      {tab === 'rights' && <RightsTab c={c} />}
      <div className="my-foot">
        <Link className="btn ghost" to={`/offer`}><Icon name="scale" />{c.tabOffer}</Link>
        <Link className="btn ghost" to={token ? `/c/${token}` : '/check'}><Icon name="refresh" />{UI[lang].startAgain}</Link>
        <InstallButton c={c} />
      </div>
    </main>
  );
}

// ---------- helpers shared by the tabs ----------
function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  return now;
}
function dateText(t: number, lang: LangCode, long = false): string {
  return new Intl.DateTimeFormat(LANGS[lang].bcp, long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' }).format(t);
}
function whenText(due: number, now: number, c: CompanionText): string {
  const d = daysBetween(now, due);
  if (d === 0) return c.today;
  if (d === 1) return c.tomorrow;
  if (d < 0) return fmt(c.daysLate, { d: -d });
  return fmt(c.inDays, { d });
}
function useLoanMath(data: Loaded, now: number) {
  return useMemo(() => {
    const items = schedule(data.startAt, data.terms.weeks, data.paid, now);
    const paidCount = items.filter((i) => i.paid).length;
    const next = items.find((i) => !i.paid) ?? null;
    const late = items.filter((i) => i.state === 'late');
    return { items, paidCount, next, late, paidAmt: paidCount * data.terms.weekly, leftAmt: (data.terms.weeks - paidCount) * data.terms.weekly };
  }, [data, now]);
}

function SpeakBtn({ text, lang, label }: { text: string; lang: LangCode; label: string }) {
  const [on, setOn] = useState(false);
  return (
    <button className={`btn small speak${on ? ' on' : ''}`} onClick={async () => {
      if (on) { stopSpeaking(); setOn(false); return; }
      setOn(true); await speak(text, lang); setOn(false);
    }}><Icon name="speaker" />{label}</button>
  );
}

// ---------- Loan tab ----------
function LoanTab({ data, c, lang, setPaid }: { data: Loaded; c: CompanionText; lang: LangCode; setPaid: (w: number, p: boolean) => Promise<void> }) {
  const now = useNow();
  const m = useLoanMath(data, now);
  const [ask, setAsk] = useState<ScheduleItem | null>(null);
  const [busy, setBusy] = useState(false);
  const R = 52, C = 2 * Math.PI * R;
  const share = m.paidCount / data.terms.weeks;
  const nextText = m.next ? fmt(c.speakNext, { amount: inr(data.terms.weekly), n: m.next.week, date: dateText(m.next.due, lang, true) }) : c.allPaid;

  return (
    <section className="my-panel">
      <div className="progress-card">
        <svg className="pring" viewBox="0 0 128 128" role="img" aria-label={fmt(c.paidOf, { paid: m.paidCount, weeks: data.terms.weeks })}>
          <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--c-get)" /><stop offset="1" stopColor="var(--c-week)" /></linearGradient></defs>
          <circle cx="64" cy="64" r={R} fill="none" className="ring-track" strokeWidth="14" />
          <circle cx="64" cy="64" r={R} fill="none" stroke="url(#ringGrad)" strokeWidth="14" strokeLinecap="round" transform="rotate(-90 64 64)"
            strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - share)).toFixed(1)} className="ring-bar" />
          <text x="64" y="62" textAnchor="middle" className="ring-big">{m.paidCount}/{data.terms.weeks}</text>
          <text x="64" y="82" textAnchor="middle" className="ring-small">{Math.round(share * 100)}%</text>
        </svg>
        <div className="progress-text">
          <p className="progress-title">{fmt(c.paidOf, { paid: m.paidCount, weeks: data.terms.weeks })}</p>
          <div className="money-pair">
            <div className="money get"><small>{c.amountPaid}</small><strong><CountUp to={m.paidAmt} ms={800} /></strong></div>
            <div className="money left"><small>{c.amountLeft}</small><strong><CountUp to={m.leftAmt} ms={800} /></strong></div>
          </div>
          <div className="split-bar" aria-hidden="true">
            <span className="seg-paid" style={{ width: `${share * 100}%` }} />
            <span className="seg-left" style={{ width: `${(1 - share) * 100}%` }} />
          </div>
        </div>
      </div>

      {m.next ? (
        <div className={`next-card state-${m.next.state}`}>
          <div className="next-date" aria-hidden="true">
            <span className="nd-month">{new Intl.DateTimeFormat(LANGS[lang].bcp, { month: 'short' }).format(m.next.due)}</span>
            <span className="nd-day">{new Date(m.next.due).getDate()}</span>
          </div>
          <div className="next-body">
            <small>{c.nextTitle}</small>
            <strong className="next-amt">{inr(data.terms.weekly)}</strong>
            <span>{fmt(c.dueOn, { n: m.next.week, date: dateText(m.next.due, lang, true) })}</span>
            <span className="next-when">{whenText(m.next.due, now, c)}</span>
          </div>
          <SpeakBtn text={nextText} lang={lang} label={c.listen} />
        </div>
      ) : (
        <div className="next-card state-paid done"><Icon name="check" /><strong>{c.allPaid}</strong></div>
      )}

      {m.late.length > 0 && data.terms.lateFee > 0 && (
        <p className="late-warn" role="alert"><Icon name="alert" />
          <span>{fmt(c.lateWarn, { n: m.late[0].week, fee: inr(data.terms.lateFee) })}</span></p>
      )}

      <div className="cal-head">
        <h2><Icon name="calendar" />{c.calendar}</h2>
        <button className="btn small ghost" onClick={() => downloadIcs(data, c, lang, m.items)}><Icon name="download" />{c.addCal}</button>
      </div>
      <p className="muted small">{c.tapWeek}</p>
      <div className="week-grid">
        {m.items.map((i) => (
          <button key={i.week} className={`cal-wk st-${i.state}`} onClick={() => setAsk(i)} aria-label={`${i.week} ${dateText(i.due, lang)} ${i.state}`}>
            <span className="wk-n">{i.week}</span>
            <span className="wk-d">{dateText(i.due, lang)}</span>
            {i.paid ? <Icon name="check" className="ic wk-ic" /> : i.state === 'late' ? <Icon name="alert" className="ic wk-ic" /> : null}
          </button>
        ))}
      </div>
      <div className="cal-legend">
        <span><i className="dot st-paid" />{c.legendPaid}</span><span><i className="dot st-late" />{c.legendLate}</span>
        <span><i className="dot st-soon" />{c.legendSoon}</span><span><i className="dot st-later" />{c.legendLater}</span>
      </div>

      {ask && (
        <div className="sheet-backdrop" onClick={() => setAsk(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{ask.paid ? `${c.legendPaid} ✓` : fmt(c.confirmPaid, { n: ask.week })}</h3>
            <p className="muted">{inr(data.terms.weekly)} · {dateText(ask.due, lang, true)}</p>
            <div className="sheet-btns">
              {ask.paid
                ? <button className="btn no" disabled={busy} onClick={async () => { setBusy(true); await setPaid(ask.week, false).finally(() => setBusy(false)); setAsk(null); }}><Icon name="x" />{c.notPaid}</button>
                : <button className="btn yes" disabled={busy} onClick={async () => { setBusy(true); await setPaid(ask.week, true).finally(() => setBusy(false)); setAsk(null); }}><Icon name="check" />{c.yesPaid}</button>}
              <button className="btn ghost" onClick={() => setAsk(null)}>{c.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** A calendar file with a reminder for every unpaid week, the morning before and on the day. */
function downloadIcs(data: Loaded, c: CompanionText, lang: LangCode, items: ScheduleItem[]) {
  const d8 = (t: number) => { const d = new Date(t); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SayBack//Loan reminders//EN', 'CALSCALE:GREGORIAN'];
  for (const i of items.filter((x) => !x.paid)) {
    lines.push('BEGIN:VEVENT', `UID:sayback-${data.startAt}-${i.week}@sayback.app`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d8(i.due)}`, `DTEND;VALUE=DATE:${d8(i.due + DAY)}`,
      `SUMMARY:${esc(fmt(c.calEvent, { amount: inr(data.terms.weekly), n: i.week }))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15H', `DESCRIPTION:${esc(fmt(c.calEvent, { amount: inr(data.terms.weekly), n: i.week }))}`, 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `sayback-loan-${lang}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Ask tab ----------
interface Answer { intent: AskIntent | null; asked: string; text: string; n?: number }

function AskTab({ data, c, lang }: { data: Loaded; c: CompanionText; lang: LangCode }) {
  const now = useNow();
  const m = useLoanMath(data, now);
  const t = data.terms;
  const [ans, setAns] = useState<Answer | null>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const stopRef = useRef<() => void>(() => undefined);
  useEffect(() => () => stopRef.current(), []);

  const answer = useCallback((intent: AskIntent | null, asked: string, spokenN?: number) => {
    let text = c.aUnknown; let n: number | undefined;
    if (intent === 'miss') {
      n = Math.min(Math.max(spokenN ?? 2, 1), t.weeks);
      text = fmt(c.aMiss, { n, late: inr(n * t.lateFee), total: inr(t.total + n * t.lateFee) });
    } else if (intent === 'left') {
      text = m.leftAmt === 0 ? c.aDone : fmt(c.aLeft, { paid: inr(m.paidAmt), left: inr(m.leftAmt), weeks: t.weeks - m.paidCount });
    } else if (intent === 'next') {
      text = m.next ? fmt(c.speakNext, { amount: inr(t.weekly), n: m.next.week, date: dateText(m.next.due, lang, true) }) : c.allPaid;
    } else if (intent === 'cost') {
      text = fmt(c.aCost, { receive: inr(t.receive), total: inr(t.total), extra: inr(t.extra), interest: inr(t.interest), fee: inr(t.fee) });
    } else if (intent === 'early') text = c.aEarly;
    else if (intent === 'fee') text = c.aFee;
    setAns({ intent, asked, text, n });
    void speak(text, lang);
  }, [c, t, m, lang]);

  const chips: { id: AskIntent; q: string; tone: string }[] = [
    { id: 'miss', q: c.qMiss, tone: 'late' }, { id: 'left', q: c.qLeft, tone: 'get' }, { id: 'next', q: c.qNext, tone: 'week' },
    { id: 'cost', q: c.qCost, tone: 'int' }, { id: 'early', q: c.qEarly, tone: 'violet' }, { id: 'fee', q: c.qFee, tone: 'fee' },
  ];

  const mic = async () => {
    if (listening) { stopRef.current(); return; }
    stopSpeaking(); setHeard(''); setListening(true);
    const l = listenOnce(lang, setHeard);
    stopRef.current = l.stop;
    const said = await l.done;
    setListening(false);
    if (!said.trim()) return;
    const nums = extractNumbers(said).filter((x) => x > 0 && x <= 52);
    answer(askIntent(said), said, nums[0]);
  };

  return (
    <section className="my-panel">
      <h2 className="panel-title"><Icon name="chat" />{c.askTitle}</h2>
      <p className="muted">{c.askHint}</p>
      <div className="ask-mic-row">
        <button className={`mic-btn${listening ? ' live' : ''}`} onClick={mic} disabled={!Recognition} aria-label={c.askMic}>
          <Icon name="mic" />
        </button>
        <span className="muted">{listening ? (heard || '…') : c.askMic}</span>
      </div>
      <div className="ask-chips">
        {chips.map((q) => <button key={q.id} className={`ask-chip tone-${q.tone}`} onClick={() => answer(q.id, q.q)}>{q.q}</button>)}
      </div>
      {ans && (
        <div className={`answer-card tone-${chips.find((x) => x.id === ans.intent)?.tone ?? 'violet'}`} aria-live="polite">
          <p className="asked"><small>{c.youAsked}</small> “{ans.asked}”</p>
          <AnswerPicture a={ans} data={data} m={m} lang={lang} />
          <p className="answer-text">{ans.text}</p>
          <SpeakBtn text={ans.text} lang={lang} label={c.listen} />
        </div>
      )}
    </section>
  );
}

function AnswerPicture({ a, data, m, lang }: { a: Answer; data: Loaded; m: ReturnType<typeof useLoanMath>; lang: LangCode }) {
  const t = data.terms; const u = UI[lang];
  if (a.intent === 'miss' && a.n) {
    return (
      <div className="pic-miss">
        <div className="miss-tiles">
          {Array.from({ length: a.n }, (_, i) => <span key={i} className="miss-tile"><small>{u.vWeek} ✗</small><strong>+{inr(t.lateFee)}</strong></span>)}
        </div>
        <div className="miss-sum"><span>{inr(t.total)}</span><span className="op">+</span><span className="late">{inr(a.n * t.lateFee)}</span><span className="op">=</span><strong>{inr(t.total + a.n * t.lateFee)}</strong></div>
      </div>
    );
  }
  if (a.intent === 'left') {
    const share = m.paidCount / t.weeks;
    return (
      <div className="pic-left">
        <div className="split-bar big"><span className="seg-paid" style={{ width: `${share * 100}%` }}>{share > .15 ? inr(m.paidAmt) : ''}</span>
          <span className="seg-left" style={{ width: `${(1 - share) * 100}%` }}>{share < .85 ? inr(m.leftAmt) : ''}</span></div>
      </div>
    );
  }
  if (a.intent === 'next' && m.next) {
    return (
      <div className="pic-next"><span className="nd-month">{new Intl.DateTimeFormat(LANGS[lang].bcp, { weekday: 'long' }).format(m.next.due)}</span>
        <strong>{dateText(m.next.due, lang)}</strong><span className="next-amt">{inr(t.weekly)}</span></div>
    );
  }
  if (a.intent === 'cost') return <CostBars terms={t} u={u} />;
  if (a.intent === 'early' || a.intent === 'fee') return <div className="pic-rule"><Icon name="shield" /><span>RBI</span></div>;
  return null;
}

// ---------- Share tab ----------
function ShareTab({ data, c, lang }: { data: Loaded; c: CompanionText; lang: LangCode }) {
  const t = data.terms;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const text = fmt(c.shareText, { principal: inr(t.principal), weekly: inr(t.weekly), weeks: t.weeks, receive: inr(t.receive), total: inr(t.total), extra: inr(t.extra), lateFee: inr(t.lateFee) });

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    drawSummary(cv, data, c, lang);
    cv.toBlob((b) => { if (b) setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); }, 'image/png');
  }, [data, c, lang]);

  const sharePic = async () => {
    const cv = canvasRef.current; if (!cv) return;
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
    if (!blob) return;
    const file = new File([blob], 'my-loan.png', { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try { await nav.share({ files: [file], text, title: c.picTitle }); return; } catch { /* cancelled */ return; }
    }
    if (url) { const a = document.createElement('a'); a.href = url; a.download = 'my-loan.png'; a.click(); }
  };

  return (
    <section className="my-panel">
      <h2 className="panel-title"><Icon name="share" />{c.shareTitle}</h2>
      <p className="muted">{c.shareSub}</p>
      <canvas ref={canvasRef} width={1080} height={1350} className="share-canvas" aria-label={text} />
      <div className="share-btns">
        <button className="btn primary" onClick={sharePic}><Icon name="share" />{c.shareBtn}</button>
        {url && <a className="btn ghost" href={url} download="my-loan.png"><Icon name="download" />{c.download}</a>}
        <a className="btn whatsapp" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><Icon name="chat" />{c.whatsapp}</a>
      </div>
    </section>
  );
}

/** Draws the loan as a tall picture that reads well on a phone, in the borrower's language. */
function drawSummary(cv: HTMLCanvasElement, data: Loaded, c: CompanionText, lang: LangCode) {
  const g = cv.getContext('2d'); if (!g) return;
  const t = data.terms; const u = UI[lang];
  const W = cv.width, H = cv.height;
  const css = getComputedStyle(document.documentElement);
  const col = (v: string, f: string) => css.getPropertyValue(v).trim() || f;
  const GET = col('--c-get', '#1b8a5a'), FEE = col('--c-fee', '#d6392f'), WEEK = col('--c-week', '#0b7a99'),
    LATE = col('--c-late', '#c2266a'), INT = col('--c-int', '#ef8d00'), VIO = col('--c-violet', '#6a4cc2');
  const font = (w: number, s: number) => `${w} ${s}px "DM Sans", "Noto Sans", "Nirmala UI", system-ui, sans-serif`;
  const round = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

  g.fillStyle = '#fffaf3'; g.fillRect(0, 0, W, H);
  const grad = g.createLinearGradient(0, 0, W, 300);
  grad.addColorStop(0, VIO); grad.addColorStop(.55, WEEK); grad.addColorStop(1, GET);
  g.fillStyle = grad; round(0, 0, W, 300, 0); g.fill();
  g.fillStyle = '#fff'; g.font = font(700, 64); g.fillText(c.picTitle, 72, 150);
  g.font = font(500, 38); g.globalAlpha = .9;
  g.fillText(`${data.firstName ? data.firstName + ' · ' : ''}${inr(t.principal)} · ${t.weeks} × ${inr(t.weekly)}`, 72, 220);
  g.globalAlpha = 1;

  const rows: [string, string, string][] = [
    [u.vGet, inr(t.receive), GET], [u.vPayBack, inr(t.total), WEEK],
    [c.fInst, `${inr(t.weekly)} × ${t.weeks}`, VIO], [u.vExtra, inr(t.extra), INT],
    [u.vLateEach, inr(t.lateFee), LATE],
  ];
  let y = 360;
  for (const [label, val, color] of rows) {
    g.fillStyle = '#fff'; round(60, y, W - 120, 132, 28); g.fill();
    g.fillStyle = color; round(60, y, 18, 132, 9); g.fill();
    g.fillStyle = '#4a4560'; g.font = font(500, 36); g.fillText(label, 110, y + 56);
    g.fillStyle = color; g.font = font(700, 52); g.textAlign = 'right'; g.fillText(val, W - 100, y + 98); g.textAlign = 'left';
    y += 150;
  }
  // get vs pay back bars
  const bx = 110, bw = W - 220, scale = bw / t.total;
  y += 20;
  g.fillStyle = GET; round(bx, y, t.receive * scale, 40, 12); g.fill();
  y += 60;
  g.fillStyle = GET; g.globalAlpha = .45; round(bx, y, t.receive * scale, 40, 12); g.fill(); g.globalAlpha = 1;
  if (t.fee > 0) { g.fillStyle = FEE; round(bx + t.receive * scale + 4, y, t.fee * scale - 4, 40, 8); g.fill(); }
  g.fillStyle = INT; round(bx + (t.receive + t.fee) * scale + 4, y, t.interest * scale - 4, 40, 12); g.fill();
  g.fillStyle = '#8a8599'; g.font = font(500, 30); g.fillText(c.picFoot, 72, H - 60);
  g.textAlign = 'right'; g.fillText(dateText(Date.now(), lang, false), W - 72, H - 60); g.textAlign = 'left';
}

// ---------- Rights tab ----------
function RightsTab({ c }: { c: CompanionText }) {
  const cards: { t: string; b: string; icon: IconName; tone: string }[] = [
    { t: c.r1t, b: c.r1b, icon: 'globe', tone: 'week' }, { t: c.r2t, b: c.r2b, icon: 'search', tone: 'fee' },
    { t: c.r3t, b: c.r3b, icon: 'check', tone: 'get' }, { t: c.r4t, b: c.r4b, icon: 'scale', tone: 'int' },
    { t: c.r5t, b: c.r5b, icon: 'shield', tone: 'violet' }, { t: c.r6t, b: c.r6b, icon: 'phone', tone: 'late' },
  ];
  return (
    <section className="my-panel">
      <h2 className="panel-title"><Icon name="shield" />{c.rTitle}</h2>
      <p className="muted">{c.rSub}</p>
      <div className="rights-grid">
        {cards.map((r) => (
          <article key={r.t} className={`right-card tone-${r.tone}`}>
            <span className="rc-ic"><Icon name={r.icon} /></span>
            <h3>{r.t}</h3><p>{r.b}</p>
          </article>
        ))}
      </div>
      <div className="rights-actions">
        <a className="btn primary" href="tel:14448"><Icon name="phone" />{c.call}</a>
        <a className="btn ghost" href="https://cms.rbi.org.in" target="_blank" rel="noreferrer"><Icon name="link" />{c.portal}</a>
      </div>
      <p className="muted small">{c.rNote} <a href="https://www.rbi.org.in" target="_blank" rel="noreferrer">rbi.org.in</a></p>
    </section>
  );
}

// ---------- install as an app ----------
interface InstallEvent extends Event { prompt: () => Promise<void> }
let deferred: InstallEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; });
}
export function InstallButton({ c }: { c: CompanionText }) {
  const [can, setCan] = useState(!!deferred);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); deferred = e as InstallEvent; setCan(true); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  if (!can) return null;
  return <button className="btn ghost" title={c.installSub} onClick={async () => { await deferred?.prompt(); deferred = null; setCan(false); }}><Icon name="download" />{c.install}</button>;
}
