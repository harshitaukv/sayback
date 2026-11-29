/*
 * The SayBack conversation, as a small state machine that React renders.
 *   language -> consent -> the loan read aloud (with a loan card) -> for each of three questions:
 *   ask -> borrower says it back -> read back and confirm -> server judges -> re-explain only the gap
 *   -> pass, or hand over to a loan officer. The server scores and seals the result.
 * Every word on screen and every spoken phrase is in the borrower's chosen language, with their loan's amounts.
 */
import { detectLanguage, evaluate, MAX_ATTEMPTS, questionFinal, wantsAgain, wantsSkip, yesNo } from '../../../shared/logic';
import { LANGS, sampleAnswer, T, UI, type SampleKind, type ScreenText } from '../../../shared/strings';
import { fillTerms, type DerivedTerms } from '../../../shared/terms';
import type { Gap, LangCode, QuestionId, SessionView, Verdict } from '../../../shared/types';
import { api, type AnswerVerdict } from '../api';
import type { Scene } from './LoanVisual';
import { LevelMeter, Recognition, speak, stopSpeaking, voiceMode, type SpeechRecognizer } from '../voice/speech';

export type OrbState = 'idle' | 'speaking' | 'listening' | 'thinking';
export type CoinState = 'todo' | 'now' | 'done' | 'help';
export type ActionSet = 'none' | 'start' | 'languages' | 'yesno' | 'yesno+officer' | 'officer' | 'understood' | 'understood+officer';
export type RowVerdict = 'first' | 'help' | 'officer' | 'skipped';

export interface SlipData {
  kind: 'result' | 'declined';
  passed?: boolean;
  score?: number;
  rows?: { q: QuestionId; verdict: RowVerdict }[];
  receipt?: string;
  saved?: boolean;
}

export interface UIState {
  caption: string;
  sub: string;
  orb: OrbState;
  orbLabel: string;
  meterLive: boolean;
  heard: { text: string; live: boolean } | null;
  coins: CoinState[];
  actions: ActionSet;
  lang: LangCode | null;
  fact: number | null; // which line of the loan card is being read; null hides the card
  scene: Scene | null;  // the picture that explains what is being said; null hides it
  focus: Gap;           // the part of the picture to point at during a re-explanation
  speaking: boolean;    // SayBack is talking: the Skip button is shown
  tour: boolean;        // the loan is being explained: "I understand, go to questions" is shown
  slip: SlipData | null;
  notice: string | null;
  demo: boolean;
  waiting: boolean;
}

interface Heard { text: string; confidence: number | null; silent?: boolean; tapped?: boolean; tapLang?: LangCode; officer?: boolean; cancelled?: boolean }
type HearResult = { ok: true; text: string; confidence: number | null } | { ok: false; officer?: boolean; cancelled?: boolean; reason?: string };

export interface FlowOptions {
  terms: DerivedTerms;
  caseToken?: string | null;
  firstName?: string | null;
  presetLang?: LangCode | null;
  fast?: boolean;
  demo?: boolean;
}

const QUESTIONS: QuestionId[] = ['weekly', 'late', 'extra'];
const QUESTION_NAMES: Record<QuestionId, string> = { weekly: 'weekly amount', late: 'late fee', extra: 'total extra cost' };
const MAX_NOISE = 2;      // unclear or silent tries before a person takes over
const MAX_REJECT = 2;     // times the borrower can say "that is not what I said"
const LOW_CONF = 0.55;    // below this the speech engine is guessing
const SILENCE_MS = 6500;

export class SayBackFlow {
  state: UIState;
  private listeners = new Set<() => void>();
  private run = 0;
  private resolveInput: ((h: Heard) => void) | null = null;
  private queued: Heard | null = null;
  private expect: { kind: 'language' | 'yesno' | 'answer' | 'understood'; q?: QuestionId } | null = null;
  private skipNow: (() => void) | null = null;
  private skipTourFlag = false;
  private meter = new LevelMeter();
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionId: string | null = null;
  private offline = false;
  private local: Record<QuestionId, Verdict[]> = { weekly: [], late: [], extra: [] };
  levelSink: ((level: number) => void) | null = null;

  constructor(private opts: FlowOptions) {
    this.state = this.initial();
  }

