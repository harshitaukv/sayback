import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';
import { DEMO_LOGIN } from '../server/auth';
import { Store } from '../server/db';
import { createJudge } from '../server/judge';
import { loadSealKey } from '../server/seal';
import { createCloudVoice } from '../server/tts';

let store: Store;
let app: ReturnType<typeof createApp>['app'];
let hub: ReturnType<typeof createApp>['hub'];
const H = { 'X-SayBack': '1' };

beforeEach(() => {
  store = new Store(':memory:');
  ({ app, hub } = createApp({ store, judge: createJudge({}), voice: createCloudVoice({}), sealKey: loadSealKey({}, null) }));
});
afterEach(() => { hub.close(); store.close(); });

async function signIn() {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set(H).send({ email: DEMO_LOGIN.email, password: DEMO_LOGIN.password }).expect(200);
  return agent;
}
const post = (url: string, body: object = {}) => request(app).post(url).set(H).send(body);
const answer = (id: string, q: string, text: string) => post(`/api/sessions/${id}/answers`, { q, text, confidence: 0.9 });

describe('health and keys', () => {
  it('starts with no keys and says so', async () => {
    const r = await request(app).get('/api/health').expect(200);
    expect(r.body).toMatchObject({ ok: true, judge: 'rules', aiKey: 'key not set', cloudVoice: 'key not set' });
    await post('/api/tts', { text: 'வணக்கம்', lang: 'ta' }).expect(404);
  });
});

describe('security', () => {
  it('protects officer data', async () => {
    for (const url of ['/api/sessions', '/api/stats', '/api/cases', '/api/audit', '/api/events']) await request(app).get(url).expect(401);
  });
  it('rejects writes without the app header (CSRF guard)', async () => {
    await request(app).post('/api/auth/login').send({ email: DEMO_LOGIN.email, password: DEMO_LOGIN.password }).expect(403);
  });
  it('signs in with an HttpOnly, SameSite cookie and signs out', async () => {
    const r = await post('/api/auth/login', { email: DEMO_LOGIN.email, password: DEMO_LOGIN.password }).expect(200);
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(r.body).not.toHaveProperty('pass_hash');
    const agent = await signIn();
    await agent.get('/api/auth/me').expect(200);
    await agent.post('/api/auth/logout').set(H).expect(204);
    await agent.get('/api/auth/me').expect(401);
  });
  it('locks sign-in after 5 wrong passwords', async () => {
    for (let i = 0; i < 5; i++) await post('/api/auth/login', { email: DEMO_LOGIN.email, password: 'wrong-password' }).expect(401);
    await post('/api/auth/login', { email: DEMO_LOGIN.email, password: DEMO_LOGIN.password }).expect(429);
  });
  it('lets only an admin add team members, with a strong password', async () => {
    const admin = await signIn();
    await admin.post('/api/users').set(H).send({ email: 'ravi@lender.in', name: 'Ravi', password: 'short', role: 'officer' }).expect(400);
    await admin.post('/api/users').set(H).send({ email: 'ravi@lender.in', name: 'Ravi', password: 'field-officer-2026', role: 'officer' }).expect(201);
    const ravi = request.agent(app);
    await ravi.post('/api/auth/login').set(H).send({ email: 'ravi@lender.in', password: 'field-officer-2026' }).expect(200);
    await ravi.get('/api/cases').expect(200);
    await ravi.get('/api/users').expect(403);
  });
  it('sends security headers', async () => {
    const r = await request(app).get('/api/health');
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['x-frame-options']).toBe('DENY');
  });
});

