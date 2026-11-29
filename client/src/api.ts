// Typed client for the SayBack API. Every request that changes data carries the X-SayBack header (CSRF guard).
import type {
  AuditEntry, CaseView, Gap, Health, LangCode, Officer, PublicCase, QuestionFinal, QuestionId, Role, SessionView, Stats, Verdict,
} from '../../shared/types';
import type { LoanTerms } from '../../shared/terms';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function raw(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-SayBack': '1', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new ApiError(res.status, body.error || res.statusText);
  }
  return res;
}
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await raw(url, init);
  return (res.status === 204 ? undefined : await res.json()) as T;
}
const post = <T>(url: string, body?: unknown) => call<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) });
const del = (url: string) => call<void>(url, { method: 'DELETE' });

export interface AnswerVerdict { status: Verdict; gap: Gap; judge: 'rules' | 'ai'; attempt: number; questionFinal: QuestionFinal }

export const api = {
  health: () => call<Health>('/api/health'),

  // borrower
  findCode: (code: string) => post<{ token: string }>('/api/public/code', { code }),
  publicCase: (token: string) => call<PublicCase>(`/api/public/cases/${encodeURIComponent(token)}`),
  setPaid: (token: string, week: number, paid: boolean) =>
    post<{ paidWeeks: number[] }>(`/api/public/cases/${encodeURIComponent(token)}/payments`, { week, paid }),
  tts: async (text: string, lang: LangCode) => (await raw('/api/tts', { method: 'POST', body: JSON.stringify({ text, lang }) })).blob(),
  createSession: (lang: LangCode, caseToken?: string | null) => post<{ id: string }>('/api/sessions', caseToken ? { lang, caseToken } : { lang }),
  answer: (id: string, q: QuestionId, text: string, confidence: number | null) =>
    post<AnswerVerdict>(`/api/sessions/${id}/answers`, { q, text, confidence }),
  finish: (id: string, flagReason?: string) => post<SessionView>(`/api/sessions/${id}/finish`, flagReason ? { flagReason } : {}),
  withdraw: (id: string) => del(`/api/sessions/${id}`),

  // officers
  login: (email: string, password: string) => post<Officer>('/api/auth/login', { email, password }),
  logout: () => post<void>('/api/auth/logout'),
  me: () => call<Officer>('/api/auth/me'),
  demoLogin: () => call<{ email: string; password: string }>('/api/auth/demo'),
  sessions: (limit = 80) => call<SessionView[]>(`/api/sessions?limit=${limit}`),
  stats: () => call<Stats>('/api/stats'),
  cases: () => call<CaseView[]>('/api/cases'),
  createCase: (borrowerName: string, terms: LoanTerms, lang: LangCode | null) => post<CaseView>('/api/cases', { borrowerName, terms, lang }),
  caseDetail: (id: string) => call<{ case: CaseView; checks: SessionView[] }>(`/api/cases/${id}`),
  deleteCase: (id: string) => del(`/api/cases/${id}`),
  audit: () => call<AuditEntry[]>('/api/audit'),
  users: () => call<Officer[]>('/api/users'),
  addUser: (u: { email: string; name: string; password: string; role: Role }) => post<Officer>('/api/users', u),
  seed: () => post<{ created: number }>('/api/demo/seed'),
  tamper: (id: string) => post<SessionView>(`/api/demo/tamper/${id}`),
  clearAll: () => del('/api/demo/data'),
};
