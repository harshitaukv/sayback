/*
 * Labelled test set for the understanding engine.
 * Each item is something a borrower might say back, labelled by a person by meaning:
 *   understood = the answer states the true loan fact; otherwise the borrower is confused or unclear.
 * It is written by the SayBack team (not field data) and deliberately includes cases the
 * rule engine gets wrong, such as "साढ़े नौ सौ", Tamil number words, and "950 every month".
 */
import type { Gap, LangCode, QuestionId } from './types';

export interface BenchItem {
  q: QuestionId;
  lang: LangCode | 'hinglish';
  text: string;
  understood: boolean;
  gap?: Exclude<Gap, null>; // the specific misunderstanding, where one can be named
}

/** Development set: the engine's language rules were improved using its mistakes on these items. */
export const BENCH: BenchItem[] = [
  // ---- weekly amount (true answer: ₹950 a week) ----
  { q: 'weekly', lang: 'en', text: 'I pay 950 rupees every week', understood: true },
  { q: 'weekly', lang: 'en', text: 'nine fifty every week', understood: true },
  { q: 'weekly', lang: 'en', text: 'nine hundred and fifty rupees weekly', understood: true },
  { q: 'weekly', lang: 'hi', text: 'हर हफ्ते 950 रुपये', understood: true },
  { q: 'weekly', lang: 'hi', text: 'नौ सौ पचास रुपये हर हफ्ते', understood: true },
  { q: 'weekly', lang: 'hinglish', text: 'har hafte nau sau pachas', understood: true },
  { q: 'weekly', lang: 'hi', text: '९५० रुपये', understood: true },
  { q: 'weekly', lang: 'bn', text: 'প্রতি সপ্তাহে ৯৫০ টাকা', understood: true },
  { q: 'weekly', lang: 'ta', text: 'ஒவ்வொரு வாரமும் 950 ரூபாய்', understood: true },
  { q: 'weekly', lang: 'hi', text: 'साढ़े नौ सौ रुपये', understood: true },
  { q: 'weekly', lang: 'ta', text: 'தொள்ளாயிரத்து ஐம்பது ரூபாய்', understood: true },
  { q: 'weekly', lang: 'en', text: '₹950, every Monday', understood: true },
  { q: 'weekly', lang: 'en', text: 'I pay 11,400 every week', understood: false, gap: 'total_instead_of_weekly' },
  { q: 'weekly', lang: 'en', text: 'five hundred rupees', understood: false, gap: 'weekly_other' },
  { q: 'weekly', lang: 'hi', text: 'एक हज़ार रुपये हर हफ्ते', understood: false, gap: 'weekly_other' },
  { q: 'weekly', lang: 'en', text: "I don't know", understood: false },
  { q: 'weekly', lang: 'en', text: 'around a thousand', understood: false, gap: 'weekly_other' },
  { q: 'weekly', lang: 'en', text: '950 every month', understood: false, gap: 'wrong_period' },
  { q: 'weekly', lang: 'hi', text: 'पता नहीं', understood: false },
  { q: 'weekly', lang: 'en', text: 'whatever they ask me to pay', understood: false },
  { q: 'weekly', lang: 'en', text: 'eleven thousand four hundred', understood: false, gap: 'total_instead_of_weekly' },
  { q: 'weekly', lang: 'en', text: 'nine thousand eight hundred', understood: false, gap: 'weekly_other' },

  // ---- late fee (true answer: ₹50 for each missed week) ----
  { q: 'late', lang: 'en', text: 'a late fee of fifty rupees', understood: true },
  { q: 'late', lang: 'en', text: 'they add ₹50 for that week', understood: true },
  { q: 'late', lang: 'hi', text: 'पचास रुपये जुर्माना', understood: true },
  { q: 'late', lang: 'hinglish', text: 'pachas rupaye fine lagega', understood: true },
  { q: 'late', lang: 'hi', text: 'उस हफ्ते का 50 रुपये लेट फीस', understood: true },
  { q: 'late', lang: 'en', text: '₹50 penalty for each week I miss', understood: true },
  { q: 'late', lang: 'en', text: 'fifty rupees extra', understood: true },
  { q: 'late', lang: 'bn', text: '৫০ টাকা জরিমানা', understood: true },
  { q: 'late', lang: 'ta', text: '50 ரூபாய் அபராதம்', understood: true },
  { q: 'late', lang: 'te', text: '50 రూపాయలు జరిమానా', understood: true },
  { q: 'late', lang: 'en', text: 'I must pay fifty more for that week', understood: true },
  { q: 'late', lang: 'hi', text: 'पचास रुपये ज़्यादा देने होंगे', understood: true },
  { q: 'late', lang: 'en', text: 'nothing happens', understood: false, gap: 'late_nothing' },
  { q: 'late', lang: 'hi', text: 'कुछ नहीं होगा', understood: false, gap: 'late_nothing' },
  { q: 'late', lang: 'en', text: 'I will pay next week', understood: false, gap: 'late_other' },
  { q: 'late', lang: 'en', text: 'they charge a penalty', understood: false, gap: 'late_amount' },
  { q: 'late', lang: 'en', text: 'they will take my house', understood: false, gap: 'late_other' },
  { q: 'late', lang: 'en', text: 'no problem, I can skip a week', understood: false, gap: 'late_nothing' },
  { q: 'late', lang: 'en', text: '500 rupees fine', understood: false, gap: 'late_amount' },
  { q: 'late', lang: 'en', text: 'the loan becomes free', understood: false, gap: 'late_nothing' },
  { q: 'late', lang: 'en', text: "I don't know", understood: false, gap: 'late_other' },
  { q: 'late', lang: 'en', text: 'fifty rupees less', understood: false, gap: 'late_direction' },

  // ---- total extra cost (true answer: ₹1,600 = ₹1,400 interest + ₹200 fee) ----
  { q: 'extra', lang: 'en', text: 'sixteen hundred rupees', understood: true },
  { q: 'extra', lang: 'en', text: '1600 extra', understood: true },
  { q: 'extra', lang: 'en', text: 'one thousand six hundred rupees more', understood: true },
  { q: 'extra', lang: 'hi', text: 'सोलह सौ रुपये ज़्यादा', understood: true },
  { q: 'extra', lang: 'en', text: '₹1,600 in total', understood: true },
  { q: 'extra', lang: 'hinglish', text: 'solah sau rupaye', understood: true },
  { q: 'extra', lang: 'bn', text: '১৬০০ টাকা বেশি', understood: true },
  { q: 'extra', lang: 'en', text: '1400 interest plus the 200 fee, so 1600', understood: true },
  { q: 'extra', lang: 'hi', text: '16 सौ रुपये', understood: true },
  { q: 'extra', lang: 'te', text: '1600 రూపాయలు ఎక్కువ', understood: true },
  { q: 'extra', lang: 'hi', text: 'एक हज़ार छह सौ', understood: true },
  { q: 'extra', lang: 'en', text: 'fourteen hundred', understood: false, gap: 'forgot_fee' },
  { q: 'extra', lang: 'en', text: '1400 rupees', understood: false, gap: 'forgot_fee' },
  { q: 'extra', lang: 'en', text: 'only the 200 fee', understood: false, gap: 'only_fee' },
  { q: 'extra', lang: 'en', text: 'there is no interest', understood: false, gap: 'no_interest' },
  { q: 'extra', lang: 'hi', text: 'ब्याज नहीं है', understood: false, gap: 'no_interest' },
  { q: 'extra', lang: 'en', text: 'zero', understood: false, gap: 'no_interest' },
  { q: 'extra', lang: 'en', text: 'five thousand', understood: false, gap: 'extra_other' },
  { q: 'extra', lang: 'en', text: '11,400', understood: false, gap: 'extra_other' },
  { q: 'extra', lang: 'en', text: 'nothing extra', understood: false, gap: 'no_interest' },
  { q: 'extra', lang: 'en', text: "I don't know", understood: false },
  { q: 'extra', lang: 'hi', text: 'चौदह सौ', understood: false, gap: 'forgot_fee' },
];

