// SayBack API. The server is the source of truth: it judges every answer against the borrower's own
// loan terms, decides the outcome and seals the record. Officer routes need a signed-in account.
import express, { type NextFunction, type Request, type Response } from 'express';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { MAX_ATTEMPTS, QUESTION_IDS, questionFinal, scoreSession } from '../shared/logic';
import { checkTerms, DEFAULT_LOAN, derive, type LoanTerms } from '../shared/terms';
import type { CaseView, Health, LangCode, PublicCase, QuestionId, QuestionResult, SessionSummary, SessionView, Stats } from '../shared/types';
import {
  authenticate, bootstrapUsers, csrfGuard, DEMO_LOGIN, endSession, LoginGuard, newUser, passwordProblem,
  requireAdmin, requireOfficer, startSession, toOfficer, verifyPassword,
} from './auth';
import { runBenchmark } from './benchmark';
import type { CaseRow, SessionRow, Store } from './db';
import { EventHub } from './events';
import type { Judge } from './judge';
import { receiptCode, sealOf, verifySeal } from './seal';
import { seedDemo } from './seed';
import type { CloudVoice } from './tts';

export const VERSION = '3.1.0';

const LangSchema = z.enum(['hi', 'en', 'mr', 'ta', 'te', 'bn']);
const QSchema = z.enum(['weekly', 'late', 'extra']);
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const TermsSchema = z.object({ principal: int(500, 1_000_000), weeks: int(4, 104), weekly: int(10, 1_000_000), fee: int(0, 1_000_000), lateFee: int(0, 1_000_000) });
const CreateSessionSchema = z.object({ lang: LangSchema, caseToken: z.string().min(10).max(64).optional() });
const AnswerSchema = z.object({ q: QSchema, text: z.string().trim().min(1).max(300), confidence: z.number().min(0).max(1).nullable().optional() });
const FinishSchema = z.object({ flagReason: z.string().trim().max(160).optional() });
const LoginSchema = z.object({ email: z.string().trim().email().max(120), password: z.string().min(1).max(200) });
const CaseSchema = z.object({ borrowerName: z.string().trim().min(2).max(80), lang: LangSchema.nullable().optional(), terms: TermsSchema });
const UserSchema = z.object({ email: z.string().trim().email().max(120), name: z.string().trim().min(2).max(80), password: z.string().max(200), role: z.enum(['admin', 'officer']) });
const CodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });
const PaySchema = z.object({ week: z.number().int().min(1).max(104), paid: z.boolean() });
const TtsSchema = z.object({ text: z.string().trim().min(1).max(600), lang: LangSchema });

export interface AppDeps {
  store: Store;
  judge: Judge;
  voice: CloudVoice;
  sealKey: Buffer;
  clientDir?: string;
  demoTools?: boolean;
  env?: NodeJS.ProcessEnv;
}

