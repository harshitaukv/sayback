// Officer sign-in: scrypt password hashes, HttpOnly session cookies, login lockout and a CSRF header check.
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Officer, Role } from '../shared/types';
import type { Store, UserRow } from './db';

const COOKIE = 'sb_session';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // one working day
const SCRYPT = { N: 16384, r: 8, p: 1, len: 64 };

export const DEMO_LOGIN = { email: 'demo@sayback.app', password: 'SayBack@2026', name: 'Priya Sharma' };

declare module 'express-serve-static-core' {
  interface Request { officer?: Officer }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT.len, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [kind, N, r, p, saltHex, hashHex] = stored.split('$');
  if (kind !== 'scrypt' || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const got = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length, { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(got, expected);
}

/** A password must be at least 10 characters and mix letters with a number or symbol. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'Use at least 10 characters.';
  if (!/[A-Za-z]/.test(pw) || !/[^A-Za-z]/.test(pw)) return 'Mix letters with at least one number or symbol.';
  return null;
}

const tokenHash = (t: string) => createHash('sha256').update(t).digest('hex');
export const toOfficer = (u: UserRow): Officer => ({ id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.created_at });

export function newUser(email: string, name: string, password: string, role: Role): UserRow {
  return { id: randomUUID(), email: email.trim().toLowerCase(), name: name.trim(), pass_hash: hashPassword(password), role, created_at: Date.now() };
}

/** Creates the first accounts: an admin from ADMIN_EMAIL/ADMIN_PASSWORD, and a demo admin when demo tools are on. */
export function bootstrapUsers(store: Store, env: NodeJS.ProcessEnv, demo: boolean): void {
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD && !store.userByEmail(env.ADMIN_EMAIL.toLowerCase())) {
    store.createUser(newUser(env.ADMIN_EMAIL, env.ADMIN_NAME || 'Administrator', env.ADMIN_PASSWORD, 'admin'));
  }
  if (demo && !store.userByEmail(DEMO_LOGIN.email)) {
    store.createUser(newUser(DEMO_LOGIN.email, DEMO_LOGIN.name, DEMO_LOGIN.password, 'admin'));
  }
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function cookieFlags(req: Request, maxAgeSec: number): string {
  const secure = req.secure || process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  return `; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`;
}

export function startSession(store: Store, req: Request, res: Response, user: UserRow): void {
  const token = randomBytes(32).toString('base64url');
  store.addAuthSession(tokenHash(token), user.id, Date.now(), SESSION_TTL_MS);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}${cookieFlags(req, SESSION_TTL_MS / 1000)}`);
}

export function endSession(store: Store, req: Request, res: Response): void {
  const token = readCookie(req, COOKIE);
  if (token) store.removeAuthSession(tokenHash(token));
  res.setHeader('Set-Cookie', `${COOKIE}=${cookieFlags(req, 0)}`);
}

/** Attaches the signed-in officer, if any, to the request. */
export function authenticate(store: Store) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = readCookie(req, COOKIE);
    if (token) {
      const u = store.userForToken(tokenHash(token), Date.now());
      if (u) req.officer = toOfficer(u);
    }
    next();
  };
}

export function requireOfficer(req: Request, res: Response, next: NextFunction) {
  if (!req.officer) return void res.status(401).json({ error: 'Please sign in as a loan officer.' });
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.officer) return void res.status(401).json({ error: 'Please sign in as a loan officer.' });
  if (req.officer.role !== 'admin') return void res.status(403).json({ error: 'Only an administrator can do this.' });
  next();
}

/**
 * Every request that changes data must carry the X-SayBack header. Browsers will not add a custom
 * header to a cross-site form post, so together with SameSite cookies this blocks CSRF.
 */
export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.get('x-sayback') !== '1') return void res.status(403).json({ error: 'Request blocked: missing app header.' });
  next();
}

/** Locks an email and address pair for 15 minutes after 5 wrong passwords. */
export class LoginGuard {
  private fails = new Map<string, { n: number; until: number }>();
  key = (ip: string, email: string) => `${ip}|${email.toLowerCase()}`;
  lockedFor(key: string): number {
    const f = this.fails.get(key);
    return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 60000) : 0;
  }
  fail(key: string): void {
    const f = this.fails.get(key) ?? { n: 0, until: 0 };
    f.n += 1;
    if (f.n >= 5) { f.until = Date.now() + 15 * 60_000; f.n = 0; }
    this.fails.set(key, f);
  }
  succeed(key: string): void { this.fails.delete(key); }
}
