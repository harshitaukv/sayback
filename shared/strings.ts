/*
 * Everything SayBack says, in six languages. Amounts are placeholders such as {weekly},
 * filled with the borrower's own loan terms by fillTerms().
 * Hindi and English are the main test languages. The Marathi, Tamil, Telugu and Bengali lines are
 * first drafts and should be reviewed by a native speaker before real-world use.
 */
import type { LangCode, QuestionId } from './types';
import type { DerivedTerms } from './terms';

export const LANGS: Record<LangCode, { name: string; latin: string; bcp: string }> = {
  hi: { name: 'हिंदी', latin: 'Hindi', bcp: 'hi-IN' },
  en: { name: 'English', latin: 'English', bcp: 'en-IN' },
  mr: { name: 'मराठी', latin: 'Marathi', bcp: 'mr-IN' },
  ta: { name: 'தமிழ்', latin: 'Tamil', bcp: 'ta-IN' },
  te: { name: 'తెలుగు', latin: 'Telugu', bcp: 'te-IN' },
  bn: { name: 'বাংলা', latin: 'Bengali', bcp: 'bn-IN' },
};

export const LANG_ORDER: LangCode[] = ['hi', 'en', 'mr', 'ta', 'te', 'bn'];

export interface Phrasebook {
  greet: string; consentAsk: string; consentNo: string; termsIntro: string;
  fact1: string; fact2: string; fact3: string; fact4: string;
  q_weekly: string; q_late: string; q_extra: string;
  explain_weekly: string; explain_late: string; explain_extra: string; explain_extra_forgot_fee?: string;
  heardPrefix: string; isRight: string; letMeExplain: string; askAgain: string; confirmNo: string;
  noisy: string; silent: string; callOfficer: string; pass: string; flag: string;
  yes: string; no: string; officer: string;
}