/**
 * Held-out set: new phrasings written after the engine was finished and never used to change it.
 * Results here are the fairer estimate of how SayBack does on answers it has not seen.
 */
export const HELD_OUT: BenchItem[] = [
  { q: 'weekly', lang: 'en', text: 'every week I give nine hundred fifty', understood: true },
  { q: 'weekly', lang: 'hi', text: 'हफ्ते के 950', understood: true },
  { q: 'weekly', lang: 'hinglish', text: 'saade nau sau har hafte', understood: true },
  { q: 'weekly', lang: 'en', text: '₹ 950/- per week', understood: true },
  { q: 'weekly', lang: 'hi', text: 'मैं हर सप्ताह नौ सौ पचास दूंगी', understood: true },
  { q: 'weekly', lang: 'mr', text: 'दर आठवड्याला नऊशे पन्नास', understood: true },
  { q: 'weekly', lang: 'en', text: '950 daily', understood: false, gap: 'wrong_period' },
  { q: 'weekly', lang: 'en', text: 'thousand rupees', understood: false, gap: 'weekly_other' },
  { q: 'weekly', lang: 'en', text: 'per week 9500', understood: false, gap: 'weekly_other' },
  { q: 'weekly', lang: 'hi', text: 'जितना बोलेंगे उतना', understood: false },
  { q: 'weekly', lang: 'en', text: 'one thousand one hundred forty', understood: false, gap: 'weekly_other' },
  { q: 'late', lang: 'en', text: 'fine of 50 for every late week', understood: true },
  { q: 'late', lang: 'hi', text: 'लेट होने पर 50 रुपये कटेंगे', understood: true },
  { q: 'late', lang: 'hinglish', text: 'pachas rupaye extra dene padenge', understood: true },
  { q: 'late', lang: 'en', text: '₹50 late charge', understood: true },
  { q: 'late', lang: 'hi', text: 'पचास का दंड', understood: true },
  { q: 'late', lang: 'en', text: 'they give me fifty rupees', understood: false },
  { q: 'late', lang: 'hinglish', text: 'koi baat nahi, agle hafte de denge', understood: false, gap: 'late_other' },
  { q: 'late', lang: 'en', text: '50 rupees discount', understood: false, gap: 'late_direction' },
  { q: 'late', lang: 'en', text: 'penalty, I think 100', understood: false, gap: 'late_amount' },
  { q: 'late', lang: 'en', text: 'nothing, they are kind', understood: false, gap: 'late_nothing' },
  { q: 'extra', lang: 'en', text: 'total 1600 more than the loan', understood: true },
  { q: 'extra', lang: 'hi', text: 'सोलह सौ रुपये ऊपर से', understood: true },
  { q: 'extra', lang: 'hinglish', text: 'ek hazaar chhe sau', understood: true },
  { q: 'extra', lang: 'en', text: '16 hundred', understood: true },
  { q: 'extra', lang: 'en', text: '11400 minus 9800 is 1600', understood: true },
  { q: 'extra', lang: 'en', text: 'about two thousand', understood: false, gap: 'extra_other' },
  { q: 'extra', lang: 'en', text: 'only interest 1400', understood: false, gap: 'forgot_fee' },
  { q: 'extra', lang: 'en', text: 'no extra money', understood: false, gap: 'no_interest' },
  { q: 'extra', lang: 'en', text: '200 only', understood: false, gap: 'only_fee' },
  { q: 'extra', lang: 'hi', text: 'डेढ़ हज़ार', understood: false, gap: 'extra_other' },
];