export function createApp({ store, judge, voice, sealKey, clientDir, demoTools = true, env = {} }: AppDeps) {
  const app = express();
  const hub = new EventHub();
  const benchmark = runBenchmark();
  const logins = new LoginGuard();
  bootstrapUsers(store, env, demoTools);

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY === 'true' ? 1 : env.TRUST_PROXY);
  app.use(securityHeaders);
  app.use(express.json({ limit: '32kb' }));
  app.use(authenticate(store));
  app.use('/api', csrfGuard);
  app.use('/api', rateLimit(900, 60_000));

  // ---------- helpers ----------
  const termsOf = (row: SessionRow): LoanTerms => {
    try { return row.terms ? JSON.parse(row.terms) as LoanTerms : DEFAULT_LOAN; } catch { return DEFAULT_LOAN; }
  };

  function results(row: SessionRow): QuestionResult[] {
    const byQ = store.attemptsFor(row.id);
    return QUESTION_IDS.map((q) => {
      const attempts = byQ.get(q) ?? [];
      let final = questionFinal(attempts.map((a) => a.status));
      if (row.status !== 'active' && final === 'open') final = 'failed'; // a finished check hands open questions to the officer
      return { q, final, attempts };
    });
  }

  function summary(row: SessionRow): SessionView {
    const base: SessionSummary = {
      id: row.id, caseId: row.case_id, terms: termsOf(row), createdAt: row.created_at, finishedAt: row.finished_at,
      lang: row.lang, status: row.status, score: row.score, flagReason: row.flag_reason, results: results(row),
    };
    const sealValid = row.status === 'active' ? null : verifySeal(sealKey, base, row.seal);
    return { ...base, borrowerName: row.borrower_name, receipt: receiptCode(row.seal), sealValid };
  }

  const caseView = (c: CaseRow): CaseView => ({
    id: c.id, token: c.token, code: c.code, borrowerName: c.borrower_name, lang: c.lang, status: c.status,
    terms: derive({ principal: c.principal, weeks: c.weeks, weekly: c.weekly, fee: c.fee, lateFee: c.late_fee }),
    createdAt: c.created_at, createdBy: c.creator_name, checks: c.checks, lastScore: c.last_score, lastCheckAt: c.last_check_at,
    paidWeeks: c.paid_weeks ?? 0,
  });

  function stats(): Stats {
    const done = store.allFinished().map(summary);
    const perQuestion = QUESTION_IDS.map((q) => {
      const rs = done.map((s) => s.results.find((r) => r.q === q)!).filter((r) => r.attempts.length > 0);
      return {
        q,
        answered: rs.length,
        firstTry: rs.filter((r) => r.final === 'correct' && r.attempts.length === 1).length,
        afterHelp: rs.filter((r) => r.final === 'correct' && r.attempts.length > 1).length,
        needsOfficer: rs.filter((r) => r.final === 'failed').length,
      };
    });
    const langs = new Map<LangCode, number>();
    for (const s of done) langs.set(s.lang, (langs.get(s.lang) ?? 0) + 1);
    const passed = done.filter((s) => s.status === 'passed').length;
    const cases = store.countCases();
    return {
      total: done.length, passed, flagged: done.length - passed, active: store.countActive(),
      avgScore: done.length ? Math.round(done.reduce((a, s) => a + s.score, 0) / done.length) : 0,
      firstTryRate: done.length ? Math.round((done.filter((s) => s.score === 100).length / done.length) * 100) : 0,
      perQuestion,
      byLanguage: [...langs.entries()].map(([lang, count]) => ({ lang, count })).sort((a, b) => b.count - a.count),
      loans: { total: cases.total ?? 0, waiting: cases.waiting ?? 0 },
    };
  }

  function finish(id: string, flagReason?: string, at?: number): SessionView {
    const row = store.getSession(id)!;
    const rs = results({ ...row, status: 'flagged' });
    const status = rs.every((r) => r.final === 'correct') && !flagReason ? 'passed' : 'flagged';
    const reason = status === 'passed' ? '' : (flagReason || 'Not every check was completed');
    const now = at ?? Date.now();
    const sealed: SessionSummary = {
      id, caseId: row.case_id, terms: termsOf(row), createdAt: row.created_at, finishedAt: now, lang: row.lang,
      status, score: scoreSession(rs), flagReason: reason, results: rs,
    };
    store.finishSession(id, status, sealed.score, reason, sealOf(sealKey, sealed), now);
    if (row.case_id) store.setCaseStatus(row.case_id, status);
    hub.send('session', { id, status });
    return summary(store.getSession(id)!);
  }

  function newCode(): string {
    for (;;) {
      const code = String(randomInt(100000, 1000000));
      if (!store.codeInUse(code)) return code;
    }
  }

  function createCase(borrowerName: string, terms: LoanTerms, lang: LangCode | null, officerId: string, at?: number): CaseRow {
    const id = randomUUID();
    store.createCase({ id, token: randomBytes(18).toString('base64url'), code: newCode(), borrowerName, terms, lang, createdBy: officerId, now: at ?? Date.now() });
    return store.caseById(id)!;
  }

  const activeSession = (req: Request, res: Response): SessionRow | null => {
    const row = store.getSession(String(req.params.id));
    if (!row) { res.status(404).json({ error: 'This check was not found.' }); return null; }
    if (row.status !== 'active') { res.status(409).json({ error: 'This check is already finished.' }); return null; }
    return row;
  };
  const bad = (res: Response, msg: string) => void res.status(400).json({ error: msg });

  // ---------- public ----------
  app.get('/api/health', (_req, res) => {
    const h: Health = {
      ok: true, judge: judge.mode, aiKey: judge.mode === 'ai' ? 'set' : 'key not set',
      cloudVoice: voice.enabled ? 'on' : 'key not set', demo: demoTools, sessions: store.count(), version: VERSION,
    };
    res.json(h);
  });
  app.get('/api/benchmark', (_req, res) => res.json(benchmark));

  // ---------- sign-in ----------
  app.post('/api/auth/login', (req, res) => {
    const body = LoginSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Enter your email and password.');
    const key = logins.key(req.ip ?? '', body.data.email);
    const locked = logins.lockedFor(key);
    if (locked) return void res.status(429).json({ error: `Too many wrong passwords. Try again in ${locked} minutes.` });
    const user = store.userByEmail(body.data.email.toLowerCase());
    if (!user || !verifyPassword(body.data.password, user.pass_hash)) {
      logins.fail(key);
      store.audit(null, 'Failed sign-in', body.data.email);
      return void res.status(401).json({ error: 'That email and password do not match an account.' });
    }
    logins.succeed(key);
    startSession(store, req, res, user);
    store.audit(user.id, 'Signed in');
    res.json(toOfficer(user));
  });
  app.post('/api/auth/logout', (req, res) => {
    if (req.officer) store.audit(req.officer.id, 'Signed out');
    endSession(store, req, res);
    res.status(204).end();
  });
  app.get('/api/auth/me', requireOfficer, (req, res) => res.json(req.officer));
  app.get('/api/auth/demo', (_req, res) => {
    if (!demoTools) return void res.status(404).json({ error: 'Demo sign-in is turned off.' });
    res.json({ email: DEMO_LOGIN.email, password: DEMO_LOGIN.password });
  });

  // ---------- borrower: open a loan by link or code ----------
  const codeLimit = rateLimit(20, 60_000);
  app.post('/api/public/code', codeLimit, (req, res) => {
    const body = CodeSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Enter the 6-digit code from your loan officer.');
    const c = store.caseByCode(body.data.code);
    if (!c) return void res.status(404).json({ error: 'No loan has this code. Check the number with your loan officer.' });
    res.json({ token: c.token });
  });
  app.get('/api/public/cases/:token', codeLimit, (req, res) => {
    const c = store.caseByToken(String(req.params.token));
    if (!c) return void res.status(404).json({ error: 'This loan link is not valid. Ask your loan officer for a new one.' });
    const v = caseView(c);
    const out: PublicCase = {
      firstName: v.borrowerName.split(/\s+/)[0], terms: v.terms, lang: v.lang, status: v.status,
      startAt: c.created_at, paidWeeks: store.paidWeeks(c.id),
    };
    res.json(out);
  });

  // The borrower ticks off a weekly payment in their loan companion. The officer sees the count.
  const payLimit = rateLimit(60, 60_000);
  app.post('/api/public/cases/:token/payments', payLimit, (req, res) => {
    const c = store.caseByToken(String(req.params.token));
    if (!c) return void res.status(404).json({ error: 'This loan link is not valid.' });
    const body = PaySchema.safeParse(req.body);
    if (!body.success || body.data.week > c.weeks) return bad(res, 'Choose a week of this loan.');
    store.setPaid(c.id, body.data.week, body.data.paid);
    hub.send('case', { id: c.id });
    res.json({ paidWeeks: store.paidWeeks(c.id) });
  });

  const ttsLimit = rateLimit(150, 60_000);
  app.post('/api/tts', ttsLimit, async (req, res) => {
    if (!voice.enabled) return void res.status(404).json({ error: 'Cloud voice key not set.' });
    const body = TtsSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Nothing to read.');
    try {
      const audio = await voice.speak(body.data.text, body.data.lang);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.end(audio);
    } catch {
      res.status(502).json({ error: 'The voice service did not answer.' });
    }
  });

  // ---------- borrower: the understanding check ----------
  app.post('/api/sessions', (req, res) => {
    const body = CreateSessionSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Choose a supported language.');
    let terms: LoanTerms = DEFAULT_LOAN;
    let caseId: string | null = null;
    if (body.data.caseToken) {
      const c = store.caseByToken(body.data.caseToken);
      if (!c) return void res.status(404).json({ error: 'This loan link is not valid.' });
      terms = { principal: c.principal, weeks: c.weeks, weekly: c.weekly, fee: c.fee, lateFee: c.late_fee };
      caseId = c.id;
    }
    const id = randomUUID();
    store.createSession(id, body.data.lang, terms, caseId);
    hub.send('active', { id });
    res.status(201).json({ id });
  });

  app.post('/api/sessions/:id/answers', async (req, res, next) => {
    try {
      const row = activeSession(req, res);
      if (!row) return;
      const body = AnswerSchema.safeParse(req.body);
      if (!body.success) return bad(res, 'An answer needs a question and some words.');
      const { q, text } = body.data;
      const prior = store.attemptsFor(row.id).get(q as QuestionId) ?? [];
      if (questionFinal(prior.map((a) => a.status)) === 'correct' || prior.length >= MAX_ATTEMPTS) {
        return void res.status(409).json({ error: 'This question is already decided.' });
      }
      const j = await judge.judge(q, text, row.lang, derive(termsOf(row)));
      store.addAttempt(row.id, q, { text, status: j.status, gap: j.gap, confidence: body.data.confidence ?? null, judge: j.judge });
      const statuses = [...prior.map((a) => a.status), j.status];
      res.json({ status: j.status, gap: j.gap, judge: j.judge, attempt: statuses.length, questionFinal: questionFinal(statuses) });
    } catch (err) { next(err); }
  });

  app.post('/api/sessions/:id/finish', (req, res) => {
    const row = activeSession(req, res);
    if (!row) return;
    const body = FinishSchema.safeParse(req.body ?? {});
    if (!body.success) return bad(res, 'Bad finish request.');
    res.json(finish(row.id, body.data.flagReason));
  });

  // The borrower withdrew consent or left: an unfinished check is deleted completely.
  app.delete('/api/sessions/:id', (req, res) => {
    const row = activeSession(req, res);
    if (!row) return;
    store.deleteSession(row.id);
    hub.send('removed', { id: row.id });
    res.status(204).end();
  });

  // ---------- loan officers ----------
  app.get('/api/sessions', requireOfficer, (req, res) => {
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 60));
    res.json(store.listSessions(limit).map(summary));
  });
  app.get('/api/sessions/:id', requireOfficer, (req, res) => {
    const row = store.getSession(String(req.params.id));
    if (!row) return void res.status(404).json({ error: 'This check was not found.' });
    res.json(summary(row));
  });
  app.get('/api/stats', requireOfficer, (_req, res) => res.json(stats()));
  app.get('/api/events', requireOfficer, (_req, res) => hub.attach(res));

  app.get('/api/cases', requireOfficer, (_req, res) => res.json(store.listCases(300).map(caseView)));
  app.post('/api/cases', requireOfficer, (req, res) => {
    const body = CaseSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Fill in the borrower name and every loan amount with whole numbers.');
    const problem = checkTerms(body.data.terms);
    if (problem) return bad(res, problem);
    const c = createCase(body.data.borrowerName, body.data.terms, body.data.lang ?? null, req.officer!.id);
    store.audit(req.officer!.id, 'Created loan check', `${c.borrower_name}, ₹${c.principal.toLocaleString('en-IN')}`);
    hub.send('case', { id: c.id });
    res.status(201).json(caseView(c));
  });
  app.get('/api/cases/:id', requireOfficer, (req, res) => {
    const c = store.caseById(String(req.params.id));
    if (!c) return void res.status(404).json({ error: 'This loan was not found.' });
    res.json({ case: caseView(c), checks: store.listSessions(50, c.id).map(summary) });
  });
  app.delete('/api/cases/:id', requireOfficer, (req, res) => {
    const c = store.caseById(String(req.params.id));
    if (!c) return void res.status(404).json({ error: 'This loan was not found.' });
    store.deleteCase(c.id);
    store.audit(req.officer!.id, 'Deleted loan check', c.borrower_name);
    hub.send('case', { id: c.id });
    res.status(204).end();
  });

  app.get('/api/audit', requireOfficer, (_req, res) => res.json(store.listAudit(80)));
  app.get('/api/users', requireAdmin, (_req, res) => res.json(store.listUsers()));
  app.post('/api/users', requireAdmin, (req, res) => {
    const body = UserSchema.safeParse(req.body);
    if (!body.success) return bad(res, 'Enter a name, a valid email and a role.');
    const problem = passwordProblem(body.data.password);
    if (problem) return bad(res, `Password: ${problem}`);
    if (store.userByEmail(body.data.email.toLowerCase())) return void res.status(409).json({ error: 'An account with this email already exists.' });
    const u = newUser(body.data.email, body.data.name, body.data.password, body.data.role);
    store.createUser(u);
    store.audit(req.officer!.id, 'Added team member', `${u.name} (${u.role})`);
    res.status(201).json(toOfficer(u));
  });

  // Demo tools for judges: fill the dashboard, prove the seal catches edits, reset.
  if (demoTools) {
    app.post('/api/demo/seed', requireOfficer, async (req, res, next) => {
      try {
        const n = await seedDemo(store, judge, req.officer!.id, createCase, (id, reason, at) => finish(id, reason, at));
        store.audit(req.officer!.id, 'Added sample data', `${n} loans`);
        hub.send('case', {});
        res.status(201).json({ created: n });
      } catch (err) { next(err); }
    });
    app.post('/api/demo/tamper/:id', requireOfficer, (req, res) => {
      const row = store.getSession(String(req.params.id));
      if (!row || row.status === 'active') return void res.status(404).json({ error: 'Finished check not found.' });
      store.tamperFirstAttempt(row.id, '[changed after sealing] 950 every week');
      store.audit(req.officer!.id, 'Ran seal test', row.borrower_name ?? 'practice check');
      hub.send('session', { id: row.id, status: row.status });
      res.json(summary(store.getSession(row.id)!));
    });
    app.delete('/api/demo/data', requireAdmin, (req, res) => {
      store.clearChecks();
      store.audit(req.officer!.id, 'Cleared all loans and checks');
      hub.send('cleared', {});
      res.status(204).end();
    });
  }

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // ---------- the React app ----------
  if (clientDir && existsSync(clientDir)) {
    app.use(express.static(clientDir, { index: false, maxAge: '7d', setHeaders: noCacheHtml }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return { app, hub };
}

function noCacheHtml(res: Response, file: string) {
  if (file.endsWith('.html') || file.endsWith('sw.js') || file.endsWith('.webmanifest')) res.setHeader('Cache-Control', 'no-cache');
}

function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=(), payment=()');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

// Small in-memory limiter: enough to stop a runaway client in a single-instance deployment.
function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/events') return next();
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < now) {
      if (hits.size > 5000) hits.clear();
      hits.set(key, { n: 1, reset: now + windowMs });
      return next();
    }
    if (++h.n > max) return void res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
    next();
  };
}