export const T: Record<LangCode, Phrasebook> = {
  en: {
    greet: 'Namaste. I will help you understand your loan. Which language is comfortable for you? Hindi, English, Marathi, Tamil, Telugu or Bengali.',
    consentAsk: 'May I save what you say, so your loan officer can see it? Say yes or no.',
    consentNo: 'Okay. I will not save anything. Please ask your loan officer to explain the loan.',
    termsIntro: 'Please listen to your loan.',
    fact1: 'You will borrow {principal} for {weeks} weeks.',
    fact2: 'A fee of {fee} is cut first. So you get {receive} in your hand.',
    fact3: 'You pay {weekly} every week. In total you pay {total}.',
    fact4: 'If you miss a week, a late fee of {lateFee} is added for that week.',
    q_weekly: 'In your own words, how much will you pay every week?',
    q_late: 'What happens if you miss a payment?',
    q_extra: 'How much extra money will you pay in total, beyond the {principal}?',
    explain_weekly: 'You pay {weekly} every week, for {weeks} weeks. That makes {total} in all.',
    explain_late: 'If you miss a week, you must pay a late fee of {lateFee} for that week.',
    explain_extra: 'You borrow {principal} but pay back {total}, and a {fee} fee is cut at the start. So the extra cost is {extra}.',
    explain_extra_forgot_fee: 'You are close. The interest is {interest}, but the {fee} fee is also part of the cost. So the extra cost is {extra}.',
    heardPrefix: 'I heard:',
    isRight: 'Is that right? Say yes or no.',
    letMeExplain: 'Let me explain this better.',
    askAgain: 'Now please tell me again in your own words.',
    confirmNo: 'No problem. Let us try again.',
    noisy: 'I could not hear you clearly. Please come closer and say it again.',
    silent: 'I am listening. Please speak when you are ready.',
    callOfficer: 'I will call your loan officer to help you.',
    pass: 'You understood. You are ready.',
    flag: 'Your loan officer will sit with you and explain.',
    yes: 'Yes', no: 'No', officer: 'Call my loan officer',
  },
  hi: {
    greet: 'नमस्ते। मैं आपका लोन समझने में मदद करूँगा। आपको कौन सी भाषा ठीक लगती है? हिंदी, अंग्रेज़ी, मराठी, तमिल, तेलुगु या बंगाली।',
    consentAsk: 'क्या मैं आपकी बात सहेज लूँ, ताकि आपके लोन अधिकारी देख सकें? हाँ या नहीं बोलिए।',
    consentNo: 'ठीक है। मैं कुछ सहेजूँगा नहीं। कृपया अपने लोन अधिकारी से लोन समझ लीजिए।',
    termsIntro: 'कृपया अपना लोन सुनिए।',
    fact1: 'आप {weeks} हफ्तों के लिए {principal} उधार लेंगे।',
    fact2: 'पहले {fee} की फीस कट जाएगी। इसलिए हाथ में {receive} मिलेंगे।',
    fact3: 'आप हर हफ्ते {weekly} देंगे। कुल {total} चुकाने होंगे।',
    fact4: 'अगर आप एक हफ्ता चूकते हैं, तो उस हफ्ते का {lateFee} लेट फीस लगेगा।',
    q_weekly: 'अपने शब्दों में बताइए, आप हर हफ्ते कितने रुपये देंगे?',
    q_late: 'अगर आप किस्त नहीं दे पाए तो क्या होगा?',
    q_extra: '{principal} के ऊपर आप कुल कितने रुपये ज़्यादा देंगे?',
    explain_weekly: 'आप हर हफ्ते {weekly} देंगे, {weeks} हफ्ते तक। कुल {total} होते हैं।',
    explain_late: 'अगर आप एक हफ्ता चूकते हैं, तो उस हफ्ते के लिए {lateFee} लेट फीस देनी होगी।',
    explain_extra: 'आप {principal} लेते हैं पर {total} लौटाते हैं, और शुरू में {fee} फीस कटती है। इसलिए ज़्यादा खर्च {extra} है।',
    explain_extra_forgot_fee: 'आप लगभग सही हैं। ब्याज {interest} है, पर {fee} की फीस भी खर्च का हिस्सा है। इसलिए ज़्यादा खर्च {extra} है।',
    heardPrefix: 'मैंने सुना:',
    isRight: 'क्या यह सही है? हाँ या नहीं बोलिए।',
    letMeExplain: 'मैं इसे और अच्छे से समझाता हूँ।',
    askAgain: 'अब कृपया अपने शब्दों में फिर से बताइए।',
    confirmNo: 'कोई बात नहीं। फिर से कोशिश करते हैं।',
    noisy: 'मुझे साफ़ सुनाई नहीं दिया। कृपया पास आकर फिर से बोलिए।',
    silent: 'मैं सुन रहा हूँ। जब तैयार हों, बोलिए।',
    callOfficer: 'मैं आपके लोन अधिकारी को बुलाता हूँ।',
    pass: 'आप समझ गए। आप तैयार हैं।',
    flag: 'आपके लोन अधिकारी आपके साथ बैठकर समझाएँगे।',
    yes: 'हाँ', no: 'नहीं', officer: 'लोन अधिकारी को बुलाएँ',
  },
  mr: {
    greet: 'नमस्कार. मी तुम्हाला तुमचे कर्ज समजून घ्यायला मदत करेन. तुम्हाला कोणती भाषा सोयीची वाटते?',
    consentAsk: 'तुम्ही सांगितलेले मी जतन करू का, म्हणजे तुमचे कर्ज अधिकारी ते पाहू शकतील? हो किंवा नाही म्हणा.',
    consentNo: 'ठीक आहे. मी काहीही जतन करणार नाही. कृपया कर्ज अधिकाऱ्यांना समजावून सांगायला सांगा.',
    termsIntro: 'कृपया तुमचे कर्ज ऐका.',
    fact1: 'तुम्ही {weeks} आठवड्यांसाठी {principal} कर्ज घेणार आहात.',
    fact2: 'आधी {fee} फी कापली जाईल. म्हणून हातात {receive} मिळतील.',
    fact3: 'तुम्ही दर आठवड्याला {weekly} द्याल. एकूण {total} भरावे लागतील.',
    fact4: 'एखादा आठवडा चुकला, तर त्या आठवड्याचा {lateFee} दंड लागेल.',
    q_weekly: 'तुमच्या शब्दांत सांगा, तुम्ही दर आठवड्याला किती रुपये द्याल?',
    q_late: 'हप्ता चुकला तर काय होईल?',
    q_extra: '{principal} च्या वर तुम्ही एकूण किती रुपये जास्त द्याल?',
    explain_weekly: 'तुम्ही दर आठवड्याला {weekly} द्याल, {weeks} आठवडे. एकूण {total} होतात.',
    explain_late: 'एखादा आठवडा चुकला, तर त्या आठवड्यासाठी {lateFee} दंड भरावा लागेल.',
    explain_extra: 'तुम्ही {principal} घेता पण {total} परत करता, आणि सुरुवातीला {fee} फी कापली जाते. म्हणून जास्तीचा खर्च {extra} आहे.',
    heardPrefix: 'मी ऐकले:',
    isRight: 'हे बरोबर आहे का? हो किंवा नाही म्हणा.',
    letMeExplain: 'मी हे नीट समजावून सांगतो.',
    askAgain: 'आता कृपया तुमच्या शब्दांत पुन्हा सांगा.',
    confirmNo: 'काही हरकत नाही. पुन्हा प्रयत्न करूया.',
    noisy: 'मला नीट ऐकू आले नाही. कृपया जवळ येऊन पुन्हा बोला.',
    silent: 'मी ऐकतोय. तयार असाल तेव्हा बोला.',
    callOfficer: 'मी तुमच्या कर्ज अधिकाऱ्यांना बोलावतो.',
    pass: 'तुम्हाला समजले. तुम्ही तयार आहात.',
    flag: 'तुमचे कर्ज अधिकारी तुमच्यासोबत बसून समजावतील.',
    yes: 'हो', no: 'नाही', officer: 'कर्ज अधिकाऱ्यांना बोलवा',
  },
  ta: {
    greet: 'வணக்கம். உங்கள் கடனைப் புரிந்துகொள்ள நான் உதவுவேன். எந்த மொழி உங்களுக்கு வசதி?',
    consentAsk: 'நீங்கள் சொல்வதை சேமிக்கலாமா, உங்கள் கடன் அதிகாரி பார்க்க? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.',
    consentNo: 'சரி. நான் எதையும் சேமிக்க மாட்டேன். கடனை விளக்க உங்கள் கடன் அதிகாரியிடம் கேளுங்கள்.',
    termsIntro: 'உங்கள் கடனை கவனமாக கேளுங்கள்.',
    fact1: 'நீங்கள் {weeks} வாரங்களுக்கு {principal} கடன் வாங்குகிறீர்கள்.',
    fact2: 'முதலில் {fee} கட்டணம் பிடிக்கப்படும். அதனால் கையில் {receive} கிடைக்கும்.',
    fact3: 'ஒவ்வொரு வாரமும் {weekly} செலுத்த வேண்டும். மொத்தம் {total} செலுத்த வேண்டும்.',
    fact4: 'ஒரு வாரம் தவறினால், அந்த வாரத்திற்கு {lateFee} தாமதக் கட்டணம் சேரும்.',
    q_weekly: 'உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள், ஒவ்வொரு வாரமும் எவ்வளவு செலுத்த வேண்டும்?',
    q_late: 'தவணை செலுத்தவில்லை என்றால் என்ன ஆகும்?',
    q_extra: '{principal} க்கு மேல் மொத்தம் எவ்வளவு கூடுதலாக செலுத்துவீர்கள்?',
    explain_weekly: 'நீங்கள் ஒவ்வொரு வாரமும் {weekly} செலுத்துவீர்கள், {weeks} வாரங்கள். மொத்தம் {total}.',
    explain_late: 'ஒரு வாரம் தவறினால், அந்த வாரத்திற்கு {lateFee} தாமதக் கட்டணம் செலுத்த வேண்டும்.',
    explain_extra: 'நீங்கள் {principal} வாங்கி {total} திருப்பிச் செலுத்துகிறீர்கள், தொடக்கத்தில் {fee} கட்டணமும் பிடிக்கப்படும். எனவே கூடுதல் செலவு {extra}.',
    heardPrefix: 'நான் கேட்டது:',
    isRight: 'இது சரியா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.',
    letMeExplain: 'இதை இன்னும் தெளிவாக விளக்குகிறேன்.',
    askAgain: 'இப்போது உங்கள் சொந்த வார்த்தைகளில் மீண்டும் சொல்லுங்கள்.',
    confirmNo: 'பரவாயில்லை. மீண்டும் முயற்சிப்போம்.',
    noisy: 'எனக்கு தெளிவாக கேட்கவில்லை. அருகில் வந்து மீண்டும் சொல்லுங்கள்.',
    silent: 'நான் கேட்டுக்கொண்டிருக்கிறேன். தயாரானதும் பேசுங்கள்.',
    callOfficer: 'உங்கள் கடன் அதிகாரியை அழைக்கிறேன்.',
    pass: 'நீங்கள் புரிந்துகொண்டீர்கள். நீங்கள் தயார்.',
    flag: 'உங்கள் கடன் அதிகாரி உங்களுடன் அமர்ந்து விளக்குவார்.',
    yes: 'ஆம்', no: 'இல்லை', officer: 'கடன் அதிகாரியை அழைக்கவும்',
  },
  te: {
    greet: 'నమస్కారం. మీ లోన్‌ను అర్థం చేసుకోవడానికి నేను సహాయం చేస్తాను. మీకు ఏ భాష సౌకర్యంగా ఉంటుంది?',
    consentAsk: 'మీరు చెప్పినది సేవ్ చేయవచ్చా, మీ లోన్ అధికారి చూడటానికి? అవును లేదా కాదు అని చెప్పండి.',
    consentNo: 'సరే. నేను ఏమీ సేవ్ చేయను. లోన్ వివరించమని మీ లోన్ అధికారిని అడగండి.',
    termsIntro: 'దయచేసి మీ లోన్ వినండి.',
    fact1: 'మీరు {weeks} వారాలకు {principal} అప్పు తీసుకుంటున్నారు.',
    fact2: 'ముందుగా {fee} ఫీజు కట్ అవుతుంది. కాబట్టి చేతికి {receive} వస్తాయి.',
    fact3: 'మీరు ప్రతి వారం {weekly} చెల్లించాలి. మొత్తం {total} చెల్లించాలి.',
    fact4: 'ఒక వారం మిస్ అయితే, ఆ వారానికి {lateFee} లేట్ ఫీజు పడుతుంది.',
    q_weekly: 'మీ సొంత మాటల్లో చెప్పండి, ప్రతి వారం ఎంత చెల్లిస్తారు?',
    q_late: 'వాయిదా కట్టకపోతే ఏమవుతుంది?',
    q_extra: '{principal} కంటే ఎక్కువగా మొత్తం ఎంత చెల్లిస్తారు?',
    explain_weekly: 'మీరు ప్రతి వారం {weekly} చెల్లిస్తారు, {weeks} వారాలు. మొత్తం {total}.',
    explain_late: 'ఒక వారం మిస్ అయితే, ఆ వారానికి {lateFee} లేట్ ఫీజు చెల్లించాలి.',
    explain_extra: 'మీరు {principal} తీసుకుని {total} తిరిగి ఇస్తారు, మొదట {fee} ఫీజు కూడా కట్ అవుతుంది. కాబట్టి అదనపు ఖర్చు {extra}.',
    heardPrefix: 'నేను విన్నది:',
    isRight: 'ఇది సరైనదేనా? అవును లేదా కాదు అని చెప్పండి.',
    letMeExplain: 'దీన్ని ఇంకా బాగా వివరిస్తాను.',
    askAgain: 'ఇప్పుడు మీ సొంత మాటల్లో మళ్లీ చెప్పండి.',
    confirmNo: 'పర్వాలేదు. మళ్లీ ప్రయత్నిద్దాం.',
    noisy: 'నాకు స్పష్టంగా వినపడలేదు. దగ్గరగా వచ్చి మళ్లీ చెప్పండి.',
    silent: 'నేను వింటున్నాను. సిద్ధమైనప్పుడు మాట్లాడండి.',
    callOfficer: 'మీ లోన్ అధికారిని పిలుస్తున్నాను.',
    pass: 'మీకు అర్థమైంది. మీరు సిద్ధంగా ఉన్నారు.',
    flag: 'మీ లోన్ అధికారి మీతో కూర్చుని వివరిస్తారు.',
    yes: 'అవును', no: 'కాదు', officer: 'లోన్ అధికారిని పిలవండి',
  },
  bn: {
    greet: 'নমস্কার। আমি আপনাকে আপনার ঋণ বুঝতে সাহায্য করব। কোন ভাষায় আপনি স্বচ্ছন্দ?',
    consentAsk: 'আপনি যা বলবেন তা কি সংরক্ষণ করব, যাতে আপনার ঋণ কর্মকর্তা দেখতে পারেন? হ্যাঁ বা না বলুন।',
    consentNo: 'ঠিক আছে। আমি কিছু সংরক্ষণ করব না। ঋণ বুঝিয়ে দিতে আপনার ঋণ কর্মকর্তাকে বলুন।',
    termsIntro: 'অনুগ্রহ করে আপনার ঋণের কথা শুনুন।',
    fact1: 'আপনি {weeks} সপ্তাহের জন্য {principal} ধার নিচ্ছেন।',
    fact2: 'প্রথমে {fee} ফি কেটে নেওয়া হবে। তাই হাতে {receive} পাবেন।',
    fact3: 'আপনি প্রতি সপ্তাহে {weekly} দেবেন। মোট {total} শোধ করতে হবে।',
    fact4: 'কোনো সপ্তাহ মিস করলে, সেই সপ্তাহের জন্য {lateFee} দেরির ফি লাগবে।',
    q_weekly: 'নিজের কথায় বলুন, প্রতি সপ্তাহে কত টাকা দেবেন?',
    q_late: 'কিস্তি দিতে না পারলে কী হবে?',
    q_extra: '{principal} এর উপরে মোট কত টাকা বেশি দেবেন?',
    explain_weekly: 'আপনি প্রতি সপ্তাহে {weekly} দেবেন, {weeks} সপ্তাহ ধরে। মোট {total}।',
    explain_late: 'কোনো সপ্তাহ মিস করলে, সেই সপ্তাহের জন্য {lateFee} দেরির ফি দিতে হবে।',
    explain_extra: 'আপনি {principal} নিয়ে {total} ফেরত দেন, আর শুরুতে {fee} ফি কাটা হয়। তাই বাড়তি খরচ {extra}।',
    heardPrefix: 'আমি শুনেছি:',
    isRight: 'এটা কি ঠিক? হ্যাঁ বা না বলুন।',
    letMeExplain: 'আমি এটা আরও ভালো করে বুঝিয়ে বলছি।',
    askAgain: 'এবার নিজের কথায় আবার বলুন।',
    confirmNo: 'কোনো সমস্যা নেই। আবার চেষ্টা করি।',
    noisy: 'আমি পরিষ্কার শুনতে পাইনি। কাছে এসে আবার বলুন।',
    silent: 'আমি শুনছি। তৈরি হলে বলুন।',
    callOfficer: 'আমি আপনার ঋণ কর্মকর্তাকে ডাকছি।',
    pass: 'আপনি বুঝেছেন। আপনি প্রস্তুত।',
    flag: 'আপনার ঋণ কর্মকর্তা আপনার সঙ্গে বসে বুঝিয়ে দেবেন।',
    yes: 'হ্যাঁ', no: 'না', officer: 'ঋণ কর্মকর্তাকে ডাকুন',
  },
};

