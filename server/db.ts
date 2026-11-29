// Storage for SayBack, using Node's built-in SQLite (no native add-ons to compile).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { AttemptRecord, AuditEntry, CaseStatus, Gap, LangCode, Officer, QuestionId, Role, SessionStatus, Verdict } from '../shared/types';
import type { LoanTerms } from '../shared/terms';

export interface SessionRow {
  id: string;
  case_id: string | null;
  terms: string;
  created_at: number;
  finished_at: number | null;
  lang: LangCode;
  status: SessionStatus;
  score: number;
  flag_reason: string;
  seal: string | null;
  borrower_name: string | null;
}

export interface CaseRow {
  id: string;
  token: string;
  code: string;
  borrower_name: string;
  principal: number;
  weeks: number;
  weekly: number;
  fee: number;
  late_fee: number;
  lang: LangCode | null;
  status: CaseStatus;
  created_by: string;
  created_at: number;
  creator_name: string;
  checks: number;
  last_score: number | null;
  last_check_at: number | null;
  paid_weeks: number;
}

export interface UserRow { id: string; email: string; name: string; pass_hash: string; role: Role; created_at: number }

interface AttemptRow {
  question: QuestionId; text: string; status: Verdict; gap: Gap; confidence: number | null; judge: 'rules' | 'ai'; created_at: number;
}

const SESSION_SELECT = `SELECT s.*, c.borrower_name FROM sessions s LEFT JOIN cases c ON c.id = s.case_id`;
const CASE_SELECT = `SELECT c.*, u.name AS creator_name,
  (SELECT COUNT(*) FROM sessions s WHERE s.case_id = c.id AND s.status != 'active') AS checks,
  (SELECT s.score FROM sessions s WHERE s.case_id = c.id AND s.status != 'active' ORDER BY s.finished_at DESC LIMIT 1) AS last_score,
  (SELECT MAX(s.finished_at) FROM sessions s WHERE s.case_id = c.id) AS last_check_at,
  (SELECT COUNT(*) FROM payments p WHERE p.case_id = c.id) AS paid_weeks
  FROM cases c LEFT JOIN users u ON u.id = c.created_by`;

