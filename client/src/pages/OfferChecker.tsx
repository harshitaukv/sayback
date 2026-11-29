/*
 * Offer checker: before signing, a borrower (or a family member) types or speaks the numbers from a loan offer
 * and sees what it really costs. Two offers side by side show which one is cheaper. Optional monthly income
 * shows how much of it the instalments take, against the RBI 50% limit for microfinance.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CT, fmt, type CompanionText } from '../../../shared/companion';
import { extractNumbers } from '../../../shared/logic';
import { checkOffer, GUIDE, offerProblem, PERIODS_PER_YEAR, type Frequency, type Offer, type OfferFlag } from '../../../shared/offer';
import { BRAND_NATIVE, LANGS, LANG_ORDER, UI } from '../../../shared/strings';
import { inr } from '../../../shared/terms';
import type { LangCode } from '../../../shared/types';
import { BrandMark, Icon } from '../components/Icon';
import { CostBars } from '../borrower/LoanVisual';
import { listenOnce, loadVoices, Recognition, speak, stopSpeaking } from '../voice/speech';

const AFFORD: Record<LangCode, { title: string; income: string; share: string; ok: string; warn: string; bad: string; note: string }> = {
  en: { title: 'Can I afford this?', income: 'Household income per month (optional)', share: 'Instalments take {v}% of monthly income',
    ok: 'This fits within your income.', warn: 'This takes a big part of your income. Leave room for food, rent and school.',
    bad: 'This is more than half your household income. RBI rules for microfinance do not allow that.', note: 'Add other loan payments to the income check too.' },
  hi: { title: 'क्या मैं यह चुका पाऊँगा?', income: 'परिवार की मासिक आय (वैकल्पिक)', share: 'किस्तें मासिक आय का {v}% लेती हैं',
    ok: 'यह आपकी आय में ठीक बैठता है।', warn: 'यह आपकी आय का बड़ा हिस्सा है। खाने, किराए और स्कूल के लिए पैसे बचाइए।',
    bad: 'यह परिवार की आय के आधे से ज़्यादा है। माइक्रोफ़ाइनेंस के RBI नियम इसकी अनुमति नहीं देते।', note: 'आय की जाँच में दूसरे लोन की किस्तें भी जोड़िए।' },
  mr: { title: 'मला हे परवडेल का?', income: 'कुटुंबाचे मासिक उत्पन्न (ऐच्छिक)', share: 'हप्ते मासिक उत्पन्नाच्या {v}% घेतात',
    ok: 'हे तुमच्या उत्पन्नात बसते.', warn: 'हा तुमच्या उत्पन्नाचा मोठा भाग आहे. जेवण, भाडे आणि शाळेसाठी पैसे ठेवा.',
    bad: 'हे कुटुंबाच्या उत्पन्नाच्या अर्ध्यापेक्षा जास्त आहे. मायक्रोफायनान्सचे RBI नियम याला परवानगी देत नाहीत.', note: 'उत्पन्न तपासणीत इतर कर्जांचे हप्तेही जोडा.' },
  ta: { title: 'என்னால் இதைச் செலுத்த முடியுமா?', income: 'குடும்ப மாத வருமானம் (விருப்பம்)', share: 'தவணைகள் மாத வருமானத்தில் {v}%',
    ok: 'இது உங்கள் வருமானத்துக்குள் அடங்கும்.', warn: 'இது உங்கள் வருமானத்தில் பெரிய பங்கு. உணவு, வாடகை, பள்ளிக்கு இடம் விடுங்கள்.',
    bad: 'இது குடும்ப வருமானத்தில் பாதிக்கு மேல். நுண்கடனுக்கான RBI விதிகள் இதை அனுமதிக்காது.', note: 'வருமானச் சோதனையில் மற்ற கடன் தவணைகளையும் சேர்க்கவும்.' },
  te: { title: 'నేను దీన్ని చెల్లించగలనా?', income: 'కుటుంబ నెలవారీ ఆదాయం (ఐచ్ఛికం)', share: 'వాయిదాలు నెలవారీ ఆదాయంలో {v}%',
    ok: 'ఇది మీ ఆదాయంలో సరిపోతుంది.', warn: 'ఇది మీ ఆదాయంలో పెద్ద భాగం. ఆహారం, అద్దె, స్కూల్ కోసం డబ్బు ఉంచండి.',
    bad: 'ఇది కుటుంబ ఆదాయంలో సగం కంటే ఎక్కువ. మైక్రోఫైనాన్స్ RBI నియమాలు దీన్ని అనుమతించవు.', note: 'ఆదాయ తనిఖీలో ఇతర లోన్ వాయిదాలు కూడా కలపండి.' },
  bn: { title: 'আমি কি এটা শোধ করতে পারব?', income: 'পরিবারের মাসিক আয় (ঐচ্ছিক)', share: 'কিস্তিগুলো মাসিক আয়ের {v}%',
    ok: 'এটা আপনার আয়ের মধ্যে পড়ে।', warn: 'এটা আপনার আয়ের বড় অংশ। খাবার, ভাড়া ও স্কুলের জন্য টাকা রাখুন।',
    bad: 'এটা পরিবারের আয়ের অর্ধেকের বেশি। ক্ষুদ্রঋণের RBI নিয়ম এটা অনুমতি দেয় না।', note: 'আয় যাচাইয়ে অন্য ঋণের কিস্তিও যোগ করুন।' },
};

type Draft = Record<'principal' | 'instalment' | 'count' | 'fee' | 'lateFee', string> & { frequency: Frequency };
const EMPTY: Draft = { principal: '', instalment: '', count: '', fee: '', lateFee: '', frequency: 'week' };
const EXAMPLES: Draft[] = [
  { principal: '10000', instalment: '950', count: '12', fee: '200', lateFee: '50', frequency: 'week' },
  { principal: '10000', instalment: '1850', count: '6', fee: '100', lateFee: '100', frequency: 'month' },
];
const num = (s: string) => { const n = parseInt(s.replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : 0; };
const toOffer = (d: Draft): Offer => ({ principal: num(d.principal), instalment: num(d.instalment), count: num(d.count), fee: num(d.fee), lateFee: num(d.lateFee), frequency: d.frequency });
const homeLang = (): LangCode => {
  try { const v = localStorage.getItem('sayback-home-lang'); return (v && v in LANGS ? v : 'en') as LangCode; } catch { return 'en'; }
};

export function OfferChecker() {
  const [lang, setLang] = useState<LangCode>(homeLang);
  const c = CT[lang];
  const [offers, setOffers] = useState<Draft[]>([{ ...EMPTY }]);
  const [income, setIncome] = useState('');
  useEffect(() => { document.documentElement.lang = LANGS[lang].bcp; void loadVoices(); }, [lang]);
  useEffect(() => () => stopSpeaking(), []);

  const results = offers.map((d) => { const o = toOffer(d); const p = offerProblem(o); return { o, p, r: p ? null : checkOffer(o, num(income) || null) }; });
  const both = results.length === 2 && results.every((x) => x.r);
  const cheaper = both ? (() => {
    const a = results[0].r!.extra, b = results[1].r!.extra;
    if (a === b) return c.same;
    return fmt(c.better, { name: fmt(c.offerN, { n: a < b ? 1 : 2 }), d: inr(Math.abs(a - b)) });
  })() : null;

  return (
    <div className="borrower-shell offer-shell">
      <header className="b-top">
        <Link className="brand" to="/" aria-label="SayBack home"><BrandMark size={30} /><span>SayBack</span>
          {lang !== 'en' && <span className="brand-native static" lang={lang}>{BRAND_NATIVE[lang]}</span>}</Link>
        <label className="lang-select"><Icon name="globe" />
          <select value={lang} onChange={(e) => setLang(e.target.value as LangCode)} aria-label="Language">
            {LANG_ORDER.map((k) => <option key={k} value={k}>{LANGS[k].name}</option>)}
          </select>
        </label>
        <Link className="text-btn" to="/" lang={lang}>{UI[lang].exit}</Link>
      </header>
      <main className="my-main" lang={lang}>
        <div className="offer-hero">
          <span className="offer-hero-ic"><Icon name="scale" /></span>
          <div><h1>{c.offTitle}</h1><p className="muted">{c.offSub}</p></div>
        </div>

        <div className={`offer-cols n${offers.length}`}>
          {offers.map((d, i) => (
            <OfferCard key={i} idx={i} d={d} lang={lang} c={c} res={results[i]} best={both && cheaper !== c.same && results[i].r!.extra === Math.min(results[0].r!.extra, results[1].r!.extra)}
              onChange={(nd) => setOffers(offers.map((x, j) => (j === i ? nd : x)))}
              onRemove={offers.length > 1 ? () => setOffers(offers.filter((_, j) => j !== i)) : undefined} />
          ))}
        </div>
        {offers.length < 2 && (
          <button className="btn ghost compare-btn" onClick={() => setOffers([...offers, { ...EMPTY }])}><Icon name="plus" />{c.compare}</button>
        )}
        {cheaper && <p className="cheaper" role="status"><Icon name="check" />{cheaper}</p>}

        <Afford lang={lang} income={income} setIncome={setIncome} results={results.map((x) => x.r ? { o: x.o, flag: x.r.flags.find((f) => f.id === 'afford') } : null)} c={c} />
        <p className="muted small guide-note"><Icon name="info" />{c.guideNote}</p>
      </main>
    </div>
  );
}

function OfferCard({ idx, d, lang, c, res, best, onChange, onRemove }: {
  idx: number; d: Draft; lang: LangCode; c: CompanionText; best: boolean;
  res: { o: Offer; p: ReturnType<typeof offerProblem>; r: ReturnType<typeof checkOffer> | null };
  onChange: (d: Draft) => void; onRemove?: () => void;
}) {
  const u = UI[lang];
  const touched = Object.entries(d).some(([k, v]) => k !== 'frequency' && v !== '');
  const field = (k: keyof Omit<Draft, 'frequency'>, label: string, tone: string, prefix = '₹') => (
    <NumField key={k} label={label} value={d[k]} tone={tone} prefix={prefix} lang={lang} c={c} onChange={(v) => onChange({ ...d, [k]: v })} />
  );
  const r = res.r;
  const spoken = r ? fmt(c.resultSpoken, { receive: inr(r.receive), total: inr(r.total), extra: inr(r.extra), apr: Math.round(r.apr) }) : '';
  return (
    <section className={`offer-card o${idx + 1}${best ? ' best' : ''}`}>
      <div className="offer-card-head">
        <h2>{fmt(c.offerN, { n: idx + 1 })}{best && <span className="best-badge"><Icon name="check" /></span>}</h2>
        <div className="row-gap">
          <button className="text-btn" onClick={() => onChange({ ...EXAMPLES[idx % 2] })}>{c.tryExample}</button>
          {onRemove && <button className="text-btn danger" onClick={onRemove}>{c.remove}</button>}
        </div>
      </div>
      <div className="offer-fields">
        {field('principal', c.fPrincipal, 'get')}
        {field('instalment', c.fInst, 'week')}
        {field('count', c.fCount, 'violet', '#')}
        <label className="nf tone-violet"><span className="nf-label">{c.fFreq}</span>
          <select value={d.frequency} onChange={(e) => onChange({ ...d, frequency: e.target.value as Frequency })}>
            <option value="week">{c.week}</option><option value="fortnight">{c.fortnight}</option><option value="month">{c.month}</option>
          </select></label>
        {field('fee', c.fFee, 'fee')}
        {field('lateFee', c.fLate, 'late')}
      </div>

      {touched && res.p && <p className="offer-problem"><Icon name="alert" />{res.p === 'missing' ? c.pMissing : res.p === 'short' ? c.pShort : c.pFee}</p>}
      {r && (
        <div className="offer-result" aria-live="polite">
          <h3>{c.results}</h3>
          <CostBars u={u} terms={{ principal: res.o.principal, weeks: res.o.count, weekly: res.o.instalment, fee: res.o.fee, lateFee: res.o.lateFee, receive: r.receive, total: r.total, interest: r.interest, extra: r.extra, flatAnnualRate: r.flatRate }} />
          <div className="apr-row">
            <AprDial apr={r.apr} label={c.yearly} />
            <div className="apr-side">
              <span className="pill"><small>{c.flatLbl}</small><strong>{r.flatRate}%</strong></span>
              <span className="pill"><small>{u.vExtra}</small><strong>{inr(r.extra)}</strong></span>
              <span className="muted small">{fmt(c.runs, { m: r.months })}</span>
            </div>
          </div>
          <ul className="oflags">
            {r.flags.filter((f) => f.id !== 'afford').map((f) => <FlagRow key={f.id} f={f} c={c} />)}
          </ul>
          <button className="btn small speak" onClick={() => { stopSpeaking(); void speak(spoken, lang); }}><Icon name="speaker" />{c.listenResult}</button>
        </div>
      )}
    </section>
  );
}

function NumField({ label, value, tone, prefix, lang, c, onChange }: { label: string; value: string; tone: string; prefix: string; lang: LangCode; c: CompanionText; onChange: (v: string) => void }) {
  const [live, setLive] = useState(false);
  const stop = useRef<() => void>(() => undefined);
  const mic = async () => {
    if (live) { stop.current(); return; }
    setLive(true);
    const l = listenOnce(lang);
    stop.current = l.stop;
    const said = await l.done;
    setLive(false);
    const n = extractNumbers(said)[0];
    if (n !== undefined) onChange(String(n));
  };
  return (
    <label className={`nf tone-${tone}`}>
      <span className="nf-label">{label}</span>
      <span className="nf-box">
        <span className="nf-pre">{prefix}</span>
        <input inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))} />
        {Recognition && <button type="button" className={`nf-mic${live ? ' live' : ''}`} onClick={mic} aria-label={`${c.speakField}: ${label}`}><Icon name="mic" /></button>}
      </span>
    </label>
  );
}

/** A half-circle gauge from 0% to 60%+ a year, coloured green, amber and red at SayBack's guide lines. */
function AprDial({ apr, label }: { apr: number; label: string }) {
  const max = 60, R = 64, cx = 80, cy = 78;
  const at = (v: number) => { const a = Math.PI * (1 - Math.min(v, max) / max); return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; };
  const arc = (a: number, b: number) => { const [x1, y1] = at(a), [x2, y2] = at(b); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const [nx, ny] = at(apr);
  const level = apr > GUIDE.aprBad ? 'bad' : apr > GUIDE.aprWarn ? 'warn' : 'good';
  return (
    <figure className={`apr-dial lv-${level}`}>
      <svg viewBox="0 0 160 96" role="img" aria-label={`${label}: ${apr}%`}>
        <path d={arc(0, GUIDE.aprWarn)} className="arc good" />
        <path d={arc(GUIDE.aprWarn, GUIDE.aprBad)} className="arc warn" />
        <path d={arc(GUIDE.aprBad, max)} className="arc bad" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} className="needle" />
        <circle cx={cx} cy={cy} r="6" className="hub" />
      </svg>
      <figcaption><strong>{apr > max ? `${apr}%` : `${apr}%`}</strong><small>{label}</small></figcaption>
    </figure>
  );
}