export type SampleKind = 'right' | 'partly' | 'wrong';

/** Pretend answers for the demo helper, built from this loan's amounts. */
export function sampleAnswer(lang: LangCode, q: QuestionId, kind: SampleKind, t: DerivedTerms): string {
  const hi = lang === 'hi' || lang === 'mr';
  const s: Record<QuestionId, Record<SampleKind, string>> = hi ? {
    weekly: { right: `हर हफ्ते ${t.weekly} रुपये`, partly: `${t.total} रुपये`, wrong: `${Math.max(10, Math.round(t.weekly / 2))} रुपये` },
    late: { right: `उस हफ्ते का ${t.lateFee} रुपये जुर्माना`, partly: 'जुर्माना लगेगा', wrong: 'कुछ नहीं होगा' },
    extra: { right: `${t.extra} रुपये ज़्यादा`, partly: t.fee > 0 ? `${t.interest} रुपये` : `${t.total} रुपये`, wrong: 'ब्याज नहीं है' },
  } : {
    weekly: { right: `I pay ${t.weekly} rupees every week`, partly: `${t.total} rupees`, wrong: `${Math.max(10, Math.round(t.weekly / 2))} rupees` },
    late: { right: `A late fee of ${t.lateFee} rupees for that week`, partly: 'they charge a penalty', wrong: 'nothing happens' },
    extra: { right: `${t.extra} rupees extra`, partly: t.fee > 0 ? `${t.interest} rupees` : `${t.total} rupees`, wrong: 'there is no interest' },
  };
  return s[q][kind];
}

/** Labels used on the officer screens. */
export const QUESTION_LABELS: Record<QuestionId, string> = {
  weekly: 'Weekly amount',
  late: 'Late fee',
  extra: 'Total extra cost',
};

/** Everything the borrower sees on screen, in their own language. */
export interface ScreenText {
  start: string; practice: string; hello: string;
  coinWeekly: string; coinLate: string; coinExtra: string;
  speaking: string; listening: string; waiting: string; checking: string; ready: string; done: string;
  moveCloser: string; introTitle: string; introSub: string;
  yourLoan: string; lnBorrow: string; lnHand: string; lnWeekly: string; lnTotal: string; lnLate: string; lnWeeks: string;
  passTitle: string; passSub: string; flagTitle: string; flagSub: string;
  vFirst: string; vHelp: string; vOfficer: string; vSkip: string;
  sealed: string; notSaved: string; startAgain: string;
  declinedTitle: string; declinedSub: string;
  micBlocked: string; noRecognition: string; needInternet: string; offline: string; noVoice: string;
  heardLabel: string; exit: string; pickLang: string; pickLangSub: string; suggested: string; textOnly: string;
  skip: string; skipTour: string; understoodAsk: string; again: string; continueBtn: string; vBorrow: string; vFee: string; vHand: string; vWeeks: string; vEach: string; vPayBack: string; vGet: string; vExtra: string; vInterest: string; vMissed: string; vLateEach: string; vMissN: string; vLateTotal: string; vNewTotal: string; vGlance: string; vWeek: string; vNotes: string;
}

