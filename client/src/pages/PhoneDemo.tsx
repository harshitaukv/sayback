/*
 * The home page phone: a live preview of the borrower app. It plays seven moments of the journey, each in a
 * different Indian language, using the same picture components the real app uses:
 * hear the loan (5 pictures), say it back, then track the loan.
 */
import { useEffect } from 'react';
import { CT, fmt } from '../../../shared/companion';
import { BRAND_NATIVE, LANGS, T, UI } from '../../../shared/strings';
import { DEFAULT_LOAN, derive, fillTerms, inr } from '../../../shared/terms';
import type { LangCode } from '../../../shared/types';
import { LoanVisual, type Scene } from '../borrower/LoanVisual';
import { BrandMark, Icon } from '../components/Icon';

const TERMS = derive(DEFAULT_LOAN);
type Kind = 'listen' | 'say' | 'track';
interface Slide { lang: LangCode; kind: Kind; scene?: Scene; line?: 'fact1' | 'fact2' | 'fact3' | 'fact4' | 'explain_extra' }

export const SLIDES: Slide[] = [
  { lang: 'hi', kind: 'listen', scene: 'borrow', line: 'fact1' },
  { lang: 'ta', kind: 'listen', scene: 'fee', line: 'fact2' },
  { lang: 'te', kind: 'listen', scene: 'weekly', line: 'fact3' },
  { lang: 'mr', kind: 'listen', scene: 'late', line: 'fact4' },
  { lang: 'bn', kind: 'listen', scene: 'cost', line: 'explain_extra' },
  { lang: 'en', kind: 'say' },
  { lang: 'hi', kind: 'track' },
];

const STEP: Record<LangCode, Record<Kind, string>> = {
  en: { listen: 'Hear your loan', say: 'Say it back', track: 'Track your loan' },
  hi: { listen: 'अपना लोन सुनिए', say: 'अपने शब्दों में बताइए', track: 'अपना लोन देखिए' },
  mr: { listen: 'तुमचे कर्ज ऐका', say: 'तुमच्या शब्दांत सांगा', track: 'तुमचे कर्ज पाहा' },
  ta: { listen: 'உங்கள் கடனைக் கேளுங்கள்', say: 'உங்கள் வார்த்தைகளில் சொல்லுங்கள்', track: 'உங்கள் கடனைப் பாருங்கள்' },
  te: { listen: 'మీ లోన్ వినండి', say: 'మీ మాటల్లో చెప్పండి', track: 'మీ లోన్ చూడండి' },
  bn: { listen: 'আপনার ঋণ শুনুন', say: 'নিজের কথায় বলুন', track: 'আপনার ঋণ দেখুন' },
};
const KIND_TONE: Record<Kind, string> = { listen: 'week', say: 'violet', track: 'get' };
const KIND_ICON = { listen: 'speaker', say: 'mic', track: 'wallet' } as const;
const HEARD = 'fourteen hundred rupees';
const MS = 5600;

export function PhoneDemo({ index, setIndex, paused, setPaused }: {
  index: number; setIndex: (n: number | ((n: number) => number)) => void; paused: boolean; setPaused: (p: boolean) => void;
}) {
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (paused || reduce) return;
    const id = setTimeout(() => setIndex((n) => (n + 1) % SLIDES.length), MS);
    return () => clearTimeout(id);
  }, [index, paused, reduce, setIndex]);
  const s = SLIDES[index];
  const go = (n: number) => { setIndex((n + SLIDES.length) % SLIDES.length); setPaused(true); };

  return (
    <div className="pd" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="pd-glow" aria-hidden="true" />
      <div className="pd-device" aria-label="Preview of the SayBack app" role="img">
        <div className="pd-island" />
        <div className="pd-status" aria-hidden="true"><span>9:41</span><span className="pd-sig"><i /><i /><i /><i /><b /></span></div>
        <div className="pd-app" key={index} lang={s.lang}>
          <header className="pd-head">
            <BrandMark size={20} /><strong>{BRAND_NATIVE[s.lang]}</strong>
            <span className="pd-lang"><Icon name="globe" />{LANGS[s.lang].name}</span>
          </header>
          <div className={`pd-step tone-${KIND_TONE[s.kind]}`}>
            {(['listen', 'say', 'track'] as Kind[]).map((k, n) => <i key={k} className={k === s.kind ? 'on' : (['listen', 'say', 'track'].indexOf(s.kind) > n ? 'done' : '')} />)}
            <span>{STEP[s.lang][s.kind]}</span>
          </div>
          {s.kind === 'listen' && <ListenSlide s={s} />}
          {s.kind === 'say' && <SaySlide lang={s.lang} />}
          {s.kind === 'track' && <TrackSlide lang={s.lang} />}
        </div>
        {!paused && !reduce && <div className="pd-timer" key={'t' + index}><i style={{ animationDuration: `${MS}ms` }} /></div>}
      </div>

      <div className="pd-controls">
        <button className="pd-arrow" onClick={() => go(index - 1)} aria-label="Previous screen"><Icon name="arrow" /></button>
        <div className="pd-dots" role="tablist" aria-label="Screens">
          {SLIDES.map((x, n) => (
            <button key={n} role="tab" aria-selected={n === index} className={`tone-${KIND_TONE[x.kind]}${n === index ? ' on' : ''}`} lang={x.lang}
              onClick={() => go(n)}><Icon name={KIND_ICON[x.kind]} />{LANGS[x.lang].name}</button>
          ))}
        </div>
        <button className="pd-arrow next" onClick={() => go(index + 1)} aria-label="Next screen"><Icon name="arrow" /></button>
      </div>
    </div>
  );
}

