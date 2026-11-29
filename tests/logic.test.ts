import { describe, expect, it } from 'vitest';
import { detectLanguage, evaluate, extractNumbers, questionFinal, scoreSession, wantsAgain, wantsSkip, yesNo } from '../shared/logic';

describe('spoken numbers', () => {
  it.each([
    ['950 rupees', 950], ['₹1,600', 1600], ['nine hundred fifty', 950], ['nine fifty rupees every week', 950],
    ['sixteen hundred', 1600], ['eleven thousand four hundred', 11400], ['twenty five', 25], ['fifty', 50],
    ['नौ सौ पचास रुपये', 950], ['सोलह सौ', 1600], ['ग्यारह हज़ार चार सौ', 11400], ['९५०', 950], ['১৬০০', 1600],
    ['nau sau pachas', 950], ['साढ़े नौ सौ', 950], ['डेढ़ हज़ार', 1500], ['सवा सौ', 125], ['पौने दो सौ', 175],
    ['16 सौ रुपये', 1600], ['2 lakh', 200000], ['ek lakh bees hazaar', 120000], ['एक हज़ार छह सौ', 1600],
  ])('reads "%s" as %i', (text, n) => {
    expect(extractNumbers(text)).toContain(n);
  });

  it('does not read the English word "do" as Hindi for two', () => {
    expect(extractNumbers('I do not know')).toEqual([]);
  });
});

describe('yes, no and language names', () => {
  it.each([['haan ji', 'yes'], ['हाँ सही है', 'yes'], ['nahi nahi', 'no'], ['नहीं', 'no'], ['হ্যাঁ', 'yes'], ['maybe', null]])(
    '"%s" -> %s', (text, v) => expect(yesNo(text)).toBe(v));
  it('finds a spoken language name', () => {
    expect(detectLanguage('Hindi please')).toBe('hi');
    expect(detectLanguage('மराठी')).toBe(null);
    expect(detectLanguage('मराठी')).toBe('mr');
  });
});

describe('understanding checks', () => {
  it('weekly amount', () => {
    expect(evaluate('weekly', 'I pay nine fifty every week').status).toBe('correct');
    expect(evaluate('weekly', 'हर हफ्ते 950').status).toBe('correct');
    expect(evaluate('weekly', '11400')).toMatchObject({ status: 'partial', gap: 'total_instead_of_weekly' });
    expect(evaluate('weekly', '950 every month')).toMatchObject({ status: 'wrong', gap: 'wrong_period' });
    expect(evaluate('weekly', 'five hundred').status).toBe('wrong');
    expect(evaluate('weekly', 'umm I do not know').status).toBe('unclear');
  });
  it('late fee', () => {
    expect(evaluate('late', 'a late fee of fifty rupees').status).toBe('correct');
    expect(evaluate('late', 'पचास रुपये जुर्माना').status).toBe('correct');
    expect(evaluate('late', 'they charge a penalty')).toMatchObject({ status: 'partial', gap: 'late_amount' });
    expect(evaluate('late', 'fifty rupees discount')).toMatchObject({ status: 'wrong', gap: 'late_direction' });
    expect(evaluate('late', 'कुछ नहीं होगा')).toMatchObject({ status: 'wrong', gap: 'late_nothing' });
  });
  it('total extra cost, and the exact misunderstanding', () => {
    expect(evaluate('extra', 'sixteen hundred').status).toBe('correct');
    expect(evaluate('extra', 'fourteen hundred')).toMatchObject({ status: 'partial', gap: 'forgot_fee' });
    expect(evaluate('extra', 'only the 200 fee')).toMatchObject({ status: 'partial', gap: 'only_fee' });
    expect(evaluate('extra', 'ब्याज नहीं है')).toMatchObject({ status: 'wrong', gap: 'no_interest' });
  });
});

describe('scoring', () => {
  it('decides where a question stands', () => {
    expect(questionFinal([])).toBe('skipped');
    expect(questionFinal(['wrong'])).toBe('open');
    expect(questionFinal(['wrong', 'correct'])).toBe('correct');
    expect(questionFinal(['wrong', 'partial', 'unclear'])).toBe('failed');
  });
  it('gives full marks first time, half after help', () => {
    const r = (final: 'correct' | 'failed', n: number) => ({ final, attempts: new Array(n).fill({}) });
    expect(scoreSession([r('correct', 1), r('correct', 1), r('correct', 1)])).toBe(100);
    expect(scoreSession([r('correct', 1), r('correct', 2), r('correct', 1)])).toBe(83);
    expect(scoreSession([r('correct', 1), r('failed', 3), r('correct', 1)])).toBe(67);
  });
});

describe('Tamil, Telugu, Marathi and Bengali', () => {
  it.each([
    ['தொள்ளாயிரத்து ஐம்பது ரூபாய்', 950], ['ஆயிரத்து அறுநூறு', 1600], ['ஆயிரத்து நானூறு', 1400], ['பத்தாயிரம்', 10000],
    ['எழுபத்து ஐந்து', 75], ['மூவாயிரத்து நானூற்று நாற்பது', 3440], ['తొమ్మిది వందల యాభై', 950], ['వెయ్యి ఆరు వందలు', 1600],
    ['పదహారు వందలు', 1600], ['नऊशे पन्नास', 950], ['सोळाशे रुपये', 1600], ['এক হাজার ছয়শো', 1600], ['নয়শো পঞ্চাশ টাকা', 950], ['ষোলোশো', 1600],
  ])('reads "%s" as %i', (text, n) => expect(extractNumbers(text)).toContain(n));

  it('understands meaning, not just numbers', () => {
    expect(evaluate('weekly', 'ஒவ்வொரு வாரமும் தொள்ளாயிரத்து ஐம்பது').status).toBe('correct');
    expect(evaluate('weekly', 'மாதத்திற்கு 950')).toMatchObject({ status: 'wrong', gap: 'wrong_period' });
    expect(evaluate('late', 'ஒன்றும் ஆகாது')).toMatchObject({ status: 'wrong', gap: 'late_nothing' });
    expect(evaluate('late', 'పెనాల్టీ వేస్తారు')).toMatchObject({ status: 'partial', gap: 'late_amount' });
    expect(evaluate('extra', 'ஆயிரத்து நானூறு')).toMatchObject({ status: 'partial', gap: 'forgot_fee' });
    expect(evaluate('extra', 'সুদ নেই')).toMatchObject({ status: 'wrong', gap: 'no_interest' });
  });

  it('understands yes and no', () => {
    for (const y of ['ஆமாம்', 'சரி', 'సరే', 'ঠিক আছে', 'बरोबर']) expect(yesNo(y)).toBe('yes');
    for (const n of ['இல்லை', 'తప్పు', 'ভুল', 'चूक']) expect(yesNo(n)).toBe('no');
  });
});

describe('voice controls for the loan explanation', () => {
  it('hears "again" in six languages', () => {
    for (const t of ['say it again', 'फिर से सुनाइए', 'दोबारा', 'पुन्हा सांगा', 'மீண்டும் சொல்லுங்கள்', 'మళ్లీ చెప్పండి', 'আবার বলুন']) expect(wantsAgain(t)).toBe(true);
    expect(wantsAgain('yes I understood')).toBe(false);
  });
  it('hears "skip" in six languages', () => {
    for (const t of ['skip', 'आगे बढ़ो', 'छोड़ो', 'पुढे चला', 'தவிர்', 'దాటవేయి', 'এড়িয়ে যান']) expect(wantsSkip(t)).toBe(true);
  });
});
