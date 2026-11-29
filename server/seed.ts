// Realistic sample loans and checks for the officer dashboard, judged by the same engine as live answers.
import { randomUUID } from 'node:crypto';
import { derive, type LoanTerms } from '../shared/terms';
import type { LangCode, QuestionId } from '../shared/types';
import type { CaseRow, Store } from './db';
import type { Judge } from './judge';

interface Scenario {
  name: string;
  lang: LangCode;
  minutesAgo: number;
  terms?: LoanTerms;
  answers?: [QuestionId, string][]; // no answers: the loan is still waiting for its check
  flagReason?: string;
}

const STD: LoanTerms = { principal: 10000, weeks: 12, weekly: 950, fee: 200, lateFee: 50 };

const SCENARIOS: Scenario[] = [
  { name: 'Sunita Devi', lang: 'hi', minutesAgo: 190, answers: [['weekly', 'हर हफ्ते नौ सौ पचास'], ['late', 'पचास रुपये जुर्माना'], ['extra', 'सोलह सौ रुपये']] },
  { name: 'Ramesh Kumar', lang: 'en', minutesAgo: 172, answers: [['weekly', 'five hundred rupees'], ['weekly', 'nine fifty every week'], ['late', 'a late fee of fifty rupees'], ['extra', 'fourteen hundred'], ['extra', 'sixteen hundred']] },
  { name: 'Lakshmi Bai', lang: 'hi', minutesAgo: 151, answers: [['weekly', '950 रुपये'], ['late', 'कुछ नहीं होगा'], ['late', 'अगले हफ्ते दे दूँगी'], ['late', 'पता नहीं']], flagReason: 'Could not confirm understanding of: late fee' },
  { name: 'Savita Patil', lang: 'mr', minutesAgo: 138, answers: [['weekly', 'दर आठवड्याला 950'], ['late', '50 दंड'], ['extra', '1600 जास्त']] },
  { name: 'Mohammed Iqbal', lang: 'en', minutesAgo: 117, answers: [['weekly', 'nine fifty'], ['late', 'they charge a penalty'], ['late', 'fifty rupees for that week'], ['extra', 'there is no interest'], ['extra', 'zero'], ['extra', 'nothing extra']], flagReason: 'Could not confirm understanding of: total extra cost' },
  { name: 'Kavitha Murugan', lang: 'ta', minutesAgo: 101, answers: [['weekly', 'ஒவ்வொரு வாரமும் 950'], ['late', '50 ரூபாய் அபராதம்'], ['extra', '1600 ரூபாய்']] },
  { name: 'Rina Das', lang: 'bn', minutesAgo: 84, answers: [['weekly', 'প্রতি সপ্তাহে ৯৫০ টাকা']], flagReason: 'Could not hear the borrower clearly' },
  { name: 'Geeta Yadav', lang: 'hi', minutesAgo: 68, answers: [['weekly', 'साढ़े नौ सौ रुपये'], ['late', 'पचास रुपये लेट फीस'], ['extra', 'चौदह सौ'], ['extra', 'सोलह सौ']] },
  { name: 'Padma Reddy', lang: 'te', minutesAgo: 51, answers: [['weekly', '11400'], ['weekly', 'ప్రతి వారం 950'], ['late', '50 రూపాయలు జరిమానా'], ['extra', '1600 రూపాయలు']] },
  { name: 'Anil Verma', lang: 'en', minutesAgo: 34, terms: { principal: 20000, weeks: 24, weekly: 960, fee: 400, lateFee: 75 }, answers: [['weekly', '960 every week'], ['late', 'a 75 rupee late fee'], ['extra', '3440 in total']] },
  { name: 'Fatima Shaikh', lang: 'hi', minutesAgo: 20, terms: { principal: 15000, weeks: 20, weekly: 860, fee: 300, lateFee: 60 } },
  { name: 'Meena Kumari', lang: 'hi', minutesAgo: 9, terms: { principal: 8000, weeks: 10, weekly: 880, fee: 150, lateFee: 40 } },
];

export async function seedDemo(
  store: Store, judge: Judge, officerId: string,
  createCase: (name: string, terms: LoanTerms, lang: LangCode | null, officerId: string, at?: number) => CaseRow,
  finish: (id: string, flagReason?: string, at?: number) => unknown,
): Promise<number> {
  for (const [i, s] of SCENARIOS.entries()) {
    const terms = s.terms ?? STD;
    const start = Date.now() - s.minutesAgo * 60_000;
    const c = createCase(s.name, terms, s.lang, officerId, start - 10 * 60_000);
    if (!s.answers) continue;
    const id = randomUUID();
    store.createSession(id, s.lang, terms, c.id, start);
    let t = start;
    for (const [q, text] of s.answers) {
      const j = await judge.judge(q, text, s.lang, derive(terms));
      t += 40_000;
      store.addAttempt(id, q, { text, status: j.status, gap: j.gap, confidence: 0.86, judge: j.judge }, t);
    }
    finish(id, s.flagReason, t + 30_000);
    // A few borrowers have already ticked off early payments in their loan companion.
    for (let w = 1; w <= i % 3; w++) store.setPaid(c.id, w, true, t + 60_000 * w);
  }
  return SCENARIOS.length;
}