function FlagRow({ f, c }: { f: OfferFlag; c: CompanionText }) {
  const text = f.id === 'apr' ? (f.level === 'bad' ? c.flagAprBad : f.level === 'warn' ? c.flagAprWarn : c.flagAprGood)
    : f.id === 'fee' ? (f.level === 'good' ? c.flagFeeGood : c.flagFeeWarn)
    : (f.level === 'good' ? c.flagLateGood : c.flagLateWarn);
  return <li className={`oflag lv-${f.level}`}><Icon name={f.level === 'good' ? 'check' : 'alert'} /><span>{fmt(text, { v: f.value })}</span></li>;
}

function Afford({ lang, income, setIncome, results, c }: { lang: LangCode; income: string; setIncome: (v: string) => void; c: CompanionText;
  results: ({ o: Offer; flag?: OfferFlag } | null)[] }) {
  const a = AFFORD[lang];
  const shown = results.filter((x): x is { o: Offer; flag: OfferFlag } => !!x && !!x.flag);
  const monthly = (o: Offer) => Math.round((o.instalment * PERIODS_PER_YEAR[o.frequency]) / 12);
  const inc = num(income);
  const scaleMax = useMemo(() => Math.max(100, ...shown.map((x) => x.flag.value)), [shown]);
  return (
    <section className="afford">
      <h2 className="panel-title"><Icon name="wallet" />{a.title}</h2>
      <NumField label={a.income} value={income} tone="get" prefix="₹" lang={lang} c={c} onChange={setIncome} />
      {inc > 0 && shown.map((x, i) => (
        <div key={i} className={`afford-meter lv-${x.flag.level}`}>
          <div className="am-top"><strong>{shown.length > 1 ? fmt(c.offerN, { n: results.indexOf(x) + 1 }) + ': ' : ''}{fmt(a.share, { v: x.flag.value })}</strong>
            <span>{inr(monthly(x.o))} / {inr(inc)}</span></div>
          <div className="am-track">
            <span className="am-fill" style={{ width: `${Math.min(100, (x.flag.value / scaleMax) * 100)}%` }} />
            <span className="am-mark" style={{ left: `${(GUIDE.affordBad / scaleMax) * 100}%` }}><small>50%</small></span>
          </div>
          <p className="am-say"><Icon name={x.flag.level === 'good' ? 'check' : 'alert'} />{x.flag.level === 'good' ? a.ok : x.flag.level === 'warn' ? a.warn : a.bad}</p>
        </div>
      ))}
      <p className="muted small">{a.note}</p>
    </section>
  );
}
