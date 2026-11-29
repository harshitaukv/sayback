import { describe, expect, it } from 'vitest';
import { askIntent, CT } from '../shared/companion';
import { aprOf, checkOffer, offerProblem, schedule } from '../shared/offer';

describe('offer checker maths', () => {
  it('works out the cost and the yearly rate with fees included', () => {
    const r = checkOffer({ principal: 10000, instalment: 950, count: 12, frequency: 'week', fee: 200, lateFee: 50 });
    expect(r).toMatchObject({ receive: 9800, total: 11400, interest: 1400, extra: 1600 });
    expect(r.apr).toBeGreaterThan(120);
    expect(r.flags.find((f) => f.id === 'apr')?.level).toBe('bad');
  });
  it('matches a standard monthly loan rate', () => {
    // 1,00,000 at 12% a year over 12 months is about 8,885 a month.
    expect(aprOf(100000, 8885, 12, 'month')).toBeCloseTo(12, 0);
  });
  it('gives a cheaper monthly offer a lower rate than a weekly one', () => {
    const weekly = checkOffer({ principal: 10000, instalment: 950, count: 12, frequency: 'week', fee: 200, lateFee: 0 });
    const monthly = checkOffer({ principal: 10000, instalment: 1850, count: 6, frequency: 'month', fee: 100, lateFee: 0 });
    expect(monthly.apr).toBeLessThan(weekly.apr);
    expect(monthly.extra).toBeLessThan(weekly.extra);
  });
  it('flags payments above half the household income', () => {
    const r = checkOffer({ principal: 10000, instalment: 950, count: 12, frequency: 'week', fee: 200, lateFee: 50 }, 6000);
    expect(r.flags.find((f) => f.id === 'afford')).toMatchObject({ level: 'bad', value: 68.6 });
    const ok = checkOffer({ principal: 10000, instalment: 950, count: 12, frequency: 'week', fee: 200, lateFee: 50 }, 20000);
    expect(ok.flags.find((f) => f.id === 'afford')?.level).toBe('good');
  });
  it('explains offers it cannot check', () => {
    expect(offerProblem({ principal: 0, instalment: 950, count: 12, frequency: 'week', fee: 0, lateFee: 0 })).toBe('missing');
    expect(offerProblem({ principal: 10000, instalment: 500, count: 12, frequency: 'week', fee: 0, lateFee: 0 })).toBe('short');
    expect(offerProblem({ principal: 1000, instalment: 500, count: 12, frequency: 'week', fee: 1000, lateFee: 0 })).toBe('fee');
  });
});

describe('repayment schedule', () => {
  it('marks paid, late, due soon and later weeks', () => {
    const day = 86_400_000;
    const now = new Date(2026, 10, 28, 12).getTime();
    const s = schedule(now - 18 * day, 12, [1], now);
    expect(s.map((x) => x.state).slice(0, 4)).toEqual(['paid', 'late', 'soon', 'later']);
  });
});

describe('ask SayBack', () => {
  it('understands the question in six languages', () => {
    expect(askIntent('what if I miss two weeks')).toBe('miss');
    expect(askIntent('अगर मैं 2 हफ्ते न दूँ तो')).toBe('miss');
    expect(askIntent('இன்னும் எவ்வளவு மீதம்')).toBe('left');
    expect(askIntent('తదుపరి వాయిదా ఎప్పుడు')).toBe('next');
    expect(askIntent('এই ঋণে আমার কত খরচ')).toBe('cost');
    expect(askIntent('मी सगळे लवकर भरू शकतो का')).toBe('early');
    expect(askIntent('can they add a hidden charge')).toBe('fee');
    expect(askIntent('hello')).toBeNull();
  });
  it('every chip question maps back to its own answer', () => {
    for (const c of Object.values(CT)) {
      expect(askIntent(c.qMiss)).toBe('miss');
      expect(askIntent(c.qLeft)).toBe('left');
      expect(askIntent(c.qNext)).toBe('next');
      expect(askIntent(c.qCost)).toBe('cost');
      expect(askIntent(c.qEarly)).toBe('early');
      expect(askIntent(c.qFee)).toBe('fee');
    }
  });
  it('has every text in every language', () => {
    const keys = Object.keys(CT.en);
    for (const c of Object.values(CT)) expect(Object.keys(c).sort()).toEqual([...keys].sort());
  });
});
