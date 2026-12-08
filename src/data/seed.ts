import { dayKey, MIN, newVisit } from "@/lib/clinic";
import type { Appointment, Patient, State } from "@/lib/types";

// Synthetic patients. Any resemblance to real people is coincidental.
const PATIENTS: Patient[] = [
  { id: "p1", mrn: "NB-10001", name: "Fatima Rahman", phone: "9655 1203", dob: "1979-03-12", sex: "F", allergies: ["Penicillin"], conditions: ["Type 2 diabetes"], meds: ["met"], insurer: "Crescent Health" },
  { id: "p2", mrn: "NB-10002", name: "Ahmed Hassan", phone: "9661 4478", dob: "1958-07-02", sex: "M", allergies: [], conditions: ["Atrial fibrillation", "Hypertension"], meds: ["war", "aml"], insurer: "Falcon Care" },
  { id: "p3", mrn: "NB-10003", name: "Maryam Yousef", phone: "9902 3311", dob: "2019-05-20", sex: "F", allergies: [], conditions: ["Asthma"], meds: ["salb"], insurer: null },
  { id: "p4", mrn: "NB-10004", name: "Rajesh Kumar", phone: "6588 0912", dob: "1986-11-08", sex: "M", allergies: [], conditions: [], meds: [], insurer: null },
  { id: "p5", mrn: "NB-10005", name: "Noura Al-Ali", phone: "9977 2045", dob: "1992-01-25", sex: "F", allergies: ["NSAIDs"], conditions: ["Migraine"], meds: [], insurer: "Crescent Health" },
  { id: "p6", mrn: "NB-10006", name: "Yusuf Ibrahim", phone: "5012 7764", dob: "2016-09-14", sex: "M", allergies: [], conditions: [], meds: [], insurer: "Falcon Care" },
  { id: "p7", mrn: "NB-10007", name: "Grace Santos", phone: "6043 8821", dob: "1990-04-03", sex: "F", allergies: [], conditions: ["Hypothyroidism"], meds: [], insurer: "Falcon Care" },
  { id: "p8", mrn: "NB-10008", name: "Khalid Mahmoud", phone: "9890 1157", dob: "1971-12-19", sex: "M", allergies: [], conditions: ["High cholesterol"], meds: ["ator"], insurer: "Crescent Health" },
  { id: "p9", mrn: "NB-10009", name: "Aisha Karim", phone: "5521 6630", dob: "1999-08-30", sex: "F", allergies: ["Sulfa"], conditions: [], meds: [], insurer: null },
  { id: "p10", mrn: "NB-10010", name: "Hamad Saleh", phone: "9944 0328", dob: "1965-02-11", sex: "M", allergies: [], conditions: ["Type 2 diabetes"], meds: ["met"], insurer: "Falcon Care" },
  { id: "p11", mrn: "NB-10011", name: "Salma Nasser", phone: "9933 4512", dob: "1968-06-07", sex: "F", allergies: [], conditions: ["Hypertension"], meds: ["aml"], insurer: "Crescent Health" },
  { id: "p12", mrn: "NB-10012", name: "Leila Farouk", phone: "6012 9937", dob: "1984-10-21", sex: "F", allergies: [], conditions: [], meds: [], insurer: "Falcon Care" },
  { id: "p13", mrn: "NB-10013", name: "Bilal Qureshi", phone: "5098 2216", dob: "1977-03-30", sex: "M", allergies: [], conditions: [], meds: [], insurer: null },
];

const STOCK: Record<string, number> = {
  para: 140, parasyr: 24, ibu: 60, asp: 45, amox: 8, azi: 18, cet: 52,
  ome: 30, met: 75, aml: 40, ator: 22, war: 14, salb: 5, ors: 0,
};

