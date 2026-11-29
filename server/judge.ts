// Decides whether a spoken answer shows understanding.
// Default: the shared rule engine (no keys). Optional: an AI model for answers the rules cannot read,
// such as number words in Tamil or Telugu. If the key is missing or the AI fails, the rules decide.
import { evaluate } from '../shared/logic';
import { inr, type DerivedTerms } from '../shared/terms';
import type { Gap, LangCode, QuestionId, Verdict } from '../shared/types';

export interface Judgement { status: Verdict; gap: Gap; judge: 'rules' | 'ai' }

export interface Judge {
  mode: 'rules' | 'ai';
  judge(q: QuestionId, text: string, lang: LangCode, terms: DerivedTerms): Promise<Judgement>;
}

const QUESTION_TEXT: Record<QuestionId, string> = {
  weekly: 'How much will you pay every week?',
  late: 'What happens if you miss a payment?',
  extra: 'How much extra money will you pay in total, beyond the loan amount?',
};
const expected = (q: QuestionId, t: DerivedTerms): string => ({
  weekly: `${inr(t.weekly)} every week`,
  late: `a late fee of ${inr(t.lateFee)} for each missed week`,
  extra: `${inr(t.extra)} in total (${inr(t.interest)} interest plus the ${inr(t.fee)} fee)`,
})[q];
const VERDICTS: Verdict[] = ['correct', 'partial', 'wrong', 'unclear'];

export function createJudge(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): Judge {
  const key = env.OPENAI_API_KEY?.trim();
  const rules: Judge = {
    mode: 'rules',
    async judge(q, text, _lang, terms) {
      const e = evaluate(q, text, terms);
      return { status: e.status, gap: e.gap, judge: 'rules' };
    },
  };
  if (!key) return rules;

  const base = (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = env.OPENAI_MODEL || 'gpt-4o-mini';

  return {
    mode: 'ai',
    async judge(q, text, lang, terms) {
      const byRules = evaluate(q, text, terms);
      // The rules are exact for numbers they can read; only ask the AI when the rules could not understand the answer.
      const rulesUnsure = byRules.status === 'unclear' || (byRules.status === 'wrong' && byRules.numbers.length === 0);
      if (!rulesUnsure) return { status: byRules.status, gap: byRules.gap, judge: 'rules' };
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetchImpl(`${base}/chat/completions`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            temperature: 0,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: 'You check whether a first-time borrower understood one loan term. Reply only with JSON: {"status":"correct|partial|wrong|unclear"}. Be strict: "correct" only if the answer clearly states the expected fact.' },
              { role: 'user', content: `Language code: ${lang}\nQuestion: ${QUESTION_TEXT[q]}\nExpected fact: ${expected(q, terms)}\nBorrower said: "${text.slice(0, 300)}"` },
            ],
          }),
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`AI returned ${res.status}`);
        const data = await res.json() as { choices?: { message?: { content?: string } }[] };
        const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}') as { status?: string };
        const status = VERDICTS.includes(parsed.status as Verdict) ? (parsed.status as Verdict) : byRules.status;
        return { status, gap: status === 'correct' ? null : byRules.gap, judge: 'ai' };
      } catch {
        return { status: byRules.status, gap: byRules.gap, judge: 'rules' };
      }
    },
  };
}
