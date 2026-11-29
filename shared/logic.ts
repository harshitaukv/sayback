/*
 * SayBack scoring engine, shared by the browser and the server.
 * Reads spoken numbers in any supported script, understands yes/no in six languages,
 * and checks each answer against the real loan terms. Rule-based: no keys or cloud calls.
 */
import type { Evaluation, Gap, LangCode, QuestionFinal, QuestionId, QuestionResult, Verdict } from './types';
import { DEFAULT_LOAN, derive, type DerivedTerms } from './terms';

// The default demo loan. Real checks use the borrower's own loan terms.
export const TERMS: DerivedTerms = derive(DEFAULT_LOAN);

export const QUESTION_IDS: QuestionId[] = ['weekly', 'late', 'extra'];
export const MAX_ATTEMPTS = 3; // first answer plus two retries after re-explaining

// ---------- text normalising ----------
const DIGIT_SETS = [
  '०१२३४५६७८९', // Devanagari (Hindi, Marathi)
  '০১২৩৪৫৬৭৮৯', // Bengali
  '౦౧౨౩౪౫౬౭౮౯', // Telugu
  '௦௧௨௩௪௫௬௭௮௯', // Tamil
];

export function normalizeDigits(text: string): string {
  let out = '';
  for (const ch of text ?? '') {
    let mapped = ch;
    for (const set of DIGIT_SETS) {
      const i = set.indexOf(ch);
      if (i >= 0) { mapped = String(i); break; }
    }
    out += mapped;
  }
  return out;
}