/**
 * Regional coverage set, added in version 2.1 together with Tamil, Telugu, Marathi and Bengali number words.
 * It was written at the same time as those rules, so it shows coverage, not an unbiased score.
 */
export const REGIONAL: BenchItem[] = [
  { q: 'weekly', lang: 'ta', text: 'ஒவ்வொரு வாரமும் தொள்ளாயிரத்து ஐம்பது ரூபாய்', understood: true },
  { q: 'weekly', lang: 'ta', text: 'வாரத்துக்கு 950', understood: true },
  { q: 'weekly', lang: 'ta', text: 'மாதத்திற்கு தொள்ளாயிரத்து ஐம்பது', understood: false, gap: 'wrong_period' },
  { q: 'weekly', lang: 'ta', text: 'ஐநூறு ரூபாய்', understood: false, gap: 'weekly_other' },
  { q: 'late', lang: 'ta', text: 'ஐம்பது ரூபாய் அபராதம்', understood: true },
  { q: 'late', lang: 'ta', text: 'ஒன்றும் ஆகாது', understood: false, gap: 'late_nothing' },
  { q: 'late', lang: 'ta', text: 'அபராதம் போடுவார்கள்', understood: false, gap: 'late_amount' },
  { q: 'extra', lang: 'ta', text: 'ஆயிரத்து அறுநூறு ரூபாய்', understood: true },
  { q: 'extra', lang: 'ta', text: 'ஆயிரத்து நானூறு', understood: false, gap: 'forgot_fee' },
  { q: 'extra', lang: 'ta', text: 'வட்டி இல்லை', understood: false, gap: 'no_interest' },
  { q: 'weekly', lang: 'te', text: 'ప్రతి వారం తొమ్మిది వందల యాభై', understood: true },
  { q: 'weekly', lang: 'te', text: 'నెలకు 950', understood: false, gap: 'wrong_period' },
  { q: 'late', lang: 'te', text: 'యాభై రూపాయలు జరిమానా', understood: true },
  { q: 'late', lang: 'te', text: 'ఏమీ కాదు', understood: false, gap: 'late_nothing' },
  { q: 'extra', lang: 'te', text: 'పదహారు వందలు', understood: true },
  { q: 'extra', lang: 'te', text: 'వెయ్యి నాలుగు వందల', understood: false, gap: 'forgot_fee' },
  { q: 'weekly', lang: 'mr', text: 'दर आठवड्याला नऊशे पन्नास', understood: true },
  { q: 'late', lang: 'mr', text: 'पन्नास रुपये दंड', understood: true },
  { q: 'late', lang: 'mr', text: 'काही होणार नाही', understood: false, gap: 'late_nothing' },
  { q: 'extra', lang: 'mr', text: 'सोळाशे रुपये', understood: true },
  { q: 'extra', lang: 'mr', text: 'चौदाशे', understood: false, gap: 'forgot_fee' },
  { q: 'weekly', lang: 'bn', text: 'প্রতি সপ্তাহে নয়শো পঞ্চাশ টাকা', understood: true },
  { q: 'weekly', lang: 'bn', text: 'মাসে নয়শো পঞ্চাশ', understood: false, gap: 'wrong_period' },
  { q: 'late', lang: 'bn', text: 'পঞ্চাশ টাকা জরিমানা', understood: true },
  { q: 'late', lang: 'bn', text: 'কিছু হবে না', understood: false, gap: 'late_nothing' },
  { q: 'extra', lang: 'bn', text: 'ষোলোশো টাকা', understood: true },
  { q: 'extra', lang: 'bn', text: 'সুদ নেই', understood: false, gap: 'no_interest' },
];
