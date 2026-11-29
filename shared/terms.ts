// Loan terms. Every check is judged against the terms of the borrower's own loan.

export interface LoanTerms {
  principal: number; // amount borrowed
  weeks: number;     // number of weekly instalments
  weekly: number;    // instalment paid every week
  fee: number;       // processing fee cut before disbursal
  lateFee: number;   // charged for each missed week
}

export interface DerivedTerms extends LoanTerms {
  receive: number;   // cash in hand: principal minus fee
  total: number;     // weekly x weeks
  interest: number;  // total minus principal
  extra: number;     // interest plus fee: the full cost of the loan
  flatAnnualRate: number; // simple yearly rate on the principal, for the officer's reference
}

export const DEFAULT_LOAN: LoanTerms = { principal: 10000, weeks: 12, weekly: 950, fee: 200, lateFee: 50 };

export function derive(t: LoanTerms): DerivedTerms {
  const total = t.weekly * t.weeks;
  const interest = total - t.principal;
  return {
    ...t,
    receive: t.principal - t.fee,
    total,
    interest,
    extra: interest + t.fee,
    flatAnnualRate: Math.round((interest / t.principal) * (52 / t.weeks) * 1000) / 10,
  };
}

/** Returns a plain-language problem with the terms, or null if they make sense. */
export function checkTerms(t: LoanTerms): string | null {
  const ints = [t.principal, t.weeks, t.weekly, t.fee, t.lateFee];
  if (ints.some((n) => !Number.isInteger(n) || n < 0)) return 'Use whole rupee amounts and whole weeks.';
  if (t.principal < 500 || t.principal > 1_000_000) return 'The loan amount must be between ₹500 and ₹10,00,000.';
  if (t.weeks < 4 || t.weeks > 104) return 'Repayment must take between 4 and 104 weeks.';
  if (t.weekly < 10) return 'The weekly instalment is too small.';
  if (t.weekly * t.weeks < t.principal) return 'The instalments add up to less than the loan amount.';
  if (t.fee >= t.principal) return 'The processing fee must be smaller than the loan amount.';
  if (t.lateFee > t.weekly) return 'The late fee should not be more than one weekly instalment.';
  return null;
}

/** ₹10,000 / ₹1,00,000: Indian digit grouping. */
export function inr(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

/** Fills {principal}, {weekly}, {weeks}... in a phrase with this loan's amounts. */
export function fillTerms(template: string, t: DerivedTerms): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => {
    if (key === 'weeks') return String(t.weeks);
    const v = (t as unknown as Record<string, number>)[key];
    return typeof v === 'number' ? inr(v) : m;
  });
}
