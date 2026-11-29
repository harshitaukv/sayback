// Loan maths for the offer checker and the borrower's loan companion.
// Everything is computed from the instalments, so it works for any lender's offer.

export type Frequency = 'week' | 'fortnight' | 'month';
export const PERIODS_PER_YEAR: Record<Frequency, number> = { week: 52, fortnight: 26, month: 12 };
export const DAYS_PER_PERIOD: Record<Frequency, number> = { week: 7, fortnight: 14, month: 30 };

export interface Offer {
  principal: number;   // amount sanctioned
  instalment: number;  // paid every period
  count: number;       // number of instalments
  frequency: Frequency;
  fee: number;         // cut before disbursal
  lateFee: number;     // per missed instalment (0 if unknown)
}

export interface OfferResult {
  receive: number;
  total: number;
  interest: number;
  extra: number;            // interest + fee: full cost of the loan
  flatRate: number;         // simple yearly rate on the principal, %
  apr: number;              // yearly rate including the fee, from the cash flows, %
  months: number;           // how long the loan runs
  flags: OfferFlag[];
}

export type FlagLevel = 'good' | 'warn' | 'bad';
export interface OfferFlag { id: 'apr' | 'fee' | 'late' | 'short' | 'afford'; level: FlagLevel; value: number }

/**
 * Yearly rate that makes the instalments repay the cash actually received (principal minus fee).
 * This is the same idea as the Annual Percentage Rate in RBI's Key Facts Statement: fees included.
 * Solved by bisection on the per-period rate.
 */
export function aprOf(receive: number, instalment: number, count: number, frequency: Frequency): number {
  if (receive <= 0 || instalment <= 0 || count <= 0 || instalment * count <= receive) return 0;
  const pv = (r: number) => instalment * (1 - Math.pow(1 + r, -count)) / r;
  let lo = 1e-9, hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > receive) lo = mid; else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * PERIODS_PER_YEAR[frequency] * 1000) / 10;
}

/** SayBack's guide for warning signs. These are guide lines for comparison, not legal limits. */
export const GUIDE = { aprWarn: 24, aprBad: 36, feeWarnPct: 2, lateWarnPct: 10, affordWarn: 40, affordBad: 50 };

export function checkOffer(o: Offer, monthlyIncome?: number | null): OfferResult {
  const receive = o.principal - o.fee;
  const total = o.instalment * o.count;
  const interest = total - o.principal;
  const ppy = PERIODS_PER_YEAR[o.frequency];
  const apr = aprOf(receive, o.instalment, o.count, o.frequency);
  const flatRate = Math.round((interest / o.principal) * (ppy / o.count) * 1000) / 10;
  const feePct = (o.fee / o.principal) * 100;
  const flags: OfferFlag[] = [
    { id: 'apr', level: apr > GUIDE.aprBad ? 'bad' : apr > GUIDE.aprWarn ? 'warn' : 'good', value: apr },
    { id: 'fee', level: feePct > GUIDE.feeWarnPct ? 'warn' : 'good', value: Math.round(feePct * 10) / 10 },
  ];
  if (o.lateFee > 0) {
    const latePct = (o.lateFee / o.instalment) * 100;
    flags.push({ id: 'late', level: latePct > GUIDE.lateWarnPct ? 'warn' : 'good', value: Math.round(latePct * 10) / 10 });
  }
  if (monthlyIncome && monthlyIncome > 0) {
    const share = Math.round(((o.instalment * ppy) / 12 / monthlyIncome) * 1000) / 10;
    flags.push({ id: 'afford', level: share > GUIDE.affordBad ? 'bad' : share > GUIDE.affordWarn ? 'warn' : 'good', value: share });
  }
  return {
    receive, total, interest, extra: interest + o.fee, flatRate, apr,
    months: Math.round((o.count * DAYS_PER_PERIOD[o.frequency]) / 30.4 * 10) / 10, flags,
  };
}

/** Problems that make an offer impossible to check, in plain words (English; the UI maps ids to languages). */
export function offerProblem(o: Offer): 'missing' | 'short' | 'fee' | null {
  if ([o.principal, o.instalment, o.count].some((n) => !n || n <= 0)) return 'missing';
  if (o.fee >= o.principal) return 'fee';
  if (o.instalment * o.count < o.principal) return 'short';
  return null;
}

// ---------- repayment schedule for the loan companion ----------
export interface ScheduleItem { week: number; due: number; paid: boolean; state: 'paid' | 'late' | 'today' | 'soon' | 'later' }

const DAY = 86_400_000;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Week n (1-based) falls due 7 x n days after the loan starts. */
export function schedule(startAt: number, weeks: number, paidWeeks: number[], now = Date.now()): ScheduleItem[] {
  const paid = new Set(paidWeeks);
  const today = startOfDay(now);
  return Array.from({ length: weeks }, (_, i) => {
    const week = i + 1;
    const due = startOfDay(startAt) + week * 7 * DAY;
    const isPaid = paid.has(week);
    const state: ScheduleItem['state'] = isPaid ? 'paid' : due < today ? 'late' : due === today ? 'today' : due - today <= 3 * DAY ? 'soon' : 'later';
    return { week, due, paid: isPaid, state };
  });
}

export function daysBetween(from: number, to: number): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY);
}
