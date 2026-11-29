// Tamper-evident understanding receipt.
// When a check finishes, the borrower's own words and every verdict are sealed with HMAC-SHA256.
// Changing any stored word later breaks the seal, so a lender can prove what the borrower understood.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { SessionSummary } from '../shared/types';

/** Uses SEAL_SECRET if given, otherwise creates a random key once and keeps it next to the database. */
export function loadSealKey(env: NodeJS.ProcessEnv, keyFile: string | null): Buffer {
  if (env.SEAL_SECRET) return Buffer.from(env.SEAL_SECRET, 'utf8');
  if (!keyFile) return randomBytes(32); // in-memory database (tests)
  if (existsSync(keyFile)) return Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'hex');
  const key = randomBytes(32);
  mkdirSync(dirname(keyFile), { recursive: true });
  writeFileSync(keyFile, key.toString('hex'), { mode: 0o600 });
  return key;
}

type Sealable = Omit<SessionSummary, 'seal' | 'sealValid'>;

// Version 2 also seals the loan terms and the loan case, so the amounts cannot be changed later either.
function canonical(s: Sealable, v: 1 | 2 = 2): string {
  return JSON.stringify({
    v,
    ...(v === 2 ? { caseId: s.caseId, terms: s.terms } : {}),
    id: s.id,
    lang: s.lang,
    createdAt: s.createdAt,
    finishedAt: s.finishedAt,
    status: s.status,
    score: s.score,
    flagReason: s.flagReason,
    results: s.results.map((r) => ({
      q: r.q,
      final: r.final,
      attempts: r.attempts.map((a) => ({ text: a.text, status: a.status, gap: a.gap, judge: a.judge })),
    })),
  });
}

export function sealOf(key: Buffer, s: Sealable, v: 1 | 2 = 2): string {
  return createHmac('sha256', key).update(canonical(s, v)).digest('hex');
}

export function verifySeal(key: Buffer, s: Sealable, seal: string | null): boolean {
  if (!seal) return false;
  const given = Buffer.from(seal, 'hex');
  // Records sealed by version 1 (before loan cases existed) are still verified.
  return ([2, 1] as const).some((v) => {
    const expected = Buffer.from(sealOf(key, s, v), 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Short, readable receipt code, for example "7F3A-91C2-04BE". */
export function receiptCode(seal: string | null): string {
  if (!seal) return '';
  return seal.slice(0, 12).toUpperCase().match(/.{4}/g)!.join('-');
}