describe('loan cases', () => {
  it('creates a loan with its own terms and a borrower link and code', async () => {
    const officer = await signIn();
    await officer.post('/api/cases').set(H).send({ borrowerName: 'Asha', terms: { principal: 5000, weeks: 10, weekly: 400, fee: 0, lateFee: 20 } }).expect(400);
    const c = (await officer.post('/api/cases').set(H)
      .send({ borrowerName: 'Asha Devi', lang: 'ta', terms: { principal: 20000, weeks: 24, weekly: 960, fee: 400, lateFee: 75 } }).expect(201)).body;
    expect(c.code).toMatch(/^\d{6}$/);
    expect(c.terms).toMatchObject({ total: 23040, interest: 3040, extra: 3440, receive: 19600 });

    const { token } = (await post('/api/public/code', { code: c.code }).expect(200)).body;
    const pub = (await request(app).get(`/api/public/cases/${token}`).expect(200)).body;
    expect(pub).toMatchObject({ firstName: 'Asha', lang: 'ta' });
    expect(pub).not.toHaveProperty('borrowerName');

    // The check is judged against this loan's amounts, not the demo loan.
    const id = (await post('/api/sessions', { lang: 'ta', caseToken: token }).expect(201)).body.id;
    expect((await answer(id, 'weekly', '950')).body.status).toBe('wrong');
    expect((await answer(id, 'weekly', '960 ஒவ்வொரு வாரமும்')).body.status).toBe('correct');
    expect((await answer(id, 'late', '75 ரூபாய் அபராதம்')).body.status).toBe('correct');
    expect((await answer(id, 'extra', '3040')).body).toMatchObject({ status: 'partial', gap: 'forgot_fee' });
    await answer(id, 'extra', '3440');
    const done = (await post(`/api/sessions/${id}/finish`).expect(200)).body;
    expect(done).toMatchObject({ status: 'passed', sealValid: true, caseId: c.id });

    const detail = (await officer.get(`/api/cases/${c.id}`).expect(200)).body;
    expect(detail.case.status).toBe('passed');
    expect(detail.checks[0].borrowerName).toBe('Asha Devi');
  });
  it('rejects unknown codes and links', async () => {
    await post('/api/public/code', { code: '000000' }).expect(404);
    await post('/api/public/code', { code: 'abc' }).expect(400);
    await request(app).get('/api/public/cases/not-a-real-token-123').expect(404);
  });
});