export class Store {
  private db: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
        pass_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'officer', created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cases (
        id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE,
        borrower_name TEXT NOT NULL, principal INTEGER NOT NULL, weeks INTEGER NOT NULL, weekly INTEGER NOT NULL,
        fee INTEGER NOT NULL, late_fee INTEGER NOT NULL, lang TEXT, status TEXT NOT NULL DEFAULT 'waiting',
        created_by TEXT NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, finished_at INTEGER, lang TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active', score INTEGER NOT NULL DEFAULT 0,
        flag_reason TEXT NOT NULL DEFAULT '', seal TEXT
      );
      CREATE TABLE IF NOT EXISTS attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        question TEXT NOT NULL, text TEXT NOT NULL, status TEXT NOT NULL, gap TEXT,
        confidence REAL, judge TEXT NOT NULL DEFAULT 'rules', created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS payments (
        case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE, week INTEGER NOT NULL, paid_at INTEGER NOT NULL,
        PRIMARY KEY (case_id, week)
      );
      CREATE TABLE IF NOT EXISTS audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT ''
      );
    `);
    // Upgrade databases created by version 1, which had no loan cases.
    const cols = (this.db.prepare('PRAGMA table_info(sessions)').all() as unknown as { name: string }[]).map((c) => c.name);
    if (!cols.includes('case_id')) this.db.exec('ALTER TABLE sessions ADD COLUMN case_id TEXT REFERENCES cases(id) ON DELETE SET NULL');
    if (!cols.includes('terms')) this.db.exec(`ALTER TABLE sessions ADD COLUMN terms TEXT NOT NULL DEFAULT ''`);
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_attempts_session ON attempts(session_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_created ON sessions(created_at);
      CREATE INDEX IF NOT EXISTS idx_sessions_case ON sessions(case_id);
      CREATE INDEX IF NOT EXISTS idx_cases_created ON cases(created_at);
    `);
  }

  // ---------- officers ----------
  countUsers(): number { return (this.db.prepare('SELECT COUNT(*) AS n FROM users').get() as unknown as { n: number }).n; }
  createUser(u: UserRow): void {
    this.db.prepare('INSERT INTO users (id, email, name, pass_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(u.id, u.email, u.name, u.pass_hash, u.role, u.created_at);
  }
  userByEmail(email: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as UserRow | undefined;
  }
  userById(id: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow | undefined;
  }
  listUsers(): Officer[] {
    return (this.db.prepare('SELECT id, email, name, role, created_at FROM users ORDER BY created_at').all() as unknown as (Omit<Officer, 'createdAt'> & { created_at: number })[])
      .map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.created_at }));
  }

  // ---------- sign-in sessions (only a hash of the cookie token is stored) ----------
  addAuthSession(tokenHash: string, userId: string, now: number, ttlMs: number): void {
    this.db.prepare('DELETE FROM auth_sessions WHERE expires_at < ?').run(now);
    this.db.prepare('INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(tokenHash, userId, now, now + ttlMs);
  }
  userForToken(tokenHash: string, now: number): UserRow | undefined {
    return this.db.prepare(`SELECT u.* FROM auth_sessions a JOIN users u ON u.id = a.user_id WHERE a.token_hash = ? AND a.expires_at > ?`)
      .get(tokenHash, now) as unknown as UserRow | undefined;
  }
  removeAuthSession(tokenHash: string): void { this.db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash); }

  // ---------- loan cases ----------
  createCase(c: { id: string; token: string; code: string; borrowerName: string; terms: LoanTerms; lang: LangCode | null; createdBy: string; now: number }): void {
    this.db.prepare(`INSERT INTO cases (id, token, code, borrower_name, principal, weeks, weekly, fee, late_fee, lang, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(c.id, c.token, c.code, c.borrowerName, c.terms.principal, c.terms.weeks,
      c.terms.weekly, c.terms.fee, c.terms.lateFee, c.lang, c.createdBy, c.now);
  }
  codeInUse(code: string): boolean { return !!this.db.prepare('SELECT 1 FROM cases WHERE code = ?').get(code); }
  caseById(id: string): CaseRow | undefined { return this.db.prepare(`${CASE_SELECT} WHERE c.id = ?`).get(id) as unknown as CaseRow | undefined; }
  caseByToken(token: string): CaseRow | undefined { return this.db.prepare(`${CASE_SELECT} WHERE c.token = ?`).get(token) as unknown as CaseRow | undefined; }
  caseByCode(code: string): CaseRow | undefined { return this.db.prepare(`${CASE_SELECT} WHERE c.code = ?`).get(code) as unknown as CaseRow | undefined; }
  listCases(limit: number): CaseRow[] { return this.db.prepare(`${CASE_SELECT} ORDER BY c.created_at DESC LIMIT ?`).all(limit) as unknown as CaseRow[]; }
  setCaseStatus(id: string, status: CaseStatus): void { this.db.prepare('UPDATE cases SET status = ? WHERE id = ?').run(status, id); }
  deleteCase(id: string): void {
    this.db.prepare('DELETE FROM sessions WHERE case_id = ?').run(id);
    this.db.prepare('DELETE FROM cases WHERE id = ?').run(id);
  }

  // ---------- repayments marked by the borrower ----------
  paidWeeks(caseId: string): number[] {
    return (this.db.prepare('SELECT week FROM payments WHERE case_id = ? ORDER BY week').all(caseId) as unknown as { week: number }[]).map((r) => r.week);
  }
  setPaid(caseId: string, week: number, paid: boolean, now = Date.now()): void {
    if (paid) this.db.prepare('INSERT OR IGNORE INTO payments (case_id, week, paid_at) VALUES (?, ?, ?)').run(caseId, week, now);
    else this.db.prepare('DELETE FROM payments WHERE case_id = ? AND week = ?').run(caseId, week);
  }

  // ---------- understanding checks ----------
  createSession(id: string, lang: LangCode, terms: LoanTerms, caseId: string | null, now = Date.now()): void {
    this.db.prepare('INSERT INTO sessions (id, created_at, lang, terms, case_id) VALUES (?, ?, ?, ?, ?)').run(id, now, lang, JSON.stringify(terms), caseId);
  }
  getSession(id: string): SessionRow | undefined {
    return this.db.prepare(`${SESSION_SELECT} WHERE s.id = ?`).get(id) as unknown as SessionRow | undefined;
  }
  addAttempt(sessionId: string, q: QuestionId, a: Omit<AttemptRecord, 'at'>, now = Date.now()): void {
    this.db.prepare('INSERT INTO attempts (session_id, question, text, status, gap, confidence, judge, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(sessionId, q, a.text, a.status, a.gap, a.confidence, a.judge, now);
  }
  attemptsFor(sessionId: string): Map<QuestionId, AttemptRecord[]> {
    const rows = this.db.prepare('SELECT question, text, status, gap, confidence, judge, created_at FROM attempts WHERE session_id = ? ORDER BY id')
      .all(sessionId) as unknown as AttemptRow[];
    const map = new Map<QuestionId, AttemptRecord[]>();
    for (const r of rows) {
      const list = map.get(r.question) ?? [];
      list.push({ text: r.text, status: r.status, gap: r.gap, confidence: r.confidence, judge: r.judge, at: r.created_at });
      map.set(r.question, list);
    }
    return map;
  }
  finishSession(id: string, status: SessionStatus, score: number, flagReason: string, seal: string, now: number): void {
    this.db.prepare('UPDATE sessions SET status = ?, score = ?, flag_reason = ?, seal = ?, finished_at = ? WHERE id = ?')
      .run(status, score, flagReason, seal, now, id);
  }
  listSessions(limit: number, caseId?: string): SessionRow[] {
    return caseId
      ? this.db.prepare(`${SESSION_SELECT} WHERE s.case_id = ? ORDER BY s.created_at DESC LIMIT ?`).all(caseId, limit) as unknown as SessionRow[]
      : this.db.prepare(`${SESSION_SELECT} ORDER BY s.created_at DESC LIMIT ?`).all(limit) as unknown as SessionRow[];
  }
  allFinished(): SessionRow[] {
    return this.db.prepare(`${SESSION_SELECT} WHERE s.status != 'active' ORDER BY s.created_at DESC`).all() as unknown as SessionRow[];
  }
  countActive(): number { return (this.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE status = 'active'").get() as unknown as { n: number }).n; }
  count(): number { return (this.db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as unknown as { n: number }).n; }
  countCases(): { total: number; waiting: number } {
    return this.db.prepare("SELECT COUNT(*) AS total, SUM(status = 'waiting') AS waiting FROM cases").get() as unknown as { total: number; waiting: number };
  }

  /** Used only by the tamper demo: changes a stored answer without updating the seal. */
  tamperFirstAttempt(sessionId: string, newText: string): boolean {
    const r = this.db.prepare('UPDATE attempts SET text = ? WHERE id = (SELECT MIN(id) FROM attempts WHERE session_id = ?)').run(newText, sessionId);
    return Number(r.changes) > 0;
  }
  deleteSession(id: string): void { this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id); }
  clearChecks(): void { this.db.exec("DELETE FROM attempts; DELETE FROM sessions; DELETE FROM payments; DELETE FROM cases;"); }

  // ---------- audit trail ----------
  audit(actor: string | null, action: string, detail = '', now = Date.now()): void {
    this.db.prepare('INSERT INTO audit (at, actor, action, detail) VALUES (?, ?, ?, ?)').run(now, actor, action, detail.slice(0, 300));
  }
  listAudit(limit: number): AuditEntry[] {
    return this.db.prepare(`SELECT a.id, a.at, COALESCE(u.name, a.actor) AS actor, a.action, a.detail FROM audit a
      LEFT JOIN users u ON u.id = a.actor ORDER BY a.id DESC LIMIT ?`).all(limit) as unknown as AuditEntry[];
  }

  close(): void { this.db.close(); }
}
