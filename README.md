# SayBack

**Say your loan back before you sign.**
SayBack is a voice companion that checks whether a first-time borrower truly understood their loan, in their own words and their own language, before the money is released. Loan officers set up each loan, borrowers do the check on their phone, and results arrive live and sealed.

> Built for **India Runs on Voice** (Scaler × Wispr Flow), theme: **Livelihoods and small business**.

![SayBack home page](docs/screenshots/landing.png)

## Run it

```bash
docker compose up --build
```

| Open | What it is |
|---|---|
| http://localhost:3000 | Home page: enter a borrower code, or try a practice check |
| http://localhost:3000/officer | Loan officer console (sign-in required) |

**Demo sign-in:** `demo@sayback.app` / `SayBack@2026`. The sign-in page shows it and has a "Fill in" button.

No API keys are needed. The console footer shows "AI key not set" and "Cloud voice: key not set", and everything works.

**Try the whole journey in two minutes**
1. Sign in, then click **New loan check**. Enter a name and the loan terms, then click **Create link and code**.
2. On a phone or another tab, open the home page, enter the 6-digit code, and press **Start**.
3. Pick a language, say yes to saving, listen to the loan, and explain it back.
4. Watch the result appear on the officer console with its sealed record code.

No microphone? Open **Demo helper** on the borrower screen and use its buttons. On the console, **Add sample loans** fills it with twelve realistic loans in six languages.

**Browser:** use Chrome or Edge. **Microsoft Edge has natural voices for Tamil, Telugu, Marathi and Bengali; Chrome on desktop does not.** When a browser has no voice for the chosen language, SayBack never reads it in an English voice. It shows the words on screen and tells the borrower in their own language. Setting `SARVAM_API_KEY` adds a cloud voice for those languages.

## The problem

First-time borrowers (self-help-group women, small shopkeepers, gig workers, farm families) say "yes", tap "I agree" or give a thumbprint for loans whose interest, fees and penalties they have not understood. Today's loan voicebots read the terms aloud and record that "yes". **A recorded yes proves agreement, not understanding.**

## What SayBack does

| Who | What happens |
|---|---|
| Loan officer | Signs in, enters the real loan terms, and gets a **QR code, a private link and a 6-digit code** for the borrower. |
| Borrower | Opens the check, picks one of **six languages**, and agrees (or not) to have their words saved. |
| SayBack | Explains the loan **with pictures built from its real amounts**, while reading each fact aloud: a stack of notes for the amount borrowed, the fee cut off the stack, a calendar of week tiles adding up to the total, a missed week turning red, and two bars ("you get" against "you pay back") whose gap is the true extra cost, split into interest and fee. A **Skip** button stops any speech, and **"I understand, go to questions"** ends the explanation. Then SayBack asks **"Did you understand?"**: saying yes, "skip" or "again" works by voice in all six languages, and "again" replays the pictures. Pictures and the loan card are hidden before the questions, so answers come from understanding, not from reading. |
| Borrower | **Explains the loan back** in their own words: the weekly amount, the late fee, and the total extra cost. |
| SayBack | **Reads back** what it heard to confirm it. The server checks the answer against **this loan's terms**, finds the **exact misunderstanding**, and re-explains only that. |
| Re-explaining | A wrong answer brings back the picture for that term and points at the missed part: forgot the ₹200 fee, and the fee slice pulses on the cost bars. |
| Result | The borrower passes, or a loan officer takes over. The result shows **"Your loan at a glance"** with a **"What if I miss weeks?"** slider that recalculates late fees and the total live. Either way the record is **sealed**, and the officer console updates **live**. |

The whole borrower screen is in the chosen language: captions, buttons, progress labels, the loan card, the result and every notice. The home page has a language switch for its entry area, and the app name is shown in every script (सेबैक, சேபேக், సేబ్యాక్, सेबॅक, সেব্যাক). The phone preview on the home page cycles through all six languages. The officer console and the lender sections of the home page are in English.