describe('the understanding check', () => {
  it('runs a practice check on the demo loan, scores it on the server and seals it', async () => {
    const id = (await post('/api/sessions', { lang: 'en' }).expect(201)).body.id;
    expect((await answer(id, 'weekly', 'five hundred')).body).toMatchObject({ status: 'wrong', questionFinal: 'open' });
    expect((await answer(id, 'weekly', 'nine fifty every week')).body).toMatchObject({ status: 'correct', questionFinal: 'correct' });
    expect((await answer(id, 'late', 'fifty rupees late fee')).body.status).toBe('correct');
    expect((await answer(id, 'extra', 'fourteen hundred')).body).toMatchObject({ status: 'partial', gap: 'forgot_fee' });
    await answer(id, 'extra', 'sixteen hundred');
    const done = (await post(`/api/sessions/${id}/finish`).expect(200)).body;
    expect(done).toMatchObject({ status: 'passed', score: 67, sealValid: true });
    expect(done.receipt).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
  it('will not pass a borrower the server has not seen answer correctly', async () => {
    const id = (await post('/api/sessions', { lang: 'hi' })).body.id;
    await answer(id, 'weekly', '950');
    const done = (await post(`/api/sessions/${id}/finish`).expect(200)).body;
    expect(done.status).toBe('flagged');
    expect(done.results.map((r: { final: string }) => r.final)).toEqual(['correct', 'skipped', 'skipped']);
  });
  it('stops answers after three tries and after a question is decided', async () => {
    const id = (await post('/api/sessions', { lang: 'hi' })).body.id;
    for (const t of ['zero', 'nothing', 'no interest']) await answer(id, 'extra', t).expect(200);
    await answer(id, 'extra', '1600').expect(409);
    await answer(id, 'weekly', '950').expect(200);
    await answer(id, 'weekly', '950').expect(409);
  });
  it('rejects bad input', async () => {
    await post('/api/sessions', { lang: 'fr' }).expect(400);
    const id = (await post('/api/sessions', { lang: 'hi' })).body.id;
    await answer(id, 'monthly', 'x').expect(400);
    await answer(id, 'weekly', '').expect(400);
    await post('/api/sessions/nope/answers', { q: 'weekly', text: '950' }).expect(404);
  });
  it('deletes an unfinished check when the borrower withdraws consent', async () => {
    const id = (await post('/api/sessions', { lang: 'hi' })).body.id;
    await request(app).delete(`/api/sessions/${id}`).set(H).expect(204);
    const officer = await signIn();
    await officer.get(`/api/sessions/${id}`).expect(404);
  });
});

describe('officer tools', () => {
  it('seeds sample loans, reports stats, and detects tampering', async () => {
    const officer = await signIn();
    await officer.post('/api/demo/seed').set(H).expect(201);
    const cases = (await officer.get('/api/cases').expect(200)).body;
    expect(cases.length).toBe(12);
    expect(cases.filter((c: { status: string }) => c.status === 'waiting').length).toBe(2);
    const s = (await officer.get('/api/stats').expect(200)).body;
    expect(s.total).toBe(10);
    expect(s.loans).toEqual({ total: 12, waiting: 2 });
    const list = (await officer.get('/api/sessions').expect(200)).body;
    expect(list.every((x: { sealValid: boolean }) => x.sealValid)).toBe(true);
    const after = (await officer.post(`/api/demo/tamper/${list[0].id}`).set(H).expect(200)).body;
    expect(after.sealValid).toBe(false);
    const audit = (await officer.get('/api/audit').expect(200)).body;
    expect(audit.map((a: { action: string }) => a.action)).toEqual(expect.arrayContaining(['Signed in', 'Added sample data', 'Ran seal test']));
  });
  it('publishes the benchmark', async () => {
    const b = (await request(app).get('/api/benchmark').expect(200)).body;
    const sayback = b.heldOut.systems.find((x: { id: string }) => x.id === 'sayback');
    const consent = b.heldOut.systems.find((x: { id: string }) => x.id === 'consent');
    expect(sayback.falsePassRate).toBeLessThan(consent.falsePassRate);
  });
});

describe('loan companion payments', () => {
  it('lets the borrower mark weeks paid, and the officer sees the count', async () => {
    const officer = await signIn();
    const c = (await officer.post('/api/cases').set(H).send({ borrowerName: 'Lakshmi N', lang: 'te',
      terms: { principal: 10000, weeks: 12, weekly: 950, fee: 200, lateFee: 50 } }).expect(201)).body;
    const { token } = (await post('/api/public/code', { code: c.code }).expect(200)).body;
    expect((await request(app).get(`/api/public/cases/${token}`)).body).toMatchObject({ paidWeeks: [] });
    expect((await post(`/api/public/cases/${token}/payments`, { week: 2, paid: true }).expect(200)).body.paidWeeks).toEqual([2]);
    expect((await post(`/api/public/cases/${token}/payments`, { week: 1, paid: true }).expect(200)).body.paidWeeks).toEqual([1, 2]);
    await post(`/api/public/cases/${token}/payments`, { week: 2, paid: true }).expect(200); // repeat is harmless
    expect((await post(`/api/public/cases/${token}/payments`, { week: 2, paid: false }).expect(200)).body.paidWeeks).toEqual([1]);
    await post(`/api/public/cases/${token}/payments`, { week: 13, paid: true }).expect(400); // beyond the loan
    await post(`/api/public/cases/${token}/payments`, { week: 'x', paid: true }).expect(400);
    await post('/api/public/cases/not-a-token/payments', { week: 1, paid: true }).expect(404);
    await request(app).post(`/api/public/cases/${token}/payments`).send({ week: 1, paid: true }).expect(403); // CSRF header
    expect((await officer.get(`/api/cases/${c.id}`).expect(200)).body.case.paidWeeks).toBe(1);
    const pub = (await request(app).get(`/api/public/cases/${token}`)).body;
    expect(pub.paidWeeks).toEqual([1]);
    expect(typeof pub.startAt).toBe('number');
  });
});