export const UI: Record<LangCode, ScreenText> = {
  en: {
    start: 'Start', practice: 'Practice check', hello: 'Namaste, {name}',
    coinWeekly: 'Weekly amount', coinLate: 'Late fee', coinExtra: 'Total extra',
    speaking: 'SayBack is speaking', listening: 'Listening. Speak now.', waiting: 'Waiting for your answer', checking: 'Checking your answer', ready: 'Ready', done: 'Done',
    moveCloser: 'Move closer to the phone, away from noise.',
    introTitle: 'Say your loan back before you sign', introSub: 'SayBack reads your loan to you, then listens while you explain it in your own words.',
    yourLoan: 'Your loan', lnBorrow: 'You borrow', lnHand: 'In your hand', lnWeekly: 'Every week', lnTotal: 'Total to repay', lnLate: 'Late fee per missed week', lnWeeks: '{weeks} weeks',
    passTitle: 'You understood your loan', passSub: 'Nothing is hidden. You are ready to decide.',
    flagTitle: 'Your loan officer will help', flagSub: 'Some parts need a little more explaining. Your loan officer will sit with you.',
    vFirst: 'Understood', vHelp: 'Understood after help', vOfficer: 'Needs your loan officer', vSkip: 'Not checked',
    sealed: 'Sealed record {code}. Your words are saved for your loan officer and cannot be changed later.',
    notSaved: 'This check could not be saved. Please show this screen to your loan officer.', startAgain: 'Start again',
    declinedTitle: 'Nothing was saved', declinedSub: 'Please ask your loan officer to explain the loan to you in person.',
    micBlocked: 'The microphone is blocked. Allow it from the lock icon in the address bar, or tap the buttons.',
    noRecognition: 'This browser cannot listen. Use Chrome or Edge, or tap the buttons.',
    needInternet: 'Listening needs an internet connection.',
    offline: 'The server could not be reached. The check continues on this phone.',
    noVoice: 'Spoken English is not available in this browser. Please read the words on the screen.',
    heardLabel: 'I heard', exit: 'Exit',
    pickLang: 'Which language is comfortable for you?', pickLangSub: 'Tap your language, or say its name.', suggested: 'Suggested', textOnly: 'Text only here',
    skip: 'Skip', skipTour: 'I understand, go to questions', understoodAsk: 'Did you understand your loan? Say yes to continue, or say again to hear it once more.', again: 'Hear again', continueBtn: 'Yes, continue', vBorrow: 'You borrow', vFee: 'Fee cut first', vHand: 'In your hand', vWeeks: '{weeks} weeks to repay', vEach: 'every week', vPayBack: 'You pay back', vGet: 'You get', vExtra: 'Extra cost of this loan', vInterest: 'Interest', vMissed: 'Missed', vLateEach: 'added for each missed week', vMissN: 'If you miss {n} weeks', vLateTotal: 'Late fees', vNewTotal: 'You would pay', vGlance: 'Your loan at a glance', vWeek: 'Week', vNotes: 'Each note is {unit}',
  },
  hi: {
    start: 'शुरू करें', practice: 'अभ्यास जाँच', hello: 'नमस्ते, {name}',
    coinWeekly: 'हफ्ते की किस्त', coinLate: 'लेट फीस', coinExtra: 'कुल अतिरिक्त',
    speaking: 'SayBack बोल रहा है', listening: 'सुन रहा हूँ। अब बोलिए।', waiting: 'आपके जवाब का इंतज़ार', checking: 'जवाब जाँच रहा हूँ', ready: 'तैयार', done: 'पूरा हुआ',
    moveCloser: 'फ़ोन के पास आइए, शोर से दूर।',
    introTitle: 'साइन करने से पहले अपना लोन खुद बताइए', introSub: 'SayBack आपका लोन पढ़कर सुनाता है, फिर आप उसे अपने शब्दों में बताते हैं।',
    yourLoan: 'आपका लोन', lnBorrow: 'आप उधार लेते हैं', lnHand: 'हाथ में मिलेगा', lnWeekly: 'हर हफ्ते', lnTotal: 'कुल चुकाना है', lnLate: 'हर चूके हफ्ते की लेट फीस', lnWeeks: '{weeks} हफ्ते',
    passTitle: 'आप अपना लोन समझ गए', passSub: 'कुछ भी छिपा नहीं है। आप फ़ैसला करने के लिए तैयार हैं।',
    flagTitle: 'आपके लोन अधिकारी मदद करेंगे', flagSub: 'कुछ बातें और समझानी हैं। आपके लोन अधिकारी आपके साथ बैठेंगे।',
    vFirst: 'समझ गए', vHelp: 'मदद के बाद समझ गए', vOfficer: 'लोन अधिकारी की ज़रूरत', vSkip: 'जाँच नहीं हुई',
    sealed: 'सील रिकॉर्ड {code}। आपकी बातें आपके लोन अधिकारी के लिए सहेजी गई हैं और बाद में बदली नहीं जा सकतीं।',
    notSaved: 'यह जाँच सहेजी नहीं जा सकी। कृपया यह स्क्रीन अपने लोन अधिकारी को दिखाइए।', startAgain: 'फिर से शुरू करें',
    declinedTitle: 'कुछ भी सहेजा नहीं गया', declinedSub: 'कृपया अपने लोन अधिकारी से लोन आमने-सामने समझ लीजिए।',
    micBlocked: 'माइक्रोफ़ोन बंद है। पता-पट्टी के ताले वाले चिह्न से अनुमति दें, या बटन दबाएँ।',
    noRecognition: 'यह ब्राउज़र सुन नहीं सकता। Chrome या Edge इस्तेमाल करें, या बटन दबाएँ।',
    needInternet: 'सुनने के लिए इंटरनेट चाहिए।',
    offline: 'सर्वर से संपर्क नहीं हो पाया। जाँच इसी फ़ोन पर चलती रहेगी।',
    noVoice: 'इस ब्राउज़र में हिंदी आवाज़ नहीं है। कृपया स्क्रीन पर लिखे शब्द पढ़िए, या Microsoft Edge में खोलिए।',
    heardLabel: 'मैंने सुना', exit: 'बाहर निकलें',
    pickLang: 'आपको कौन सी भाषा ठीक लगती है?', pickLangSub: 'अपनी भाषा दबाइए, या उसका नाम बोलिए।', suggested: 'सुझाई गई', textOnly: 'यहाँ सिर्फ़ लिखा हुआ',
    skip: 'छोड़ें', skipTour: 'समझ गया, सवालों पर चलें', understoodAsk: 'क्या आप अपना लोन समझ गए? आगे बढ़ने के लिए हाँ बोलिए, या दोबारा सुनने के लिए फिर से बोलिए।', again: 'फिर से सुनें', continueBtn: 'हाँ, आगे बढ़ें', vBorrow: 'आप उधार लेते हैं', vFee: 'पहले कटने वाली फीस', vHand: 'हाथ में मिलेगा', vWeeks: '{weeks} हफ्तों में चुकाना है', vEach: 'हर हफ्ते', vPayBack: 'आप लौटाएँगे', vGet: 'आपको मिलेगा', vExtra: 'इस लोन का अतिरिक्त खर्च', vInterest: 'ब्याज', vMissed: 'चूका', vLateEach: 'हर चूके हफ्ते पर जुड़ेगा', vMissN: 'अगर आप {n} हफ्ते चूकें', vLateTotal: 'लेट फीस', vNewTotal: 'आपको देना होगा', vGlance: 'एक नज़र में आपका लोन', vWeek: 'हफ्ता', vNotes: 'हर नोट {unit} का है',
  },
  mr: {
    start: 'सुरू करा', practice: 'सराव तपासणी', hello: 'नमस्कार, {name}',
    coinWeekly: 'आठवड्याचा हप्ता', coinLate: 'उशिराचा दंड', coinExtra: 'एकूण जास्तीचे',
    speaking: 'SayBack बोलत आहे', listening: 'ऐकतोय. आता बोला.', waiting: 'तुमच्या उत्तराची वाट', checking: 'उत्तर तपासत आहे', ready: 'तयार', done: 'पूर्ण',
    moveCloser: 'फोनच्या जवळ या, आवाजापासून दूर.',
    introTitle: 'सही करण्यापूर्वी तुमचे कर्ज स्वतः सांगा', introSub: 'SayBack तुमचे कर्ज वाचून दाखवते, मग तुम्ही ते तुमच्या शब्दांत सांगता.',
    yourLoan: 'तुमचे कर्ज', lnBorrow: 'तुम्ही घेता', lnHand: 'हातात मिळतील', lnWeekly: 'दर आठवड्याला', lnTotal: 'एकूण परतफेड', lnLate: 'चुकलेल्या आठवड्याचा दंड', lnWeeks: '{weeks} आठवडे',
    passTitle: 'तुम्हाला तुमचे कर्ज समजले', passSub: 'काहीही लपलेले नाही. तुम्ही निर्णय घ्यायला तयार आहात.',
    flagTitle: 'तुमचे कर्ज अधिकारी मदत करतील', flagSub: 'काही गोष्टी अजून समजावून सांगायच्या आहेत. तुमचे कर्ज अधिकारी तुमच्यासोबत बसतील.',
    vFirst: 'समजले', vHelp: 'मदतीनंतर समजले', vOfficer: 'कर्ज अधिकाऱ्यांची गरज', vSkip: 'तपासले नाही',
    sealed: 'सीलबंद नोंद {code}. तुमचे शब्द कर्ज अधिकाऱ्यांसाठी जतन केले आहेत आणि नंतर बदलता येणार नाहीत.',
    notSaved: 'ही तपासणी जतन झाली नाही. कृपया ही स्क्रीन कर्ज अधिकाऱ्यांना दाखवा.', startAgain: 'पुन्हा सुरू करा',
    declinedTitle: 'काहीही जतन केले नाही', declinedSub: 'कृपया कर्ज अधिकाऱ्यांकडून कर्ज प्रत्यक्ष समजून घ्या.',
    micBlocked: 'मायक्रोफोन बंद आहे. पत्त्याच्या पट्टीतील कुलूपातून परवानगी द्या, किंवा बटणे दाबा.',
    noRecognition: 'हा ब्राउझर ऐकू शकत नाही. Chrome किंवा Edge वापरा, किंवा बटणे दाबा.',
    needInternet: 'ऐकण्यासाठी इंटरनेट हवे.',
    offline: 'सर्व्हरशी संपर्क झाला नाही. तपासणी याच फोनवर चालू राहील.',
    noVoice: 'या ब्राउझरमध्ये मराठी आवाज नाही. कृपया स्क्रीनवरील शब्द वाचा, किंवा Microsoft Edge मध्ये उघडा.',
    heardLabel: 'मी ऐकले', exit: 'बाहेर पडा',
    pickLang: 'तुम्हाला कोणती भाषा सोयीची वाटते?', pickLangSub: 'तुमची भाषा दाबा, किंवा तिचे नाव सांगा.', suggested: 'सुचवलेली', textOnly: 'येथे फक्त मजकूर',
    skip: 'वगळा', skipTour: 'समजले, प्रश्नांकडे चला', understoodAsk: 'तुम्हाला तुमचे कर्ज समजले का? पुढे जाण्यासाठी हो म्हणा, किंवा पुन्हा ऐकण्यासाठी पुन्हा म्हणा.', again: 'पुन्हा ऐका', continueBtn: 'हो, पुढे चला', vBorrow: 'तुम्ही घेता', vFee: 'आधी कापली जाणारी फी', vHand: 'हातात मिळतील', vWeeks: '{weeks} आठवड्यांत परतफेड', vEach: 'दर आठवड्याला', vPayBack: 'तुम्ही परत करता', vGet: 'तुम्हाला मिळतात', vExtra: 'या कर्जाचा जास्तीचा खर्च', vInterest: 'व्याज', vMissed: 'चुकला', vLateEach: 'प्रत्येक चुकलेल्या आठवड्याला जोडले जाते', vMissN: 'जर तुम्ही {n} आठवडे चुकवले', vLateTotal: 'उशिराचा दंड', vNewTotal: 'तुम्हाला भरावे लागतील', vGlance: 'एका नजरेत तुमचे कर्ज', vWeek: 'आठवडा', vNotes: 'प्रत्येक नोट {unit} ची',
  },
  ta: {
    start: 'தொடங்கு', practice: 'பயிற்சி சோதனை', hello: 'வணக்கம், {name}',
    coinWeekly: 'வாரத் தவணை', coinLate: 'தாமதக் கட்டணம்', coinExtra: 'மொத்த கூடுதல்',
    speaking: 'SayBack பேசுகிறது', listening: 'கேட்கிறேன். இப்போது பேசுங்கள்.', waiting: 'உங்கள் பதிலுக்காக காத்திருக்கிறேன்', checking: 'பதிலை சரிபார்க்கிறேன்', ready: 'தயார்', done: 'முடிந்தது',
    moveCloser: 'சத்தத்திலிருந்து விலகி, ஃபோன் அருகே வாருங்கள்.',
    introTitle: 'கையெழுத்திடும் முன் உங்கள் கடனை நீங்களே சொல்லுங்கள்', introSub: 'SayBack உங்கள் கடனை படித்துக் காட்டும், பிறகு நீங்கள் அதை உங்கள் வார்த்தைகளில் சொல்வீர்கள்.',
    yourLoan: 'உங்கள் கடன்', lnBorrow: 'நீங்கள் வாங்குவது', lnHand: 'கையில் கிடைப்பது', lnWeekly: 'ஒவ்வொரு வாரமும்', lnTotal: 'மொத்தம் திருப்பிச் செலுத்த', lnLate: 'தவறிய ஒவ்வொரு வாரத்திற்கும் கட்டணம்', lnWeeks: '{weeks} வாரங்கள்',
    passTitle: 'உங்கள் கடனை நீங்கள் புரிந்துகொண்டீர்கள்', passSub: 'எதுவும் மறைக்கப்படவில்லை. நீங்கள் முடிவெடுக்கத் தயார்.',
    flagTitle: 'உங்கள் கடன் அதிகாரி உதவுவார்', flagSub: 'சில விஷயங்களை இன்னும் விளக்க வேண்டும். உங்கள் கடன் அதிகாரி உங்களுடன் அமர்வார்.',
    vFirst: 'புரிந்தது', vHelp: 'உதவிக்குப் பின் புரிந்தது', vOfficer: 'கடன் அதிகாரி தேவை', vSkip: 'சரிபார்க்கவில்லை',
    sealed: 'முத்திரையிட்ட பதிவு {code}. உங்கள் வார்த்தைகள் கடன் அதிகாரிக்காக சேமிக்கப்பட்டன, பின்னர் மாற்ற முடியாது.',
    notSaved: 'இந்த சோதனையை சேமிக்க முடியவில்லை. இந்தத் திரையை கடன் அதிகாரியிடம் காட்டுங்கள்.', startAgain: 'மீண்டும் தொடங்கு',
    declinedTitle: 'எதுவும் சேமிக்கப்படவில்லை', declinedSub: 'கடனை நேரில் விளக்குமாறு உங்கள் கடன் அதிகாரியிடம் கேளுங்கள்.',
    micBlocked: 'மைக்ரோஃபோன் தடுக்கப்பட்டுள்ளது. முகவரிப் பட்டையில் உள்ள பூட்டுக் குறியில் அனுமதி தாருங்கள், அல்லது பொத்தான்களை அழுத்துங்கள்.',
    noRecognition: 'இந்த உலாவி கேட்க முடியாது. Chrome அல்லது Edge பயன்படுத்துங்கள், அல்லது பொத்தான்களை அழுத்துங்கள்.',
    needInternet: 'கேட்பதற்கு இணைய இணைப்பு தேவை.',
    offline: 'சர்வரை அணுக முடியவில்லை. சோதனை இந்த ஃபோனில் தொடரும்.',
    noVoice: 'இந்த உலாவியில் தமிழ் குரல் இல்லை. திரையில் உள்ள வார்த்தைகளைப் படியுங்கள், அல்லது Microsoft Edge-இல் திறவுங்கள்.',
    heardLabel: 'நான் கேட்டது', exit: 'வெளியேறு',
    pickLang: 'எந்த மொழி உங்களுக்கு வசதி?', pickLangSub: 'உங்கள் மொழியை அழுத்துங்கள், அல்லது அதன் பெயரைச் சொல்லுங்கள்.', suggested: 'பரிந்துரை', textOnly: 'இங்கு எழுத்து மட்டும்',
    skip: 'தவிர்', skipTour: 'புரிந்தது, கேள்விகளுக்குச் செல்', understoodAsk: 'உங்கள் கடன் புரிந்ததா? தொடர ஆம் என்று சொல்லுங்கள், மீண்டும் கேட்க மீண்டும் என்று சொல்லுங்கள்.', again: 'மீண்டும் கேள்', continueBtn: 'ஆம், தொடரவும்', vBorrow: 'நீங்கள் வாங்குவது', vFee: 'முதலில் பிடிக்கப்படும் கட்டணம்', vHand: 'கையில் கிடைப்பது', vWeeks: '{weeks} வாரங்களில் திருப்பிச் செலுத்த', vEach: 'ஒவ்வொரு வாரமும்', vPayBack: 'நீங்கள் திருப்பிச் செலுத்துவது', vGet: 'உங்களுக்குக் கிடைப்பது', vExtra: 'இந்தக் கடனின் கூடுதல் செலவு', vInterest: 'வட்டி', vMissed: 'தவறியது', vLateEach: 'தவறிய ஒவ்வொரு வாரத்திற்கும் சேரும்', vMissN: '{n} வாரங்கள் தவறினால்', vLateTotal: 'தாமதக் கட்டணம்', vNewTotal: 'நீங்கள் செலுத்த வேண்டியது', vGlance: 'ஒரே பார்வையில் உங்கள் கடன்', vWeek: 'வாரம்', vNotes: 'ஒவ்வொரு நோட்டும் {unit}',
  },
  te: {
    start: 'ప్రారంభించండి', practice: 'అభ్యాస తనిఖీ', hello: 'నమస్కారం, {name}',
    coinWeekly: 'వారపు వాయిదా', coinLate: 'లేట్ ఫీజు', coinExtra: 'మొత్తం అదనపు',
    speaking: 'SayBack మాట్లాడుతోంది', listening: 'వింటున్నాను. ఇప్పుడు మాట్లాడండి.', waiting: 'మీ జవాబు కోసం ఎదురుచూస్తున్నాను', checking: 'జవాబు తనిఖీ చేస్తున్నాను', ready: 'సిద్ధం', done: 'పూర్తయింది',
    moveCloser: 'శబ్దానికి దూరంగా, ఫోన్ దగ్గరగా రండి.',
    introTitle: 'సంతకం చేసే ముందు మీ లోన్ మీరే చెప్పండి', introSub: 'SayBack మీ లోన్ చదివి వినిపిస్తుంది, తర్వాత మీరు దాన్ని మీ మాటల్లో చెబుతారు.',
    yourLoan: 'మీ లోన్', lnBorrow: 'మీరు తీసుకునేది', lnHand: 'చేతికి వచ్చేది', lnWeekly: 'ప్రతి వారం', lnTotal: 'మొత్తం తిరిగి చెల్లించాల్సింది', lnLate: 'మిస్ అయిన ప్రతి వారానికి ఫీజు', lnWeeks: '{weeks} వారాలు',
    passTitle: 'మీ లోన్ మీకు అర్థమైంది', passSub: 'ఏదీ దాచలేదు. మీరు నిర్ణయం తీసుకోవడానికి సిద్ధంగా ఉన్నారు.',
    flagTitle: 'మీ లోన్ అధికారి సహాయం చేస్తారు', flagSub: 'కొన్ని విషయాలు ఇంకా వివరించాలి. మీ లోన్ అధికారి మీతో కూర్చుంటారు.',
    vFirst: 'అర్థమైంది', vHelp: 'సహాయం తర్వాత అర్థమైంది', vOfficer: 'లోన్ అధికారి అవసరం', vSkip: 'తనిఖీ చేయలేదు',
    sealed: 'సీల్ చేసిన రికార్డు {code}. మీ మాటలు మీ లోన్ అధికారి కోసం సేవ్ అయ్యాయి, తర్వాత మార్చలేరు.',
    notSaved: 'ఈ తనిఖీ సేవ్ కాలేదు. దయచేసి ఈ స్క్రీన్‌ను మీ లోన్ అధికారికి చూపించండి.', startAgain: 'మళ్లీ ప్రారంభించండి',
    declinedTitle: 'ఏదీ సేవ్ చేయలేదు', declinedSub: 'లోన్‌ను నేరుగా వివరించమని మీ లోన్ అధికారిని అడగండి.',
    micBlocked: 'మైక్రోఫోన్ బ్లాక్ అయింది. అడ్రస్ బార్‌లోని తాళం గుర్తు నుండి అనుమతి ఇవ్వండి, లేదా బటన్‌లు నొక్కండి.',
    noRecognition: 'ఈ బ్రౌజర్ వినలేదు. Chrome లేదా Edge వాడండి, లేదా బటన్‌లు నొక్కండి.',
    needInternet: 'వినడానికి ఇంటర్నెట్ అవసరం.',
    offline: 'సర్వర్‌ను చేరుకోలేకపోయాం. తనిఖీ ఈ ఫోన్‌లో కొనసాగుతుంది.',
    noVoice: 'ఈ బ్రౌజర్‌లో తెలుగు స్వరం లేదు. స్క్రీన్‌పై ఉన్న మాటలు చదవండి, లేదా Microsoft Edge‌లో తెరవండి.',
    heardLabel: 'నేను విన్నది', exit: 'నిష్క్రమించండి',
    pickLang: 'మీకు ఏ భాష సౌకర్యంగా ఉంటుంది?', pickLangSub: 'మీ భాషను నొక్కండి, లేదా దాని పేరు చెప్పండి.', suggested: 'సూచించినది', textOnly: 'ఇక్కడ అక్షరాలు మాత్రమే',
    skip: 'దాటవేయి', skipTour: 'అర్థమైంది, ప్రశ్నలకు వెళ్ళండి', understoodAsk: 'మీ లోన్ మీకు అర్థమైందా? కొనసాగడానికి అవును అనండి, మళ్లీ వినడానికి మళ్లీ అనండి.', again: 'మళ్లీ వినండి', continueBtn: 'అవును, కొనసాగించండి', vBorrow: 'మీరు తీసుకునేది', vFee: 'ముందుగా కట్ అయ్యే ఫీజు', vHand: 'చేతికి వచ్చేది', vWeeks: '{weeks} వారాల్లో తిరిగి చెల్లించాలి', vEach: 'ప్రతి వారం', vPayBack: 'మీరు తిరిగి చెల్లించేది', vGet: 'మీకు వచ్చేది', vExtra: 'ఈ లోన్ అదనపు ఖర్చు', vInterest: 'వడ్డీ', vMissed: 'మిస్', vLateEach: 'మిస్ అయిన ప్రతి వారానికి కలుస్తుంది', vMissN: 'మీరు {n} వారాలు మిస్ అయితే', vLateTotal: 'లేట్ ఫీజు', vNewTotal: 'మీరు చెల్లించాల్సింది', vGlance: 'ఒక్క చూపులో మీ లోన్', vWeek: 'వారం', vNotes: 'ఒక్కో నోటు {unit}',
  },
  bn: {
    start: 'শুরু করুন', practice: 'অনুশীলন যাচাই', hello: 'নমস্কার, {name}',
    coinWeekly: 'সাপ্তাহিক কিস্তি', coinLate: 'দেরির ফি', coinExtra: 'মোট বাড়তি',
    speaking: 'SayBack বলছে', listening: 'শুনছি। এখন বলুন।', waiting: 'আপনার উত্তরের অপেক্ষায়', checking: 'উত্তর যাচাই করছি', ready: 'প্রস্তুত', done: 'সম্পূর্ণ',
    moveCloser: 'শব্দ থেকে দূরে, ফোনের কাছে আসুন।',
    introTitle: 'সই করার আগে নিজের ঋণ নিজেই বলুন', introSub: 'SayBack আপনার ঋণ পড়ে শোনায়, তারপর আপনি নিজের কথায় সেটা বলেন।',
    yourLoan: 'আপনার ঋণ', lnBorrow: 'আপনি নিচ্ছেন', lnHand: 'হাতে পাবেন', lnWeekly: 'প্রতি সপ্তাহে', lnTotal: 'মোট শোধ করতে হবে', lnLate: 'প্রতি বাদ পড়া সপ্তাহের ফি', lnWeeks: '{weeks} সপ্তাহ',
    passTitle: 'আপনি আপনার ঋণ বুঝেছেন', passSub: 'কিছুই লুকানো নেই। আপনি সিদ্ধান্ত নিতে প্রস্তুত।',
    flagTitle: 'আপনার ঋণ কর্মকর্তা সাহায্য করবেন', flagSub: 'কিছু বিষয় আরও বোঝানো দরকার। আপনার ঋণ কর্মকর্তা আপনার সঙ্গে বসবেন।',
    vFirst: 'বুঝেছেন', vHelp: 'সাহায্যের পরে বুঝেছেন', vOfficer: 'ঋণ কর্মকর্তা দরকার', vSkip: 'যাচাই হয়নি',
    sealed: 'সিল করা রেকর্ড {code}। আপনার কথা ঋণ কর্মকর্তার জন্য সংরক্ষিত, পরে বদলানো যাবে না।',
    notSaved: 'এই যাচাই সংরক্ষণ করা যায়নি। এই স্ক্রিনটি আপনার ঋণ কর্মকর্তাকে দেখান।', startAgain: 'আবার শুরু করুন',
    declinedTitle: 'কিছুই সংরক্ষণ করা হয়নি', declinedSub: 'অনুগ্রহ করে ঋণ কর্মকর্তার কাছ থেকে সামনাসামনি ঋণটি বুঝে নিন।',
    micBlocked: 'মাইক্রোফোন বন্ধ আছে। ঠিকানা বারের তালা চিহ্ন থেকে অনুমতি দিন, অথবা বোতাম টিপুন।',
    noRecognition: 'এই ব্রাউজার শুনতে পারে না। Chrome বা Edge ব্যবহার করুন, অথবা বোতাম টিপুন।',
    needInternet: 'শোনার জন্য ইন্টারনেট দরকার।',
    offline: 'সার্ভারে পৌঁছানো যায়নি। যাচাই এই ফোনেই চলবে।',
    noVoice: 'এই ব্রাউজারে বাংলা কণ্ঠ নেই। স্ক্রিনের লেখা পড়ুন, অথবা Microsoft Edge-এ খুলুন।',
    heardLabel: 'আমি শুনেছি', exit: 'বেরিয়ে যান',
    pickLang: 'কোন ভাষায় আপনি স্বচ্ছন্দ?', pickLangSub: 'আপনার ভাষা টিপুন, অথবা তার নাম বলুন।', suggested: 'প্রস্তাবিত', textOnly: 'এখানে শুধু লেখা',
    skip: 'এড়িয়ে যান', skipTour: 'বুঝেছি, প্রশ্নে যান', understoodAsk: 'আপনি কি আপনার ঋণ বুঝেছেন? এগোতে হ্যাঁ বলুন, আবার শুনতে আবার বলুন।', again: 'আবার শুনুন', continueBtn: 'হ্যাঁ, এগিয়ে যান', vBorrow: 'আপনি নিচ্ছেন', vFee: 'প্রথমে কাটা ফি', vHand: 'হাতে পাবেন', vWeeks: '{weeks} সপ্তাহে শোধ করতে হবে', vEach: 'প্রতি সপ্তাহে', vPayBack: 'আপনি ফেরত দেবেন', vGet: 'আপনি পাবেন', vExtra: 'এই ঋণের বাড়তি খরচ', vInterest: 'সুদ', vMissed: 'বাদ', vLateEach: 'প্রতি বাদ পড়া সপ্তাহে যোগ হয়', vMissN: 'যদি {n} সপ্তাহ বাদ পড়ে', vLateTotal: 'দেরির ফি', vNewTotal: 'আপনাকে দিতে হবে', vGlance: 'এক নজরে আপনার ঋণ', vWeek: 'সপ্তাহ', vNotes: 'প্রতিটি নোট {unit}',
  },
};

