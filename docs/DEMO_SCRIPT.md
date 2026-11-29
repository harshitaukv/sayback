# SayBack demo video script (under 3 minutes)

**Before recording**
1. Run `docker compose up --build`.
2. Use **Microsoft Edge**: it has voices for Hindi, Tamil, Telugu, Marathi and Bengali. Allow the microphone.
3. Tab 1: http://localhost:3000/login. Sign in with the demo account, then click **Add sample loans** on the Overview.
4. Tab 2: http://localhost:3000. Use phone width: press F12, then Ctrl+Shift+M, and pick a phone.
5. Speak in a quiet room. If recognition struggles, use the **Demo helper** buttons, and say so in the video.

---

**0:00–0:15 · The problem** (home page)
> "First-time borrowers hear a loan once, say yes, and sign. Loan voicebots record that yes. But a yes proves agreement, not understanding."

**0:15–0:35 · Officer sets up a real loan** (tab 1)
- Click **New loan check**. Name: *Sunita Devi*, language Hindi. Keep the terms. The preview shows exactly what she will hear.
- Click **Create link and code**. Point at the QR code and the 6-digit code.
> "The officer enters the real terms. SayBack gives a QR, a link and a code for the borrower's phone."

**0:35–0:55 · Borrower opens it** (tab 2)
- Enter the code and press **Start**. Tap **हिंदी**, then say **"हाँ"**.
> "She picks her language. Nothing is saved unless she says yes."
- Let the pictures play. *"Every amount becomes a picture: the notes she borrows, the fee cut off before the money reaches her hand, twelve weeks of ₹950 adding up to ₹11,400, a missed week turning red. Last, what she gets against what she pays back: the gap is the real cost, ₹1,600."*
- Point at **Skip** and **I understand, go to questions**. When asked "Did you understand?", say **"हाँ"** (or "फिर से" to replay).

**0:55–1:45 · Say it back**
- Weekly: say **"पाँच सौ रुपये"**, then confirm with **"हाँ"**. SayBack re-explains. Now say **"नौ सौ पचास"** and confirm.
- Late fee: say **"पचास रुपये जुर्माना"** and confirm.
- Extra cost: say **"चौदह सौ"** and confirm. *"She remembered the interest but forgot the ₹200 fee. SayBack explains just that."* Then say **"सोलह सौ"**.
- Show the result slip and its sealed record code. Tap **Open my loan**.

**1:45–2:10 · After signing: My loan** (still tab 2)
- *"Understanding has to last twelve weeks."* Show the progress ring, the next-payment card and the colour calendar; tap week 1 and **हाँ, चुका दिया**.
- **पूछें** tab: tap **अगर मैं 2 हफ्ते न दूँ तो?** The answer is spoken with a picture. Flash **अधिकार** (her RBI rights) and **साझा करें** (picture for family).

**2:10–2:40 · Officer console** (tab 1: it already shows "A borrower just finished a check")
- Open Sunita's loan: repayment shows **1 of 12 weeks**. Click **Show answers** to show her own words.
- Click **Test it: edit one stored answer**. The seal turns into **Edited after sealing**.
- Open the **Overview**: the confusion map shows which term people misunderstand most. Then show **Activity**: every sign-in and change is logged.

**2:40–2:52 · Before borrowing: check an offer**
- Open `/offer`, tap **Fill an example** on both offers. *"A weekly loan that looks cheap costs 125 percent a year with fees. The monthly offer is ₹400 cheaper."* Type an income to show **Can I afford this?**

**2:52–3:00 · Close** (back on the officer Overview)
> "Every borrower checked in her own language, every gap fixed before the money moves, and the lender sees it live. SayBack: say your loan back before you sign."
