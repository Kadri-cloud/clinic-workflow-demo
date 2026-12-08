# nabd — clinic workflow demo

One clinic, five desks, one screen each: **Front desk → Doctor → Lab → Pharmacy → Billing**, plus an **Overview** for the manager and a **Queue screen** for the waiting-room TV.

Demonstration only. Not a medical device. All patients are synthetic, and drug and lab data are demo values, not a clinical reference.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. There is no database. The whole clinic day lives in the browser (localStorage), and every tab stays in sync, so you can open the queue screen in a second window and watch it react.

- **Reset demo** (↺, top right) puts this morning's patients back.
- A new calendar day starts fresh automatically, so waiting times always look live.

### AI (optional)

Put your OpenRouter key and model in `.env.local`, then restart:

```
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=anthropic/claude-haiku-4.5
```

Without them everything works except the two AI buttons, which then explain how to switch on.

## What is smart, and what decides

| Feature | Who decides |
|---|---|
| Allergy and drug-interaction alerts, including the patient's long-term medicines | Rules (`src/lib/clinic.ts`): deterministic, tested |
| Insurance answer per line while the doctor orders (covered, needs approval, not covered), each citing its policy clause | Rules (`src/data/plans.ts`): exclusions, diagnosis-on-file waivers, approvals, co-pays |
| Bill split line by line between insurer and patient; payment waits for approval answers | Rules (integer money, tested) |
| "Due back" list: who should return, from their diagnoses on file | Rules (diagnosis + review interval) |
| Lab high/low flags, abnormal vitals | Rules (normal ranges) |
| Suggested doctor (booking, paediatrics for children, otherwise the shortest wait) and expected wait | Rules (queue × average consult time) |
| **Draft with AI**: rough notes → SOAP note + ICD-10 suggestions | AI drafts; the doctor edits and accepts. Codes must come from the clinic's own list |
| **Patient summary**: plain-language instructions in English or Arabic | AI drafts; the doctor reads, edits and prints |
| WhatsApp recall reminder (English + Arabic) | Prepared by the app, sent by a person |

The AI never sees the patient's name, phone or file number, only age, sex and clinical text. The prompts live on the server (`app/api/ai/route.ts`), so the browser cannot repurpose the key.

Browser features used, no extra libraries: voice dictation (Chrome/Edge), spoken announcements and chime on the queue screen, printing tokens, receipts and summaries.

## Demo script (about 6 minutes)

Before you start: open **Queue screen** (top right) in a second window, click **Start with sound**, and put it beside the main window.

1. **Front desk.** The check-in card opens on *Today's appointments*. Aisha Karim is 20 minutes late: press **Check in**. Doctor and reason come from her booking, and the token is issued in one click.
2. **Due back**, below it. Hamad Saleh's diabetes review is 14 days overdue, worked out from the diagnosis on his file. **WhatsApp** opens a ready reminder in English and Arabic (you choose the contact and press send). **Book** → tomorrow 10:00, and he leaves the list.
3. **Doctor**, viewing as Dr. Sara Haddad. Room 1 is free. Press **Call next**: the queue screen chimes, shows *Token 006 → Room 1* and announces it.
4. Ahmed Hassan, knee pain. The banner shows he **takes Warfarin** and that his **INR check is due**, so the doctor catches it while he is in for his knee. In *Orders*, add **Ibuprofen**: a red *Major interaction* alert names warfarin. Remove it and add **Paracetamol**.
5. **Insurance check** (right): Falcon Care. Consultation and paracetamol are covered with a 20% co-pay. Tick **HbA1c**: it turns red, *Not covered: screening without a related diagnosis*. Open the clause to read it. Untick it.
6. Type rough notes: `R knee pain 2 wks, worse on stairs, no swelling, full ROM. ?OA. analgesia, review 2 wks` → **Draft with AI** turns them into a SOAP note and suggests codes from the clinic's list. Add one, **Finish visit**, then **Patient summary** in العربية.
7. **Lab.** Fatima's HbA1c and glucose are waiting. Type `7.9` for HbA1c: the HIGH flag appears before you release it.
8. **Doctor → Dr. Lina Mansour.** Fatima's result is already there. Order **Vitamin D**: amber *Needs approval* under Crescent Health clause 3.2.1. Add diagnosis *E11.9* and **Finish visit**.
9. **Pharmacy.** Ahmed's paracetamol is waiting, with stock levels. **Dispense**.
10. **Billing.** Click Fatima. Each line shows what the insurer pays and what she pays. Payment is locked until you record Crescent's answer on Vitamin D: **Approved** (Crescent pays it) or **Declined** (she pays it in full). Then **Paid by card** → print the receipt.
11. **Overview.** Patients, no-shows, average wait, collected vs. owed by insurers, each doctor's load, and what needs attention: late arrivals, pending approvals, abnormal results, low stock.

Allergy demo: Fatima Rahman is allergic to penicillin. Prescribe Amoxicillin and **Finish visit** stays locked until it is removed.

## Where things live

- `src/config.ts`: clinic name, currency (KWD)
- `src/data/catalog.ts`: doctors, lab tests, medicines, interactions, ICD-10 list, recall intervals
- `src/data/plans.ts`: the two insurance policies and their clauses
- `src/data/seed.ts`: this morning's synthetic patients, visits and appointments
- `src/lib/clinic.ts`: all the rules (safety, coverage, billing, recalls, journey, waits), tested in `clinic.test.ts`
- `src/lib/store.ts`: the browser-side store and its few actions
- `app/(staff)/*`: one page per desk; `app/display`: the queue screen

## Known limits (deliberate, for a demo)

- Sync is per browser. The queue screen must be a window on the same computer (a TV via HDMI, not a separate device). A shared server comes with a real pilot.
- Insurance covers co-pays, exclusions, diagnosis waivers and approvals. Annual limits and electronic claim submission come with a pilot.
- Appointments: today's list lives at the front desk; later bookings show on the patient's record. No calendar view yet.
- One numeric result per lab test, one pack per medicine line.
- Light theme only; the queue screen is dark by design.