<p>
  <img src="docs/screenshots/borrower-language.png" width="210" alt="Language picker">
  <img src="docs/screenshots/borrower-loan-card.png" width="210" alt="Loan card in Hindi while terms are read aloud">
  <img src="docs/screenshots/borrower-result-tamil.png" width="210" alt="Result slip in Tamil with sealed record code">
</p>

## After the check: the loan companion

Understanding a loan on signing day is not enough; borrowers need it every week after. The result slip opens **My loan** (`/my/<link>`, or `/my/practice` for the practice loan), installable on a phone as an app (PWA, works with a weak signal). Every screen is in the borrower's language.

| Tab | What it does |
|---|---|
| **Loan** | Progress ring of weeks paid, money paid against money left, the **next payment** with its date in the borrower's language and a countdown ("in 3 days", "4 days late"), a late-fee warning, a colour calendar of every week (tap to mark paid), **Listen** to hear it, and **calendar reminders** (.ics) for the phone. Marked payments are saved and the officer sees repayment progress live. |
| **Ask** | Ask by voice or tap: *What if I miss 2 weeks? How much is left? When is my next payment? What does this loan cost me? Can I pay early? Can they add new charges?* SayBack understands the question in six languages, answers with this loan's numbers, shows a picture and reads it aloud. |
| **Share** | A picture of the loan in the borrower's language for a family member (share sheet, save, or WhatsApp text), so someone they trust can help. |
| **Rights** | Six plain-language rights from Reserve Bank of India rules: Key Facts Statement in your language, no charges outside it, no prepayment penalty on microfinance loans, repayments within half of household income, no harassment (no calls before 9 am or after 6 pm), and how to complain (lender first, then the free RBI Ombudsman at cms.rbi.org.in or 14448). |

**Check a loan offer** (`/offer`) works before a loan exists. Type or speak the numbers from any lender's offer (amount, instalment, how many, weekly/fortnightly/monthly, fees). SayBack shows "you get" against "you pay back", the **yearly cost with fees included** (solved from the cash flows, the same idea as the APR in a Key Facts Statement) on a green/amber/red dial, plain warnings, a side-by-side comparison ("Offer 2 costs ₹400 less"), and **Can I afford this?**: instalments as a share of monthly household income against the RBI 50% line.

<p>
  <img src="docs/screenshots/companion-loan.png" width="210" alt="My loan: progress, next payment, colour calendar">
  <img src="docs/screenshots/companion-ask.png" width="210" alt="Ask SayBack: what if I miss 2 weeks">
  <img src="docs/screenshots/rights-tamil.png" width="210" alt="Borrower rights in Tamil">
  <img src="docs/screenshots/offer-checker.png" width="210" alt="Offer checker comparing two offers">
</p>

### The pictures

Every amount becomes a picture drawn from the loan's real numbers, in the borrower's language. The same component runs in the app and in the phone preview on the home page, which plays seven moments of the journey in six languages.

<p>
  <img src="docs/screenshots/picture-fee-tamil.png" width="300" alt="Fee picture in Tamil: 10,000 minus 200 equals 9,800 in hand">
  <img src="docs/screenshots/pictures-tamil.png" width="420" alt="Borrow, weekly, late and cost pictures in Tamil">
</p>
<p><img src="docs/screenshots/phone-demo-6-languages.png" width="860" alt="Home page phone preview in Hindi, Tamil, Telugu, Marathi, Bengali and English"></p>

## What is new

| Today's loan voicebots | SayBack |
|---|---|
| Read the terms, record a spoken "yes" | The borrower must **explain the loan back** |
| Every borrower passes | **93.3% of confused borrowers caught** (held-out test set) |
| A wrong answer means "repeat everything" | Names the **exact gap** (e.g. forgot the ₹200 fee) and re-explains only that |
| Editable call log | **HMAC-SHA256 sealed record** of the words, verdicts *and* loan terms |
| Isolated calls | **Confusion map**: which loan term borrowers misunderstand most |