/** The app name written in each script, so every borrower can read and say it. */
export const BRAND_NATIVE: Record<LangCode, string> = {
  en: 'SayBack', hi: 'सेबैक', mr: 'सेबॅक', ta: 'சேபேக்', te: 'సేబ్యాక్', bn: 'সেব্যাক',
};

/** Home page entry area, in every language. Headline and intro reuse UI.introTitle / UI.introSub. */
export interface HomeText {
  meaning: string; langLabel: string; codeTitle: string; codeSub: string; go: string; opening: string;
  noCode: string; practiceLink: string; withSample: string; ready: string; errEmpty: string; errMore: string;
  practiceTitle: string; practiceSub: string; officerTitle: string; officerSub: string; speaksIn: string; phoneCap: string;
}

export const HOME: Record<LangCode, HomeText> = {
  en: {
    meaning: 'Say your loan back', langLabel: 'Language', codeTitle: 'Have a code from your loan officer?', codeSub: 'Enter it to start your loan check.',
    go: 'Go', opening: 'Opening…', noCode: 'No code?', practiceLink: 'Try a practice check', withSample: 'with a sample loan.',
    ready: 'Press Go to open your loan.', errEmpty: 'Type the 6-digit code first, or try a practice check below.', errMore: 'Enter all 6 digits. {n} more to go.',
    practiceTitle: 'Try SayBack now', practiceSub: 'Practice check with a sample loan, no code needed',
    officerTitle: 'I am a loan officer', officerSub: 'Set up loans and see results', speaksIn: 'Speaks with borrowers in',
    phoneCap: 'The same moment in every language: SayBack notices the borrower forgot the ₹200 fee, and explains only that.',
  },
  hi: {
    meaning: 'अपना लोन खुद बताइए', langLabel: 'भाषा', codeTitle: 'क्या लोन अधिकारी ने आपको कोड दिया है?', codeSub: 'लोन जाँच शुरू करने के लिए कोड डालिए।',
    go: 'आगे', opening: 'खुल रहा है…', noCode: 'कोड नहीं है?', practiceLink: 'अभ्यास जाँच करें', withSample: 'नमूना लोन के साथ।',
    ready: 'अपना लोन खोलने के लिए आगे दबाइए।', errEmpty: 'पहले 6 अंकों का कोड लिखिए, या नीचे अभ्यास जाँच करें।', errMore: 'सभी 6 अंक डालिए। {n} और बाकी हैं।',
    practiceTitle: 'अभी SayBack आज़माइए', practiceSub: 'नमूना लोन से अभ्यास, कोड की ज़रूरत नहीं',
    officerTitle: 'मैं लोन अधिकारी हूँ', officerSub: 'लोन बनाइए और नतीजे देखिए', speaksIn: 'उधार लेने वालों से इन भाषाओं में बात करता है',
    phoneCap: 'हर भाषा में वही पल: SayBack समझ जाता है कि ₹200 की फीस भूल गए, और सिर्फ़ वही समझाता है।',
  },
  mr: {
    meaning: 'तुमचे कर्ज स्वतः सांगा', langLabel: 'भाषा', codeTitle: 'कर्ज अधिकाऱ्यांनी तुम्हाला कोड दिला आहे का?', codeSub: 'कर्ज तपासणी सुरू करण्यासाठी कोड टाका.',
    go: 'पुढे', opening: 'उघडत आहे…', noCode: 'कोड नाही?', practiceLink: 'सराव तपासणी करा', withSample: 'नमुना कर्जासह.',
    ready: 'तुमचे कर्ज उघडण्यासाठी पुढे दाबा.', errEmpty: 'आधी 6 अंकी कोड लिहा, किंवा खाली सराव तपासणी करा.', errMore: 'सर्व 6 अंक टाका. अजून {n} बाकी.',
    practiceTitle: 'आत्ता SayBack वापरून पाहा', practiceSub: 'नमुना कर्जासह सराव, कोडची गरज नाही',
    officerTitle: 'मी कर्ज अधिकारी आहे', officerSub: 'कर्ज तयार करा आणि निकाल पाहा', speaksIn: 'कर्जदारांशी या भाषांमध्ये बोलते',
    phoneCap: 'प्रत्येक भाषेत तोच क्षण: ₹200 फी विसरली हे SayBack ओळखते, आणि फक्त तेच समजावते.',
  },
  ta: {
    meaning: 'உங்கள் கடனை நீங்களே சொல்லுங்கள்', langLabel: 'மொழி', codeTitle: 'கடன் அதிகாரி உங்களுக்கு குறியீடு தந்தாரா?', codeSub: 'கடன் சோதனையைத் தொடங்க குறியீட்டை உள்ளிடுங்கள்.',
    go: 'செல்', opening: 'திறக்கிறது…', noCode: 'குறியீடு இல்லையா?', practiceLink: 'பயிற்சி சோதனை செய்யுங்கள்', withSample: 'மாதிரி கடனுடன்.',
    ready: 'உங்கள் கடனைத் திறக்க செல் அழுத்துங்கள்.', errEmpty: 'முதலில் 6 இலக்க குறியீட்டை உள்ளிடுங்கள், அல்லது கீழே பயிற்சி சோதனை செய்யுங்கள்.', errMore: 'எல்லா 6 இலக்கங்களையும் உள்ளிடுங்கள். இன்னும் {n} உள்ளன.',
    practiceTitle: 'இப்போதே SayBack முயற்சிக்கவும்', practiceSub: 'மாதிரி கடனுடன் பயிற்சி, குறியீடு தேவையில்லை',
    officerTitle: 'நான் கடன் அதிகாரி', officerSub: 'கடன்களை அமைத்து முடிவுகளைப் பாருங்கள்', speaksIn: 'கடன் வாங்குபவர்களுடன் இந்த மொழிகளில் பேசுகிறது',
    phoneCap: 'ஒவ்வொரு மொழியிலும் அதே தருணம்: ₹200 கட்டணம் மறந்ததை SayBack கவனித்து, அதை மட்டும் விளக்குகிறது.',
  },
  te: {
    meaning: 'మీ లోన్ మీరే చెప్పండి', langLabel: 'భాష', codeTitle: 'లోన్ అధికారి మీకు కోడ్ ఇచ్చారా?', codeSub: 'లోన్ తనిఖీ ప్రారంభించడానికి కోడ్ నమోదు చేయండి.',
    go: 'వెళ్ళండి', opening: 'తెరుస్తోంది…', noCode: 'కోడ్ లేదా?', practiceLink: 'అభ్యాస తనిఖీ చేయండి', withSample: 'నమూనా లోన్‌తో.',
    ready: 'మీ లోన్ తెరవడానికి వెళ్ళండి నొక్కండి.', errEmpty: 'ముందుగా 6 అంకెల కోడ్ టైప్ చేయండి, లేదా కింద అభ్యాస తనిఖీ చేయండి.', errMore: 'మొత్తం 6 అంకెలు నమోదు చేయండి. ఇంకా {n} మిగిలాయి.',
    practiceTitle: 'ఇప్పుడే SayBack ప్రయత్నించండి', practiceSub: 'నమూనా లోన్‌తో అభ్యాసం, కోడ్ అవసరం లేదు',
    officerTitle: 'నేను లోన్ అధికారిని', officerSub: 'లోన్‌లు సెట్ చేసి ఫలితాలు చూడండి', speaksIn: 'రుణగ్రహీతలతో ఈ భాషల్లో మాట్లాడుతుంది',
    phoneCap: 'ప్రతి భాషలో అదే క్షణం: ₹200 ఫీజు మరిచారని SayBack గమనించి, అదే వివరిస్తుంది.',
  },
  bn: {
    meaning: 'নিজের ঋণ নিজেই বলুন', langLabel: 'ভাষা', codeTitle: 'ঋণ কর্মকর্তা কি আপনাকে কোড দিয়েছেন?', codeSub: 'ঋণ যাচাই শুরু করতে কোডটি লিখুন।',
    go: 'এগিয়ে যান', opening: 'খুলছে…', noCode: 'কোড নেই?', practiceLink: 'অনুশীলন যাচাই করুন', withSample: 'নমুনা ঋণ দিয়ে।',
    ready: 'আপনার ঋণ খুলতে এগিয়ে যান টিপুন।', errEmpty: 'আগে 6 অঙ্কের কোড লিখুন, অথবা নিচে অনুশীলন যাচাই করুন।', errMore: 'সব 6টি অঙ্ক লিখুন। আরও {n}টি বাকি।',
    practiceTitle: 'এখনই SayBack চেষ্টা করুন', practiceSub: 'নমুনা ঋণ দিয়ে অনুশীলন, কোড লাগবে না',
    officerTitle: 'আমি ঋণ কর্মকর্তা', officerSub: 'ঋণ তৈরি করুন এবং ফলাফল দেখুন', speaksIn: 'ঋণগ্রহীতাদের সঙ্গে এই ভাষাগুলিতে কথা বলে',
    phoneCap: 'প্রতিটি ভাষায় একই মুহূর্ত: ₹200 ফি ভুলে গেছেন তা SayBack বোঝে, আর শুধু সেটাই বুঝিয়ে দেয়।',
  },
};