  private initial(): UIState {
    const u = UI[this.opts.presetLang ?? 'en'];
    return {
      caption: this.opts.firstName ? u.hello.replace('{name}', this.opts.firstName) : u.introTitle,
      sub: this.opts.firstName ? u.introTitle : u.introSub,
      orb: 'idle', orbLabel: u.ready, meterLive: false, heard: null, coins: ['todo', 'todo', 'todo'],
      actions: 'start', lang: null, fact: null, scene: null, focus: null, speaking: false, tour: false, slip: null, notice: null,
      demo: this.opts.demo ?? !Recognition, waiting: false,
    };
  }

  // ---------- store plumbing for React ----------
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.state;
  private set(patch: Partial<UIState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  get terms() { return this.opts.terms; }
  get practice() { return !this.opts.caseToken; }
  get presetLang() { return this.opts.presetLang ?? null; }
  private u(): ScreenText { return UI[this.state.lang ?? this.opts.presetLang ?? 'en']; }
  private alive(run: number) { return this.run === run; }
  private fill(s: string) { return fillTerms(s, this.opts.terms); }

  // ---------- public controls ----------
  start = () => { void this.session(); };

  reset = () => {
    this.run++;
    stopSpeaking();
    this.deliver({ text: '', confidence: 0, cancelled: true });
    this.meter.stop();
    this.queued = null;
    if (this.sessionId && !this.state.slip) api.withdraw(this.sessionId).catch(() => undefined);
    this.sessionId = null;
    this.set({ ...this.initial(), demo: this.state.demo });
  };

  setDemo = (on: boolean) => this.set({ demo: on });
  tapLanguage = (code: LangCode) => this.deliver({ text: LANGS[code].name, confidence: 1, tapLang: code, tapped: true });
  tapYesNo = (v: 'yes' | 'no') => this.deliver({ text: v, confidence: 1, tapped: true });
  tapOfficer = () => this.deliver({ text: '', confidence: 0, officer: true });
  tapContinue = () => this.deliver({ text: 'yes', confidence: 1, tapped: true });
  tapAgain = () => this.deliver({ text: 'again', confidence: 1, tapped: true });
  /** Stops what SayBack is saying and moves on. */
  skip = () => { this.skipNow?.(); };
  /** Ends the loan explanation and goes straight to the questions. */
  skipTour = () => { this.skipTourFlag = true; this.skipNow?.(); if (this.resolveInput) this.deliver({ text: 'skip', confidence: 1, tapped: true }); };

  /** Demo helper: a pretend answer for whatever SayBack is waiting for. */
  simulate = (kind: SampleKind | 'noisy' | 'silent'): void => {
    if (!this.resolveInput && !this.state.waiting) return;
    const ex = this.expect;
    if (kind === 'silent') this.deliver({ text: '', confidence: 0, silent: true });
    else if (kind === 'noisy') this.deliver({ text: ex?.kind === 'answer' ? 'uh … kch … mm' : '', confidence: 0.2 });
    else if (ex?.kind === 'language') this.deliver({ text: kind === 'right' ? 'Hindi' : 'English', confidence: 0.9 });
    else if (ex?.kind === 'yesno') this.deliver({ text: kind === 'wrong' ? 'no' : 'yes', confidence: 0.9 });
    else if (ex?.kind === 'understood') this.deliver({ text: kind === 'wrong' ? 'again' : 'yes', confidence: 0.9 });
    else if (ex?.q) this.deliver({ text: sampleAnswer(this.state.lang ?? 'en', ex.q, kind, this.opts.terms), confidence: 0.9 });
  };

  // ---------- helpers ----------
  private notice(msg: string | null, ms = 9000) {
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.set({ notice: msg });
    if (msg) this.noticeTimer = setTimeout(() => this.set({ notice: null }), ms);
  }

  private deliver(h: Heard) {
    if (this.resolveInput) this.resolveInput(h);
    else if (!h.cancelled) { this.queued = h; stopSpeaking(); } // tapped while SayBack was still speaking
  }

  /** Shows the words as a large caption and speaks them in the borrower's language. */
  private async say(text: string, opts: { lang?: LangCode; caption?: string; sub?: string; keepActions?: boolean } = {}) {
    this.queued = opts.keepActions ? this.queued : null;
    this.set({
      caption: opts.caption ?? text, sub: opts.sub ?? '', orb: 'speaking', orbLabel: this.u().speaking,
      ...(opts.keepActions ? {} : { actions: 'none' as const }),
    });
    // Speaking can always be skipped: the Skip button resolves this at once and stops the voice.
    const skipped = new Promise<void>((resolve) => { this.skipNow = () => { stopSpeaking(); resolve(); }; });
    this.set({ speaking: true });
    await Promise.race([speak(text, opts.lang ?? this.state.lang ?? 'en', this.opts.fast), skipped]);
    this.skipNow = null;
    this.set({ speaking: false });
  }

  // ---------- listening ----------
  private listen(bcp: string): Promise<Heard> {
    return new Promise((resolve) => {
      let settled = false;
      let rec: SpeechRecognizer | null = null;
      let silence: ReturnType<typeof setTimeout> | undefined;
      const finish = (h: Heard) => {
        if (settled) return;
        settled = true;
        clearTimeout(silence);
        this.resolveInput = null;
        try { rec?.abort(); } catch { /* already stopped */ }
        this.meter.stop();
        this.set({ waiting: false, meterLive: false });
        resolve(h);
      };
      this.resolveInput = finish;
      if (this.queued) { const q = this.queued; this.queued = null; finish(q); return; }

      const u = this.u();
      this.set({ waiting: true, orb: 'listening', orbLabel: this.state.demo ? u.waiting : u.listening });
      if (this.state.demo || !Recognition) return; // answers arrive from buttons or the demo helper

      void this.meter.start((lvl) => this.levelSink?.(lvl)).then((ok) => { if (!settled) this.set({ meterLive: ok }); });
      const toTapOnly = (msg: string) => {
        this.notice(msg, 14000);
        if (rec) { rec.onend = null; rec.onerror = null; rec.onresult = null; try { rec.abort(); } catch { /* ignore */ } }
        clearTimeout(silence);
        this.meter.stop();
        this.set({ demo: true, meterLive: false, orbLabel: this.u().waiting });
      };
      try {
        rec = new Recognition();
        rec.lang = bcp; rec.interimResults = true; rec.maxAlternatives = 3; rec.continuous = false;
        silence = setTimeout(() => finish({ text: '', confidence: 0, silent: true }), SILENCE_MS);
        rec.onspeechstart = () => clearTimeout(silence);
        rec.onresult = (ev) => {
          let text = '', conf: number | null = null, final = false;
          for (const res of Array.from(ev.results)) {
            text += res[0].transcript;
            if (res.isFinal) { final = true; conf = res[0].confidence; }
          }
          this.set({ heard: { text: text.trim(), live: true } });
          if (final) finish({ text: text.trim(), confidence: conf && conf > 0 ? conf : null });
        };
        rec.onerror = (ev) => {
          if (ev.error === 'no-speech') finish({ text: '', confidence: 0, silent: true });
          else if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toTapOnly(this.u().micBlocked);
          else if (ev.error === 'network') toTapOnly(this.u().needInternet);
          else if (ev.error !== 'aborted') finish({ text: '', confidence: 0 });
        };
        rec.onend = () => { if (!settled) finish({ text: '', confidence: 0, silent: true }); };
        rec.start();
      } catch {
        toTapOnly(this.u().noRecognition);
      }
    });
  }

  /** Listens until there is a usable answer. Handles silence, noise and unclear speech. */
  private async hear(run: number, kind: 'yesno' | 'answer' | 'understood', q?: QuestionId): Promise<HearResult> {
    const lang = this.state.lang!;
    let failures = 0;
    for (;;) {
      if (!this.alive(run)) return { ok: false, cancelled: true };
      this.expect = { kind, q };
      this.set({ actions: kind === 'yesno' ? (failures ? 'yesno+officer' : 'yesno')
        : kind === 'understood' ? (failures ? 'understood+officer' : 'understood') : (failures ? 'officer' : 'none') });
      // Do not lock onto one language: after a miss, try Indian English once (people mix languages), then go back.
      const bcp = failures % 2 === 1 && lang !== 'en' ? 'en-IN' : LANGS[lang].bcp;
      const r = await this.listen(bcp);
      if (!this.alive(run) || r.cancelled) return { ok: false, cancelled: true };
      this.set({ actions: 'none' });
      if (r.officer) return { ok: false, officer: true, reason: 'Borrower asked for the loan officer' };
      if (r.tapped) return { ok: true, text: r.text, confidence: 1 };

      const unclear = r.silent || !r.text || (r.confidence !== null && r.confidence < LOW_CONF);
      if (!unclear) return { ok: true, text: r.text, confidence: r.confidence };

      if (++failures > MAX_NOISE) return { ok: false, officer: true, reason: 'Could not hear the borrower clearly' };
      this.set({ heard: null, orb: 'thinking', orbLabel: '' });
      const t = T[lang];
      await this.say(r.silent ? t.silent : t.noisy, { sub: r.silent ? '' : this.u().moveCloser });
    }
  }

  /** The server judges every answer. If it cannot be reached, the same rules run on the phone. */
  private async judge(q: QuestionId, text: string, confidence: number | null): Promise<{ status: Verdict; gap: Gap }> {
    if (this.sessionId && !this.offline) {
      try {
        const v: AnswerVerdict = await api.answer(this.sessionId, q, text, confidence);
        return { status: v.status, gap: v.gap };
      } catch {
        this.offline = true;
        this.notice(this.u().offline);
      }
    }
    const e = evaluate(q, text, this.opts.terms);
    return { status: e.status, gap: e.gap };
  }

  // ---------- the conversation ----------
  private async session() {
    const run = ++this.run;
    this.sessionId = null;
    this.offline = false;
    this.queued = null;
    this.local = { weekly: [], late: [], extra: [] };
    this.set({ ...this.initial(), demo: this.state.demo, actions: 'languages' });

    // 1. language: tap a tile or say its name. The greeting plays in the suggested language and in Hindi/English.
    this.expect = { kind: 'language' };
    const greetLangs: LangCode[] = [...new Set<LangCode>([this.opts.presetLang ?? 'hi', 'hi', 'en'])].slice(0, 2);
    for (const g of greetLangs) {
      if (this.queued || !this.alive(run)) break;
      await this.say(T[g].greet, { lang: g, caption: UI[g].pickLang, sub: UI[g].pickLangSub, keepActions: true });
    }
    let code: LangCode | null = null;
    while (this.alive(run) && !code) {
      this.expect = { kind: 'language' };
      this.set({ actions: 'languages' });
      const r = await this.listen(LANGS[this.opts.presetLang ?? 'hi'].bcp);
      if (!this.alive(run) || r.cancelled) return;
      code = r.tapLang ?? detectLanguage(r.text || '');
    }
    if (!this.alive(run) || !code) return;
    this.set({ lang: code, actions: 'none' });
    document.documentElement.lang = code;
    const t = T[code];
    if (voiceMode(code) === 'none') this.notice(UI[code].noVoice, 16000);

    // 2. consent: nothing is saved unless the borrower agrees
    await this.say(t.consentAsk);
    let yn: 'yes' | 'no' | null = null;
    for (let i = 0; i < 2 && !yn; i++) {
      const h = await this.hear(run, 'yesno');
      if (!h.ok) { if (h.cancelled) return; return this.end(run, h.reason ?? 'Borrower asked for the loan officer'); }
      yn = yesNo(h.text);
      if (!yn && i === 0) await this.say(t.consentAsk);
    }
    if (yn !== 'yes') {
      await this.say(t.consentNo);
      this.set({ slip: { kind: 'declined' }, orb: 'idle', orbLabel: this.u().done, actions: 'none' });
      return;
    }
    try { this.sessionId = (await api.createSession(code, this.opts.caseToken)).id; }
    catch { this.offline = true; this.notice(this.u().offline); }

    // 3. the loan, one fact at a time, each with a picture built from the real amounts, ending with the true
    //    cost: what you get against what you pay back. Pictures and loan card are hidden again before the
    //    questions, so the borrower answers from understanding, not by reading the screen.
    const tour = async () => {
      this.skipTourFlag = false;
      this.set({ tour: true, scene: 'borrow', fact: 0, focus: null });
      await this.say(t.termsIntro);
      const steps: [string, Scene, number][] = [
        [t.fact1, 'borrow', 0], [t.fact2, 'fee', 1], [t.fact3, 'weekly', 2], [t.fact4, 'late', 3], [t.explain_extra, 'cost', 4],
      ];
      for (const [text, scene, fact] of steps) {
        if (!this.alive(run) || this.skipTourFlag) break;
        this.set({ scene, fact });
        await this.say(this.fill(text));
      }
      this.set({ tour: false });
    };
    await tour();

    // "Did you understand?" Yes (or skip) moves on, "again" replays the pictures. Works by voice in all six languages.
    for (let replays = 0; this.alive(run) && !this.skipTourFlag && replays <= 2; replays++) {
      await this.say(this.u().understoodAsk, { caption: this.u().understoodAsk });
      const h = await this.hear(run, 'understood');
      if (!h.ok) { if (h.cancelled) return; return this.end(run, h.reason ?? 'Borrower asked for the loan officer'); }
      if (this.skipTourFlag || wantsSkip(h.text) || yesNo(h.text) === 'yes') break;
      if ((wantsAgain(h.text) || yesNo(h.text) === 'no') && replays < 2) { await tour(); continue; }
      break;
    }
    if (!this.alive(run)) return;
    this.skipTourFlag = false;
    this.set({ fact: null, scene: null, tour: false, actions: 'none' });

    // 4. say it back: three questions
    for (let qi = 0; qi < QUESTIONS.length; qi++) {
      const q = QUESTIONS[qi];
      const statuses = this.local[q];
      this.setCoin(qi, 'now');
      let rejects = 0, asked = 0;

      while (statuses.length < MAX_ATTEMPTS && questionFinal(statuses) !== 'correct') {
        if (!this.alive(run)) return;
        this.set({ heard: null });
        const ask = this.fill(t[`q_${q}` as const]);
        await this.say(asked++ === 0 ? ask : `${t.askAgain} ${ask}`, { caption: ask });
        const h = await this.hear(run, 'answer', q);
        if (!h.ok) { if (h.cancelled) return; return this.end(run, h.reason ?? 'Borrower asked for the loan officer', qi); }

        // read it back: nothing is judged until the borrower confirms SayBack heard them right
        this.set({ heard: { text: h.text, live: false } });
        await this.say(`${t.heardPrefix} ${h.text}`, { caption: t.isRight });
        const c = await this.hear(run, 'yesno');
        if (!c.ok) { if (c.cancelled) return; return this.end(run, c.reason ?? 'Borrower asked for the loan officer', qi); }
        if (yesNo(c.text) === 'no') {
          if (++rejects > MAX_REJECT) return this.end(run, 'Speech was misheard several times', qi);
          await this.say(t.confirmNo);
          continue;
        }

        this.set({ orb: 'thinking', orbLabel: this.u().checking });
        const v = await this.judge(q, h.text, h.confidence);
        statuses.push(v.status);
        if (v.status === 'correct') break;
        if (statuses.length < MAX_ATTEMPTS) {
          // Re-explain only the gap, with the picture for that term, pointing at the part that was missed.
          const scene: Scene = q === 'weekly' ? 'weekly' : q === 'late' ? 'late' : 'cost';
          this.set({ heard: null, scene, focus: v.gap });
          await this.say(t.letMeExplain);
          const explain = q === 'extra' && v.gap === 'forgot_fee' && t.explain_extra_forgot_fee ? t.explain_extra_forgot_fee : t[`explain_${q}` as const];
          await this.say(this.fill(explain));
          this.set({ scene: null, focus: null });
        }
      }
      const ok = questionFinal(statuses) === 'correct';
      this.setCoin(qi, ok ? 'done' : 'help');
      if (!ok) return this.end(run, `Could not confirm understanding of: ${QUESTION_NAMES[q]}`, qi + 1, true);
    }

    // 5. everything understood
    this.set({ heard: null });
    await this.say(t.pass);
    await this.complete(run);
  }

  private setCoin(i: number, s: CoinState) {
    const coins = [...this.state.coins];
    coins[i] = s;
    this.set({ coins });
  }

  /** Hands the borrower to a person. Unchecked questions are marked for the officer. */
  private async end(run: number, reason: string, fromIndex = 0, failedQuestion = false) {
    if (!this.alive(run)) return;
    const coins = this.state.coins.map((c, i) => (i >= fromIndex && c !== 'done' ? 'help' : c)) as CoinState[];
    this.set({ coins, heard: null, fact: null, scene: null, tour: false });
    const t = T[this.state.lang ?? 'en'];
    if (!failedQuestion && !reason.includes('asked')) await this.say(t.callOfficer);
    await this.say(t.flag);
    await this.complete(run, reason);
  }

  private async complete(run: number, flagReason?: string) {
    if (!this.alive(run)) return;
    let view: SessionView | null = null;
    if (this.sessionId && !this.offline) {
      try { view = await api.finish(this.sessionId, flagReason); } catch { this.offline = true; }
    }
    const verdictOf = (final: string, n: number): RowVerdict =>
      final === 'correct' ? (n === 1 ? 'first' : 'help') : final === 'skipped' ? 'skipped' : 'officer';
    const slip: SlipData = view
      ? { kind: 'result', passed: view.status === 'passed', score: view.score, receipt: view.receipt, saved: true,
          rows: view.results.map((r) => ({ q: r.q, verdict: verdictOf(r.final, r.attempts.length) })) }
      : { kind: 'result', passed: !flagReason, saved: false,
          rows: QUESTIONS.map((q) => ({ q, verdict: verdictOf(questionFinal(this.local[q]), this.local[q].length) })) };
    this.sessionId = null;
    this.set({ slip, orb: 'idle', orbLabel: this.u().done, actions: 'none' });
  }
}
