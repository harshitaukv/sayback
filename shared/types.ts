// Types shared by the browser app and the server.
import type { DerivedTerms, LoanTerms } from './terms';

export type LangCode = 'hi' | 'en' | 'mr' | 'ta' | 'te' | 'bn';
export type QuestionId = 'weekly' | 'late' | 'extra';
export type Verdict = 'correct' | 'partial' | 'wrong' | 'unclear';
export type Gap =
  | 'empty' | 'no_number' | 'total_instead_of_weekly' | 'weekly_other' | 'wrong_period'
  | 'late_nothing' | 'late_amount' | 'late_direction' | 'late_other'
  | 'forgot_fee' | 'only_fee' | 'no_interest' | 'extra_other' | null;

export interface Evaluation {
  status: Verdict;
  gap: Gap;
  numbers: number[];
}

export interface JudgedAttempt {
  status: Verdict;
  gap: Gap;
  judge: 'rules' | 'ai';
  attempt: number;
  questionFinal: QuestionFinal;
}

export type QuestionFinal = 'correct' | 'failed' | 'open' | 'skipped';
export type SessionStatus = 'active' | 'passed' | 'flagged';

export interface AttemptRecord {
  text: string;
  status: Verdict;
  gap: Gap;
  confidence: number | null;
  judge: 'rules' | 'ai';
  at: number;
}

export interface QuestionResult {
  q: QuestionId;
  final: QuestionFinal;
  attempts: AttemptRecord[];
}

export interface SessionSummary {
  id: string;
  caseId: string | null;
  terms: LoanTerms;
  createdAt: number;
  finishedAt: number | null;
  lang: LangCode;
  status: SessionStatus;
  score: number;
  flagReason: string;
  results: QuestionResult[];
}

/** A session as the API returns it, with its tamper-evident receipt. */
export interface SessionView extends SessionSummary {
  borrowerName: string | null;
  receipt: string;
  sealValid: boolean | null; // null while the check is still running
}

export interface QuestionStat {
  q: QuestionId;
  answered: number;
  firstTry: number;
  afterHelp: number;
  needsOfficer: number;
}

export interface Stats {
  total: number;
  passed: number;
  flagged: number;
  active: number;
  avgScore: number;
  firstTryRate: number;
  perQuestion: QuestionStat[];
  byLanguage: { lang: LangCode; count: number }[];
  loans: { total: number; waiting: number };
}

export interface Health {
  ok: boolean;
  judge: 'rules' | 'ai';
  aiKey: 'set' | 'key not set';
  cloudVoice: 'on' | 'key not set';
  demo: boolean;
  sessions: number;
  version: string;
}

export type CaseStatus = 'waiting' | 'passed' | 'flagged';

/** A loan an officer has set up for one borrower. The borrower opens it with a link, QR or 6-digit code. */
export interface CaseView {
  id: string;
  token: string;
  code: string;
  borrowerName: string;
  terms: DerivedTerms;
  lang: LangCode | null;
  status: CaseStatus;
  createdAt: number;
  createdBy: string;
  checks: number;
  lastScore: number | null;
  lastCheckAt: number | null;
  paidWeeks: number;
}

/** What a borrower's phone may see about their loan: first name and terms, nothing else. */
export interface PublicCase {
  startAt: number;
  paidWeeks: number[];
  firstName: string;
  terms: DerivedTerms;
  lang: LangCode | null;
  status: CaseStatus;
}

export type Role = 'admin' | 'officer';
export interface Officer { id: string; email: string; name: string; role: Role; createdAt: number }
export interface AuditEntry { id: number; at: number; actor: string | null; action: string; detail: string }