/** One clinic morning, timed relative to `now` so waits look live. */
export function seed(now = Date.now()): State {
  const ago = (m: number) => now - m * MIN;
  const slot = (m: number) => Math.round((now + m * MIN) / (5 * MIN)) * 5 * MIN;
  const daysAgo = (d: number) => now - d * 1440 * MIN;
  const past = (id: string, patientId: string, doctorId: string, d: number, reason: string) => {
    const t = daysAgo(d);
    return { id, patientId, doctorId, token: 0, reason, checkedInAt: t, calledAt: t + 9 * MIN, finishedAt: t + 24 * MIN, status: "done" as const, dispensedAt: t + 30 * MIN, paidAt: t + 32 * MIN, payment: "card" as const };
  };

  const visits = [
    newVisit({ ...past("h1", "p2", "d1", 32, "INR check"), note: "AF on warfarin. INR 2.4, in range. Continue current dose; recheck in 3 months.", diagnoses: [{ code: "I48.9", label: "Atrial fibrillation" }] }),
    newVisit({ ...past("h2", "p1", "d3", 91, "Diabetes review"), note: "HbA1c above target. Diet reviewed; continue metformin 500 mg twice daily. Repeat HbA1c in 3 months.", diagnoses: [{ code: "E11.9", label: "Type 2 diabetes mellitus" }], labs: [{ id: "l-h2", testId: "a1c", orderedAt: daysAgo(91), value: 7.8, resultedAt: daysAgo(91) }] }),
    newVisit({ ...past("h3", "p8", "d1", 120, "Cholesterol"), note: "LDL high. Started atorvastatin 20 mg at night. Lifestyle advice given.", diagnoses: [{ code: "E78.0", label: "Pure hypercholesterolaemia" }], labs: [{ id: "l-h3", testId: "ldl", orderedAt: daysAgo(120), value: 178, resultedAt: daysAgo(120) }], rx: [{ id: "r-h3", drugId: "ator", dose: "1 tablet", frequency: "At night", days: 30 }] }),
    newVisit({ ...past("h4", "p3", "d2", 60, "Wheeze"), note: "Mild asthma flare after a cold. Inhaler technique reviewed with mother.", diagnoses: [{ code: "J45.9", label: "Asthma" }], rx: [{ id: "r-h4", drugId: "salb", dose: "2 puffs", frequency: "As needed", days: 30 }] }),
    newVisit({ ...past("h5", "p5", "d3", 45, "Headache"), note: "Migraine without aura. NSAID allergy, so paracetamol at onset. Headache diary started.", diagnoses: [{ code: "G43.9", label: "Migraine" }] }),
    newVisit({ ...past("h6", "p10", "d3", 104, "Diabetes review"), note: "HbA1c 8.1, above target. Metformin continued; dietitian referral. Review in 3 months with HbA1c.", diagnoses: [{ code: "E11.9", label: "Type 2 diabetes mellitus" }], labs: [{ id: "l-h6", testId: "a1c", orderedAt: daysAgo(104), value: 8.1, resultedAt: daysAgo(104) }] }),
    newVisit({ ...past("h7", "p11", "d1", 85, "Blood pressure"), vitals: { bp: "148/94" }, note: "BP 148/94 on two readings. Started amlodipine 5 mg once daily. Review in 3 months.", diagnoses: [{ code: "I10", label: "Essential hypertension" }], rx: [{ id: "r-h7", drugId: "aml", dose: "1 tablet", frequency: "Once daily", days: 30 }] }),

    newVisit({ id: "v1", patientId: "p4", doctorId: "d1", token: 1, reason: "Sore throat", checkedInAt: ago(96), calledAt: ago(88), finishedAt: ago(76), status: "done", vitals: { temp: "37.9", bp: "122/78", pulse: "84", spo2: "98" }, note: "S: Sore throat and runny nose for 2 days.\nO: Throat mildly red, no exudate. Chest clear.\nA: Viral upper respiratory infection.\nP: Paracetamol, fluids, rest. Return if not improving in 5 days.", diagnoses: [{ code: "J06.9", label: "Acute upper respiratory infection" }], rx: [{ id: "r1", drugId: "para", dose: "1 tablet", frequency: "Every 6 hours as needed", days: 5 }], dispensedAt: ago(70), paidAt: ago(68), payment: "cash" }),
    newVisit({ id: "v2", patientId: "p7", doctorId: "d3", token: 2, reason: "Tiredness", checkedInAt: ago(82), calledAt: ago(71), finishedAt: ago(58), status: "done", vitals: { bp: "118/74", pulse: "62", weight: "64" }, note: "S: Tired and cold for 2 months. Known hypothyroidism, stopped levothyroxine 6 weeks ago.\nO: Dry skin, otherwise well.\nA: Hypothyroidism, likely under-treated.\nP: TSH today. Restart treatment once result is back.", diagnoses: [{ code: "E03.9", label: "Hypothyroidism" }], labs: [{ id: "l2", testId: "tsh", orderedAt: ago(66), value: 6.8, resultedAt: ago(31) }] }),
    newVisit({ id: "v3", patientId: "p1", doctorId: "d3", token: 3, reason: "Diabetes follow-up", checkedInAt: ago(64), calledAt: ago(14), status: "with-doctor", vitals: { bp: "138/86", weight: "78" }, labs: [{ id: "l3a", testId: "a1c", orderedAt: ago(10), value: null, resultedAt: null }, { id: "l3b", testId: "glu", orderedAt: ago(10), value: null, resultedAt: null }] }),
    newVisit({ id: "v4", patientId: "p8", doctorId: "d1", token: 4, reason: "Cholesterol review", checkedInAt: ago(50), calledAt: ago(40), finishedAt: ago(24), status: "done", vitals: { bp: "128/82", pulse: "70" }, note: "S: Review on atorvastatin. Taking it most nights.\nO: Well.\nA: Cholesterol improving, not yet at target.\nP: Continue atorvastatin 20 mg. Recheck LDL in 3 months.", diagnoses: [{ code: "E78.0", label: "Pure hypercholesterolaemia" }], labs: [{ id: "l4", testId: "ldl", orderedAt: ago(38), value: 142, resultedAt: ago(29) }], rx: [{ id: "r4", drugId: "ator", dose: "1 tablet", frequency: "At night", days: 30 }] }),
    newVisit({ id: "v5", patientId: "p3", doctorId: "d2", token: 5, reason: "Cough and wheeze", checkedInAt: ago(42), calledAt: ago(9), status: "with-doctor", vitals: { temp: "37.4", spo2: "96", pulse: "112" } }),
    newVisit({ id: "v6", patientId: "p2", doctorId: "d1", token: 6, reason: "Knee pain", checkedInAt: ago(27) }),
    newVisit({ id: "v7", patientId: "p6", doctorId: "d2", token: 7, reason: "Fever", checkedInAt: ago(19) }),
    newVisit({ id: "v8", patientId: "p5", doctorId: "d3", token: 8, reason: "Headache", checkedInAt: ago(7) }),
  ];

  const appointments: Appointment[] = [
    { id: "a1", patientId: "p1", doctorId: "d3", at: slot(-65), reason: "Diabetes follow-up", status: "arrived", visitId: "v3" },
    { id: "a2", patientId: "p8", doctorId: "d1", at: slot(-50), reason: "Cholesterol review", status: "arrived", visitId: "v4" },
    { id: "a3", patientId: "p9", doctorId: "d1", at: slot(-20), reason: "Skin rash", status: "booked" },
    { id: "a4", patientId: "p12", doctorId: "d3", at: slot(25), reason: "Annual check-up", status: "booked" },
    { id: "a5", patientId: "p13", doctorId: "d1", at: slot(50), reason: "Back pain", status: "booked" },
  ];

  return {
    day: dayKey(now),
    patients: structuredClone(PATIENTS),
    visits,
    appointments,
    reminders: {},
    stock: { ...STOCK },
    nextToken: 9,
    lastCall: null,
  };
}