function Speaking({ text }: { text: string }) {
  return (
    <div className="pd-say">
      <span className="pd-wave" aria-hidden="true"><i /><i /><i /><i /></span>
      <p>{text}</p>
    </div>
  );
}

function ListenSlide({ s }: { s: Slide }) {
  const u = UI[s.lang];
  return (
    <>
      <Speaking text={fillTerms(T[s.lang][s.line!], TERMS)} />
      <LoanVisual terms={TERMS} scene={s.scene!} u={u} lang={s.lang} compact />
      <div className="pd-bottom"><span className="pd-pill"><Icon name="skipnext" />{u.skip}</span><span className="pd-mic"><Icon name="mic" /></span></div>
    </>
  );
}

function SaySlide({ lang }: { lang: LangCode }) {
  const t = T[lang]; const u = UI[lang];
  return (
    <>
      <div className="pd-q">{fillTerms(t.q_extra, TERMS)}</div>
      <div className="pd-orb" aria-hidden="true"><span /><span /><span /><b><Icon name="mic" /></b></div>
      <div className="pd-heard"><small>{u.heardLabel}</small><p>“{HEARD}” <mark>{inr(1400)}</mark></p></div>
      <div className="pd-fix"><Icon name="info" /><p>{fillTerms(t.explain_extra_forgot_fee ?? t.explain_extra, TERMS)}</p></div>
      <div className="pd-coins" aria-hidden="true"><i className="ok" /><i className="ok" /><i className="now" /></div>
    </>
  );
}

function TrackSlide({ lang }: { lang: LangCode }) {
  const c = CT[lang];
  const paid = 3, weeks = TERMS.weeks;
  const R = 30, C = 2 * Math.PI * R;
  const states = Array.from({ length: weeks }, (_, i) => (i < paid ? 'paid' : i === paid ? 'soon' : 'later'));
  return (
    <>
      <div className="pd-track-top">
        <svg viewBox="0 0 76 76" className="pd-ring" aria-hidden="true">
          <circle cx="38" cy="38" r={R} fill="none" stroke="var(--line-2)" strokeWidth="9" />
          <circle cx="38" cy="38" r={R} fill="none" stroke="var(--c-get)" strokeWidth="9" strokeLinecap="round" transform="rotate(-90 38 38)"
            strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - paid / weeks)).toFixed(1)} className="pd-ring-bar" />
          <text x="38" y="43" textAnchor="middle">{paid}/{weeks}</text>
        </svg>
        <div><strong>{c.myLoan}</strong><small>{fmt(c.paidOf, { paid, weeks })}</small>
          <span className="pd-money"><b className="get">{inr(paid * TERMS.weekly)}</b><b className="left">{inr((weeks - paid) * TERMS.weekly)}</b></span></div>
      </div>
      <div className="pd-next"><span className="pd-date"><small>{new Intl.DateTimeFormat(LANGS[lang].bcp, { month: 'short' }).format(new Date(2026, 11, 2))}</small><b>2</b></span>
        <span><small>{c.nextTitle}</small><strong>{inr(TERMS.weekly)}</strong><em>{c.tomorrow}</em></span></div>
      <div className="pd-cal" aria-hidden="true">{states.map((st, i) => <i key={i} className={st}>{i + 1}</i>)}</div>
      <div className="pd-tabs" aria-hidden="true">
        <span className="tone-get on"><Icon name="wallet" />{c.tabLoan}</span><span className="tone-violet"><Icon name="chat" />{c.tabAsk}</span>
        <span className="tone-week"><Icon name="share" />{c.tabShare}</span><span className="tone-late"><Icon name="shield" />{c.tabRights}</span>
      </div>
    </>
  );
}

export const firstSlideOf = (l: LangCode) => Math.max(0, SLIDES.findIndex((s) => s.lang === l));