export function tokenize(text: string): string[] {
  return normalizeDigits(text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

// ---------- number words ----------
const EN_SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

// Hindi 1..99 in Devanagari. Hindi numbers are irregular, so each one is listed.
const HI_LIST = ('एक दो तीन चार पाँच छह सात आठ नौ दस ' +
  'ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस ' +
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस ' +
  'इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस ' +
  'इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास ' +
  'इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ ' +
  'इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर ' +
  'इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी ' +
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे ' +
  'इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split(' ');

const HI_SMALL: Record<string, number> = {};
HI_LIST.forEach((w, i) => { HI_SMALL[w] = i + 1; });
Object.assign(HI_SMALL, {
  'पांच': 5, 'छः': 6, 'छे': 6, 'पन्द्रह': 15,
  // Roman-script Hinglish. Forms that are also common English words ("do", "saath") are left out on purpose.
  ek: 1, chaar: 4, char: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8,
  nau: 9, das: 10, barah: 12, pandrah: 15, solah: 16, bees: 20, pachas: 50,
});

// Tamil, Telugu, Marathi and Bengali number words (1-99 where common, plus the forms used for loan amounts).
const REGIONAL_SMALL: Record<string, number> = {
  // Tamil (with joining forms such as இருபத்து, which come before a unit)
  'ஒன்று': 1, 'ஒரு': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'நாலு': 4, 'ஐந்து': 5, 'அஞ்சு': 5, 'ஆறு': 6, 'ஏழு': 7,
  'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10, 'பதினொன்று': 11, 'பன்னிரண்டு': 12, 'பதிமூன்று': 13, 'பதினான்கு': 14, 'பதினைந்து': 15,
  'பதினாறு': 16, 'பதினேழு': 17, 'பதினெட்டு': 18, 'பத்தொன்பது': 19, 'இருபது': 20, 'இருபத்து': 20, 'முப்பது': 30, 'முப்பத்து': 30,
  'நாற்பது': 40, 'நாற்பத்து': 40, 'ஐம்பது': 50, 'ஐம்பத்து': 50, 'அம்பது': 50, 'அறுபது': 60, 'அறுபத்து': 60, 'எழுபது': 70, 'எழுபத்து': 70,
  'எண்பது': 80, 'எண்பத்து': 80, 'தொண்ணூறு': 90, 'தொண்ணூற்று': 90, 'எழுபத்தைந்து': 75, 'இருபத்தைந்து': 25,
  // Telugu
  'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'అయిదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9,
  'పది': 10, 'పదకొండు': 11, 'పన్నెండు': 12, 'పదమూడు': 13, 'పద్నాలుగు': 14, 'పదునాలుగు': 14, 'పదిహేను': 15, 'పదహారు': 16,
  'పదిహేడు': 17, 'పద్దెనిమిది': 18, 'పందొమ్మిది': 19, 'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70,
  'ఎనభై': 80, 'తొంభై': 90, 'డెబ్బై ఐదు': 75,
  // Marathi (shares many forms with Hindi)
  'दोन': 2, 'पाच': 5, 'सहा': 6, 'नऊ': 9, 'दहा': 10, 'अकरा': 11, 'बारा': 12, 'तेरा': 13, 'चौदा': 14, 'पंधरा': 15, 'सोळा': 16,
  'सतरा': 17, 'एकोणीस': 19, 'वीस': 20, 'पंचवीस': 25, 'चाळीस': 40, 'पन्नास': 50, 'पंचाहत्तर': 75, 'ऐंशी': 80, 'नव्वद': 90,
  // Bengali
  'এক': 1, 'দুই': 2, 'দু': 2, 'তিন': 3, 'চার': 4, 'পাঁচ': 5, 'ছয়': 6, 'সাত': 7, 'আট': 8, 'নয়': 9, 'দশ': 10,
  'এগারো': 11, 'বারো': 12, 'তেরো': 13, 'চোদ্দ': 14, 'চৌদ্দ': 14, 'পনেরো': 15, 'ষোলো': 16, 'ষোল': 16, 'সতেরো': 17, 'আঠারো': 18,
  'উনিশ': 19, 'কুড়ি': 20, 'বিশ': 20, 'ত্রিশ': 30, 'চল্লিশ': 40, 'পঞ্চাশ': 50, 'ষাট': 60, 'সত্তর': 70, 'পঁচাত্তর': 75, 'আশি': 80, 'নব্বই': 90,
};

/**
 * Whole amounts said as one word, common in Tamil, Marathi and Bengali:
 * தொள்ளாயிரத்து (900, joining form), नऊशे (900), ষোলোশো (1,600), பத்தாயிரம் (10,000).
 * They add to whatever follows: தொள்ளாயிரத்து ஐம்பது = 900 + 50 = 950.
 */
const COMPOSITE: Record<string, number> = {
  // Tamil hundreds, in plain and joining (-று / -த்து) forms
  'இருநூறு': 200, 'இருநூற்று': 200, 'முந்நூறு': 300, 'முன்னூறு': 300, 'முந்நூற்று': 300, 'முன்னூற்று': 300,
  'நானூறு': 400, 'நானூற்று': 400, 'ஐநூறு': 500, 'ஐநூற்று': 500, 'அறுநூறு': 600, 'அறுநூற்று': 600, 'எழுநூறு': 700, 'எழுநூற்று': 700,
  'எண்ணூறு': 800, 'எண்ணூற்று': 800, 'தொள்ளாயிரம்': 900, 'தொள்ளாயிரத்து': 900, 'நூற்று': 100,
  // Tamil thousands
  'இரண்டாயிரம்': 2000, 'இரண்டாயிரத்து': 2000, 'மூவாயிரம்': 3000, 'மூவாயிரத்து': 3000, 'நாலாயிரம்': 4000, 'நான்காயிரம்': 4000,
  'ஐயாயிரம்': 5000, 'ஐயாயிரத்து': 5000, 'ஆறாயிரம்': 6000, 'ஏழாயிரம்': 7000, 'எட்டாயிரம்': 8000, 'ஒன்பதாயிரம்': 9000,
  'பத்தாயிரம்': 10000, 'பத்தாயிரத்து': 10000, 'பதினோராயிரம்': 11000, 'பதினோராயிரத்து': 11000, 'இருபதாயிரம்': 20000,
  // Marathi hundreds (-शे)
  'दोनशे': 200, 'तीनशे': 300, 'चारशे': 400, 'पाचशे': 500, 'सहाशे': 600, 'सातशे': 700, 'आठशे': 800, 'नऊशे': 900,
  'अकराशे': 1100, 'बाराशे': 1200, 'चौदाशे': 1400, 'पंधराशे': 1500, 'सोळाशे': 1600, 'शंभर': 100,
  // Bengali hundreds (-শো)
  'একশো': 100, 'দুশো': 200, 'তিনশো': 300, 'চারশো': 400, 'পাঁচশো': 500, 'ছশো': 600, 'ছয়শো': 600, 'সাতশো': 700,
  'আটশো': 800, 'নশো': 900, 'নয়শো': 900, 'এগারোশো': 1100, 'বারোশো': 1200, 'চোদ্দশো': 1400, 'চৌদ্দশো': 1400,
  'পনেরোশো': 1500, 'ষোলোশো': 1600, 'ষোলশো': 1600,
};

const SMALL: Record<string, number> = { ...EN_SMALL, ...HI_SMALL, ...REGIONAL_SMALL };

// Multipliers, including the Indian lakh. "सौ" and "हज़ार" scale the number before them.
const HUNDRED = new Set(['hundred', 'सौ', 'sau', 'सो', 'நூறு', 'వంద', 'వందల', 'వందలు', 'నూరు', 'শো', 'শ']);
const BIG: Record<string, number> = {
  thousand: 1000, 'हज़ार': 1000, 'हजार': 1000, hazaar: 1000, hazar: 1000, hajar: 1000,
  lakh: 100000, lac: 100000, lakhs: 100000, 'लाख': 100000,
  'ஆயிரம்': 1000, 'ஆயிரத்து': 1000, 'லட்சம்': 100000, 'వెయ్యి': 1000, 'వేల': 1000, 'వేలు': 1000, 'లక్ష': 100000,
  'হাজার': 1000, 'লাখ': 100000, 'हजारांचे': 1000,
};

// Spoken Indian fractions. "साढ़े नौ सौ" is 9.5 hundred = 950; "डेढ़ हज़ार" is 1,500.
// Prefixes adjust the number that follows; standalone words are numbers in their own right.
const FRACTION_PREFIX: Record<string, number> = {
  'साढ़े': 0.5, 'साढे': 0.5, sadhe: 0.5, saadhe: 0.5, saade: 0.5, sade: 0.5,   // plus a half
  'सवा': 0.25, sava: 0.25, savaa: 0.25,                                         // plus a quarter
  'पौने': -0.25, paune: -0.25,                                                  // minus a quarter
};
const FRACTION_WORD: Record<string, number> = {
  'डेढ़': 1.5, 'डेढ': 1.5, dedh: 1.5, derh: 1.5,
  'ढाई': 2.5, dhai: 2.5, dhaai: 2.5,
};
const JOINERS = new Set(['and', 'aur', 'और']);

const isDigitTok = (t: string | undefined): t is string => t !== undefined && /^\d+$/.test(t);
const isNumWord = (t: string | undefined): boolean =>
  t !== undefined && (SMALL[t] !== undefined || HUNDRED.has(t) || BIG[t] !== undefined || COMPOSITE[t] !== undefined ||
    FRACTION_WORD[t] !== undefined || FRACTION_PREFIX[t] !== undefined || isDigitTok(t));

/**
 * Reads spoken numbers from tokens, the way people in India actually say them:
 * "nine hundred fifty", "sixteen hundred", "eleven thousand four hundred", the shortcut "nine fifty",
 * digits mixed with words ("16 सौ", "2 lakh"), and fractions ("साढ़े नौ सौ", "डेढ़ हज़ार").
 */
export function wordNumbers(tokens: string[]): number[] {
  const found: number[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (!isNumWord(tokens[i])) { i++; continue; }
    let total = 0, cur = 0, frac = 0, usedWords = false;
    let last: number | null = null;
    const flush = () => { if (usedWords) found.push(Math.round(total + cur)); };
    while (i < tokens.length) {
      const w = tokens[i];
      if (JOINERS.has(w) && isNumWord(tokens[i + 1])) { i++; continue; }
      if (!isNumWord(w)) break;
      if (COMPOSITE[w] !== undefined) {
        const v = COMPOSITE[w];
        if (last !== null) { flush(); total = 0; cur = 0; usedWords = false; } // "fifty ... six hundred" are two numbers
        if (v >= 1000) total += v; else cur += v;
        last = null; usedWords = true;
      } else if (FRACTION_PREFIX[w] !== undefined) {
        frac = FRACTION_PREFIX[w]; usedWords = true;
      } else if (FRACTION_WORD[w] !== undefined) {
        if (last !== null) { flush(); total = 0; usedWords = false; }
        cur = FRACTION_WORD[w]; last = null; usedWords = true;
      } else if (isDigitTok(w)) {
        // A digit only joins a number phrase when a multiplier follows it ("16 सौ"); plain digits are read elsewhere.
        const v = parseInt(w, 10);
        if (last !== null || cur) { flush(); total = 0; cur = 0; usedWords = false; }
        cur = v + frac; frac = 0; last = v < 100 ? v : null;
      } else if (SMALL[w] !== undefined) {
        const v = SMALL[w] + frac;
        frac = 0; usedWords = true;
        if (last !== null && last >= 20 && last % 10 === 0 && v < 10) { cur += v; last = v; }        // twenty five
        else if (last !== null && last < 10 && v >= 10) { cur = last * 100 + v; last = v; }          // nine fifty
        else if (last !== null) { found.push(Math.round(total + cur)); total = 0; cur = v; last = v; } // two separate numbers
        else { cur += v; last = v; }
      } else if (HUNDRED.has(w)) {
        cur = (cur || 1 + frac) * 100; frac = 0; last = null; usedWords = true;   // "सवा सौ" = 125
      } else {
        total += (cur || 1 + frac) * BIG[w]; frac = 0; cur = 0; last = null; usedWords = true;
      }
      i++;
    }
    flush();
  }
  return found;
}

/** Every number the borrower said, as digits or words, in any supported script. */
export function extractNumbers(text: string): number[] {
  const norm = normalizeDigits(text);
  const nums: number[] = [];
  for (const m of norm.matchAll(/\d[\d,]*/g)) nums.push(parseInt(m[0].replace(/,/g, ''), 10));
  return nums.concat(wordNumbers(tokenize(text)));
}

// ---------- meaning of words ----------
const FEE_WORDS = ['fee', 'fine', 'penalty', 'charge', 'charges', 'late', 'extra', 'जुर्माना', 'जुरमाना',
  'फीस', 'फाइन', 'दंड', 'पेनल्टी', 'चार्ज', 'लेट', 'देरी', 'अतिरिक्त', 'उशीर', 'उशिरा', 'शुल्क',
  'அபராதம்', 'கட்டணம்', 'தாமதம்', 'தாமத', 'கூடுதல்', 'ஃபைன்', 'பைன்',
  'జరిమానా', 'ఫీజు', 'లేట్', 'ఆలస్యం', 'అదనపు', 'జరిమానాగా',
  'জরিমানা', 'ফাইন', 'ফি', 'দেরি', 'বাড়তি', 'অতিরিক্ত', 'পেনাল্টি', 'பெனால்டி', 'పెనాల్టీ', 'పెనాల్టి'];
const NOTHING_PHRASES = ['nothing', 'no problem', 'no interest', 'no extra', 'zero', 'free', 'कुछ नहीं',
  'कुछ नही', 'कोई दिक्कत नहीं', 'ब्याज नहीं', 'बिना ब्याज', 'काही नाही', 'काही होणार नाही', 'व्याज नाही', 'शून्य',
  'ஒன்றுமில்லை', 'ஒன்றும் இல்லை', 'ஒன்றும் ஆகாது', 'எதுவும் இல்லை', 'எதுவும் ஆகாது', 'வட்டி இல்லை', 'பூஜ்யம்',
  'ఏమీ లేదు', 'ఏమీ కాదు', 'ఏమీ అవ్వదు', 'వడ్డీ లేదు', 'సున్నా',
  'কিছু না', 'কিছু হবে না', 'কিছুই না', 'সুদ নেই', 'শূন্য'];
const YES_WORDS = new Set(['yes', 'yeah', 'yep', 'yup', 'correct', 'right', 'ok', 'okay', 'haan', 'han', 'ha',
  'ji', 'haa', 'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'होय', 'हो', 'बरोबर', 'ஆம்', 'ஆமாம்', 'சரி', 'சரிதான்',
  'అవును', 'సరే', 'సరిగ్గా', 'হ্যাঁ', 'হ্যা', 'ঠিক', 'হুম']);
const NO_WORDS = new Set(['no', 'nope', 'wrong', 'nahi', 'nahin', 'na', 'नहीं', 'नही', 'ना', 'नाही', 'गलत', 'चूक',
  'இல்லை', 'இல்ல', 'தவறு', 'కాదు', 'లేదు', 'తప్పు', 'না', 'ভুল', 'নাহ']);

// A right number with the wrong period ("950 every month") or wrong direction ("50 less") is not understanding.
const OTHER_PERIOD = ['month', 'monthly', 'per month', 'a month', 'every month', 'day', 'daily', 'every day', 'year', 'yearly',
  'महीना', 'महीने', 'मासिक', 'mahina', 'mahine', 'रोज़', 'रोज', 'roz', 'दिन', 'साल', 'saal', 'महिना', 'महिन्याला', 'दररोज', 'मास',
  'மாதம்', 'மாதமும்', 'மாதத்திற்கு', 'மாசம்', 'தினமும்', 'நாளும்', 'வருடம்',
  'నెల', 'నెలకు', 'నెలా', 'రోజూ', 'రోజుకు', 'సంవత్సరం', 'মাসে', 'মাস', 'প্রতিদিন', 'রোজ', 'বছরে'];
const WEEK_WORDS = ['week', 'weekly', 'हफ्ते', 'हफ्ता', 'हफ़्ते', 'सप्ताह', 'hafte', 'hafta', 'आठवड्याला', 'आठवडा',
  'வாரம்', 'வாரமும்', 'வாரத்திற்கு', 'வாரத்துக்கு', 'వారం', 'వారానికి', 'వారంలో', 'সপ্তাহে', 'সপ্তাহ'];
const LESS_WORDS = ['less', 'discount', 'minus', 'cheaper', 'reduce', 'reduced', 'कम', 'छूट', 'kam', 'chhoot', 'कमी', 'सूट',
  'குறைவு', 'குறைவாக', 'தள்ளுபடி', 'తక్కువ', 'తగ్గింపు', 'কম', 'ছাড়'];

const AGAIN_WORDS = ['again', 'repeat', 'once more', 'फिर', 'दोबारा', 'फिरसे', 'dobara', 'phir', 'पुन्हा', 'மீண்டும்', 'திரும்ப',
  'మళ్లీ', 'మళ్ళీ', 'আবার'];
const SKIP_WORDS = ['skip', 'next', 'continue', 'go on', 'छोड़ें', 'छोड़ो', 'आगे', 'aage', 'वगळा', 'पुढे', 'தவிர்', 'தொடர்', 'அடுத்து',
  'దాటవేయి', 'తర్వాత', 'కొనసాగించు', 'এড়িয়ে', 'পরের', 'এগিয়ে'];

/** The borrower asked to hear it again, in any of the six languages. */
export function wantsAgain(text: string): boolean { return includesAny(text, AGAIN_WORDS); }
/** The borrower asked to skip ahead, in any of the six languages. */
export function wantsSkip(text: string): boolean { return includesAny(text, SKIP_WORDS); }

export function includesAny(text: string, phrases: string[]): boolean {
  const t = ' ' + tokenize(text).join(' ') + ' ';
  return phrases.some((p) => t.includes(' ' + tokenize(p).join(' ') + ' '));
}

/** 'yes' | 'no' | null. The first answer word wins, so "no, yes" means no. */
export function yesNo(text: string): 'yes' | 'no' | null {
  for (const tok of tokenize(text)) {
    if (YES_WORDS.has(tok)) return 'yes';
    if (NO_WORDS.has(tok)) return 'no';
  }
  return null;
}

const LANG_NAMES: Record<LangCode, string[]> = {
  hi: ['hindi', 'हिंदी', 'हिन्दी'],
  en: ['english', 'अंग्रेजी', 'इंग्लिश'],
  mr: ['marathi', 'मराठी'],
  ta: ['tamil', 'தமிழ்', 'तमिल'],
  te: ['telugu', 'తెలుగు', 'तेलुगू'],
  bn: ['bengali', 'bangla', 'বাংলা', 'बंगाली'],
};

export function detectLanguage(text: string): LangCode | null {
  for (const code of Object.keys(LANG_NAMES) as LangCode[]) {
    if (includesAny(text, LANG_NAMES[code])) return code;
  }
  return null;
}

// ---------- answer checking ----------
export function evaluate(qid: QuestionId, text: string, terms: DerivedTerms = TERMS): Evaluation {
  const numbers = extractNumbers(text);
  const has = (n: number) => numbers.includes(n);
  const out = (status: Verdict, gap: Gap = null): Evaluation => ({ status, gap, numbers });

  if (tokenize(text).length === 0) return out('unclear', 'empty');

  switch (qid) {
    case 'weekly':
      if (has(terms.weekly) && includesAny(text, OTHER_PERIOD) && !includesAny(text, WEEK_WORDS)) return out('wrong', 'wrong_period');
      if (has(terms.weekly)) return out('correct');
      if (has(terms.total)) return out('partial', 'total_instead_of_weekly');
      if (numbers.length) return out('wrong', 'weekly_other');
      return out('unclear', 'no_number');
    case 'late':
      if (includesAny(text, NOTHING_PHRASES)) return out('wrong', 'late_nothing');
      if (includesAny(text, LESS_WORDS)) return out('wrong', 'late_direction');
      if (has(terms.lateFee)) return out('correct');
      if (includesAny(text, FEE_WORDS)) return out('partial', 'late_amount');
      return out('wrong', 'late_other');
    case 'extra':
      if (has(terms.extra)) return out('correct');
      if (terms.fee > 0 && has(terms.interest)) return out('partial', 'forgot_fee');
      if (terms.fee > 0 && has(terms.fee)) return out('partial', 'only_fee');
      if (includesAny(text, NOTHING_PHRASES) || has(0)) return out('wrong', 'no_interest');
      if (numbers.length) return out('wrong', 'extra_other');
      return out('unclear', 'no_number');
  }
}

/** Where a question stands, from its attempts so far. */
export function questionFinal(statuses: Verdict[]): QuestionFinal {
  if (statuses.includes('correct')) return 'correct';
  if (statuses.length >= MAX_ATTEMPTS) return 'failed';
  return statuses.length ? 'open' : 'skipped';
}

/** 1 point if right first time, half after a re-explanation, 0 if never right. */
export function scoreSession(results: Pick<QuestionResult, 'final' | 'attempts'>[]): number {
  if (!results.length) return 0;
  let pts = 0;
  for (const r of results) {
    if (r.final === 'correct') pts += r.attempts.length === 1 ? 1 : 0.5;
  }
  return Math.round((pts / results.length) * 100);
}
