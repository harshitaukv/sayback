// Scores the understanding engine against two baselines on labelled test sets.
//  1. Consent only: what most loan voicebots record today. A spoken "yes" passes everyone.
//  2. Digit matching: looks for the right number written in Latin digits, like a basic form filler.
//  3. SayBack: the shared understanding engine (rule-based, no AI key).
// Two sets are reported: the development set (used to improve the rules) and a held-out set (never used).
import { BENCH, HELD_OUT, REGIONAL, type BenchItem } from '../shared/benchData';
import { evaluate, TERMS } from '../shared/logic';

export interface SystemScore {
  id: 'consent' | 'digits' | 'sayback';
  name: string;
  description: string;
  accuracy: number;        // pass/hold decision matches the label
  catchRate: number;       // confused borrowers who were held for help
  falsePassRate: number;   // confused borrowers wrongly passed: the harmful error
  falseAlarmRate: number;  // borrowers who understood but were asked again: a mild cost
}

export interface SetResult {
  name: string;
  items: number;
  understood: number;
  confused: number;
  systems: SystemScore[];
  gapTargeting: { named: number; correct: number; rate: number }; // right reason found, so the right part is re-explained
  misses: { q: string; text: string; expected: 'pass' | 'hold'; got: 'pass' | 'hold' }[];
}

export interface BenchmarkResult { dev: SetResult; heldOut: SetResult; regional: SetResult }

const EXPECTED: Record<BenchItem['q'], number> = { weekly: TERMS.weekly, late: TERMS.lateFee, extra: TERMS.extra };
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

const saybackPasses = (i: BenchItem) => evaluate(i.q, i.text).status === 'correct';
const digitPasses = (i: BenchItem) =>
  [...i.text.matchAll(/\d[\d,]*/g)].some((m) => parseInt(m[0].replace(/,/g, ''), 10) === EXPECTED[i.q]);

function score(set: BenchItem[], id: SystemScore['id'], name: string, description: string, passes: (i: BenchItem) => boolean): SystemScore {
  let right = 0, caught = 0, falsePass = 0, falseAlarm = 0;
  const confused = set.filter((i) => !i.understood).length;
  const understood = set.length - confused;
  for (const item of set) {
    const p = passes(item);
    if (p === item.understood) right++;
    if (!item.understood && !p) caught++;
    if (!item.understood && p) falsePass++;
    if (item.understood && !p) falseAlarm++;
  }
  return {
    id, name, description,
    accuracy: pct(right, set.length),
    catchRate: pct(caught, confused),
    falsePassRate: pct(falsePass, confused),
    falseAlarmRate: pct(falseAlarm, understood),
  };
}

export function scoreSet(name: string, set: BenchItem[]): SetResult {
  const named = set.filter((i) => !i.understood && i.gap);
  const gapCorrect = named.filter((i) => evaluate(i.q, i.text).gap === i.gap).length;
  return {
    name,
    items: set.length,
    understood: set.filter((i) => i.understood).length,
    confused: set.filter((i) => !i.understood).length,
    systems: [
      score(set, 'consent', 'Consent only', 'Reads the terms and records a spoken "yes". Everyone passes.', () => true),
      score(set, 'digits', 'Digit matching', 'Passes only if the right number appears as Latin digits.', digitPasses),
      score(set, 'sayback', 'SayBack engine', 'Reads number words, Indian scripts, fractions, periods and meaning.', saybackPasses),
    ],
    gapTargeting: { named: named.length, correct: gapCorrect, rate: pct(gapCorrect, named.length) },
    misses: set.filter((i) => saybackPasses(i) !== i.understood).map((i) => ({
      q: i.q, text: i.text, expected: i.understood ? 'pass' : 'hold', got: saybackPasses(i) ? 'pass' : 'hold',
    })),
  };
}

export function runBenchmark(): BenchmarkResult {
  return { dev: scoreSet('Development set', BENCH), heldOut: scoreSet('Held-out set', HELD_OUT), regional: scoreSet('Regional coverage set', REGIONAL) };
}