The engine is rule-based (no training data or paid model needed). It reads Indian speech as people use it: number words in English, Hindi, Roman-script Hinglish, **Tamil** (தொள்ளாயிரத்து ஐம்பது = 950), **Telugu** (తొమ్మిది వందల యాభై), **Marathi** (नऊशे पन्नास) and **Bengali** (নয়শো পঞ্চাশ); yes/no, "week", "fine" and "nothing" words in all six languages; digits in Devanagari, Bengali, Tamil and Telugu scripts; "nine fifty"; fractions such as **साढ़े नौ सौ** (950) and **डेढ़ हज़ार** (1,500); lakh. It also catches the right number with the wrong period ("950 every month") or direction ("50 rupees discount").

## Measured, not claimed

`npm run bench` compares three approaches on labelled answers. On the **held-out set** (31 answers written after the engine was finished and never used to change it):

| Approach | Right decision | Confused borrowers wrongly passed | Asked again needlessly |
|---|---|---|---|
| Consent only (today's voicebots) | 51.6% | **100%** | 0% |
| Digit matching (basic form) | 64.5% | 13.3% | 56.3% |
| **SayBack engine** | **96.8%** | **6.7%** | **0%** |

It named the exact misunderstanding in 13 of 13 held-out cases. Version 2.1 added Tamil, Telugu, Marathi and Bengali number words, which also fixed held-out misses, so treat the held-out score as close to, not fully, unseen. A separate **regional set** of 27 answers in those four languages scores 100%; it was written together with those rules, so it shows coverage rather than an unbiased score. All answers were written by the SayBack team, not collected in the field, and every remaining miss is listed when you run `npm run bench`.

## Security and privacy

- **Consent first.** Nothing is stored until the borrower says yes. Only text is kept, never audio. Starting over or exiting an unfinished check deletes it.
- **Officer accounts and roles.** Passwords are hashed with scrypt, sessions use HttpOnly, SameSite=Strict cookies (stored server-side as SHA-256 hashes), and sessions expire after 8 hours. Sign-in locks for 15 minutes after five wrong passwords. Administrators add officers; officers cannot.
- **Protected API.** All officer data needs a signed-in session. Every request that changes data must carry an app header (CSRF guard). Input is validated with zod, with size and rate limits.
- **Minimal borrower links.** A random 144-bit link token or a 6-digit code reveals only the borrower's first name and loan terms. Code lookups are rate-limited.
- **Sealed records.** Each finished check, including the loan terms, is sealed with HMAC-SHA256 and verified on every read. Any later edit shows as "Edited after sealing".
- **Audit trail.** Sign-ins, failed sign-ins, new loans, deletions, team changes and seal tests are all recorded.
- **Headers.** A strict Content Security Policy, frame blocking, no-referrer, and HSTS behind HTTPS. The container runs as a non-root user.

## Deploying

The Docker image runs anywhere that runs containers (Render, Railway, Fly.io, a VM).

**One click on Render:** this repository includes `render.yaml`. In Render choose **New > Blueprint**, pick the repository, and it builds the Dockerfile, serves it over HTTPS and checks `/api/health`. The free plan resets data on restart, which suits a public demo.

**Continuous checks:** `.github/workflows/ci.yml` runs on every push: strict types, all tests, the build, the benchmark, then `docker compose up` with no keys and a health check.

For a real deployment:

- Set `DEMO_TOOLS=off` and create the first admin with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- Serve it over **HTTPS**: browsers allow the microphone only on HTTPS or localhost. Behind a proxy, set `COOKIE_SECURE=true` and `TRUST_PROXY=true`.
- Mount `/data` as a persistent volume. It holds the SQLite database and the sealing key.
- Optional: `SARVAM_API_KEY` (cloud voice for Indian languages), `OPENAI_API_KEY` (AI judge for hard answers), `SEAL_SECRET`. See `.env.example`.

**Without Docker** (Node 22.13 or later): `npm install`, then `npm run dev` (hot reload on :5173), or `npm run build && npm start`.

**Checks:** `npm test` runs 79 tests on the engine, API, security, loan cases, payments, offer maths and the Ask questions in six languages. `npm run typecheck` runs strict TypeScript. `npm run bench` runs the benchmark.

## How it is built

```
 Borrower phone                             SayBack server (Node 22, one container)
 ┌───────────────────────────────┐  REST    ┌─────────────────────────────────────────┐
 │ React 19 + TypeScript (Vite)  │ ───────▶ │ Express 5 · zod · security headers      │
 │ Voice: Web Speech API, voice  │          │ Auth: scrypt, cookie sessions, roles     │
 │  per language, cloud fallback │          │ Loans: terms, link token, 6-digit code   │
 │ Conversation state machine    │          │ Judge: shared engine (+ optional AI)     │
 └───────────────────────────────┘          │ Seal: HMAC-SHA256 · Audit log            │
 Loan officer console                       │ SQLite (node:sqlite, WAL) on /data       │
 ┌───────────────────────────────┐ ◀─────── │ Live events (Server-Sent Events)         │
 │ Overview · Loans · Checks ·   │  events  │ Optional: Sarvam voice, OpenAI judge     │
 │ Activity · Team               │          └─────────────────────────────────────────┘
 └───────────────────────────────┘
   shared/: one scoring engine, six-language text, loan maths, used by browser and server
```

| Path | Contents |
|---|---|
| `client/src/pages` | Home page with the live phone preview, sign-in, offer checker |
| `client/src/borrower` | Conversation state machine, voice orb, loan pictures (one component used in the app and on the home page), result slip, loan companion (Loan, Ask, Share, Rights) |
| `client/src/officer` | Console layout with live events, overview, loans, new loan, loan detail with QR, checks, activity, team |
| `client/src/voice` | Voice choice per language, cloud voice, listening, microphone level |
| `server` | API, auth, SQLite store, judge, seal, cloud voice, events, benchmark, sample data |
| `shared` | Scoring engine, loan terms and maths, offer maths (yearly rate, schedule), companion text, six-language text, labelled test sets |

### Main API

| Method and path | Who | Purpose |
|---|---|---|
| `POST /api/auth/login`, `/logout`, `GET /me` | officers | Sign in and out |
| `GET/POST /api/cases`, `GET/DELETE /api/cases/:id` | officers | Loans with link and code |
| `POST /api/public/code`, `GET /api/public/cases/:token` | borrowers | Open a loan (first name and terms only) |
| `POST /api/sessions`, `/:id/answers`, `/:id/finish` | borrowers | The understanding check, judged on the server |
| `GET /api/sessions`, `/api/stats`, `/api/audit`, `/api/events` | officers | Results, dashboard, audit, live updates |
| `POST /api/public/cases/:token/payments` | borrowers | Mark a week paid or unpaid in the loan companion |
| `GET/POST /api/users` | admins | Team |
| `POST /api/tts` | borrowers | Cloud voice (only with `SARVAM_API_KEY`) |

## Known limits

- Hindi and English text is tested. The Marathi, Tamil, Telugu and Bengali text is a first draft that needs native-speaker review.
- Speech recognition quality depends on the browser's engine, accents and noise. SayBack reads every answer back, and hands over to a person rather than rejecting anyone.
- The cloud voice and AI judge integrations follow the providers' documented APIs but have not been run with live keys in this build.
- Loans set up by officers repay weekly; the offer checker also handles fortnightly and monthly offers.
- The Rights tab is a plain summary of RBI rules, not legal advice; some rules (50% income limit, no prepayment penalty) apply to microfinance loans specifically, and the app says so.
- Payments are marked by the borrower, not pulled from the lender's books.

## Credits

DM Sans font by Colophon Foundry, under the SIL Open Font License (`client/public/fonts/DMSans-OFL.txt`). QR codes by the `qrcode` package (MIT). All other code was written for this hackathon.
