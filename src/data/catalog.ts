import type { Diagnosis, Doctor, Drug, Interaction, LabTest, Recall } from "@/lib/types";

// Demo reference data. Not a clinical reference.

export const DOCTORS: Doctor[] = [
  { id: "d1", name: "Dr. Sara Haddad", specialty: "Family medicine", room: 1, fee: 15000 },
  { id: "d2", name: "Dr. Omar Khalil", specialty: "Paediatrics", room: 2, fee: 18000 },
  { id: "d3", name: "Dr. Lina Mansour", specialty: "Internal medicine", room: 3, fee: 20000 },
];

export const REASONS = ["Fever", "Cough", "Pain", "Follow-up", "Check-up", "Test results"];

export const LAB_TESTS: LabTest[] = [
  { id: "hb", name: "Haemoglobin", unit: "g/dL", low: 12, high: 17.5, price: 3000 },
  { id: "wbc", name: "White cell count", unit: "×10⁹/L", low: 4, high: 11, price: 3000 },
  { id: "glu", name: "Fasting glucose", unit: "mg/dL", low: 70, high: 100, price: 2000 },
  { id: "a1c", name: "HbA1c", unit: "%", low: 4, high: 5.6, price: 6000, tags: ["screening"], indication: "E11" },
  { id: "crp", name: "CRP", unit: "mg/L", low: 0, high: 5, price: 5000 },
  { id: "cre", name: "Creatinine", unit: "mg/dL", low: 0.6, high: 1.3, price: 3000 },
  { id: "tsh", name: "TSH", unit: "mIU/L", low: 0.4, high: 4, price: 7000, tags: ["specialised"] },
  { id: "vitd", name: "Vitamin D", unit: "ng/mL", low: 30, high: 100, price: 10000, tags: ["specialised", "screening"], indication: "E55" },
  { id: "ldl", name: "LDL cholesterol", unit: "mg/dL", low: 0, high: 130, price: 4000 },
];

const tab = { dose: "1 tablet" };
export const DRUGS: Drug[] = [
  { id: "para", name: "Paracetamol", form: "500 mg tablets", classes: [], price: 800, reorder: 30, ...tab, frequency: "Every 6 hours as needed", days: 5 },
  { id: "parasyr", name: "Paracetamol", form: "120 mg/5 mL syrup", classes: [], price: 900, reorder: 10, dose: "5 mL", frequency: "Every 6 hours as needed", days: 3 },
  { id: "ibu", name: "Ibuprofen", form: "400 mg tablets", classes: ["nsaid"], price: 1200, reorder: 20, ...tab, frequency: "Three times daily", days: 5 },
  { id: "asp", name: "Aspirin", form: "81 mg tablets", classes: ["nsaid"], price: 700, reorder: 20, ...tab, frequency: "Once daily", days: 30 },
  { id: "amox", name: "Amoxicillin", form: "500 mg capsules", classes: ["penicillin"], tags: ["antibiotic"], price: 2500, reorder: 20, dose: "1 capsule", frequency: "Three times daily", days: 7 },
  { id: "azi", name: "Azithromycin", form: "250 mg tablets", classes: ["macrolide"], tags: ["antibiotic"], price: 3500, reorder: 10, ...tab, frequency: "Once daily", days: 5 },
  { id: "cet", name: "Cetirizine", form: "10 mg tablets", classes: [], tags: ["otc"], price: 1000, reorder: 15, ...tab, frequency: "At night", days: 7 },
  { id: "ome", name: "Omeprazole", form: "20 mg capsules", classes: [], price: 2000, reorder: 15, dose: "1 capsule", frequency: "Once daily", days: 14 },
  { id: "met", name: "Metformin", form: "500 mg tablets", classes: [], price: 1500, reorder: 20, ...tab, frequency: "Twice daily", days: 30 },
  { id: "aml", name: "Amlodipine", form: "5 mg tablets", classes: [], price: 1800, reorder: 15, ...tab, frequency: "Once daily", days: 30 },
  { id: "ator", name: "Atorvastatin", form: "20 mg tablets", classes: [], price: 3000, reorder: 15, ...tab, frequency: "At night", days: 30 },
  { id: "war", name: "Warfarin", form: "5 mg tablets", classes: [], price: 2200, reorder: 10, ...tab, frequency: "Once daily", days: 30 },
  { id: "salb", name: "Salbutamol", form: "100 mcg inhaler", classes: [], price: 2800, reorder: 8, dose: "2 puffs", frequency: "As needed", days: 30 },
  { id: "ors", name: "Oral rehydration salts", form: "sachets", classes: [], tags: ["otc"], price: 600, reorder: 10, dose: "1 sachet", frequency: "After each loose stool", days: 3 },
];

export const FREQUENCIES = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Every 6 hours as needed",
  "At night",
  "As needed",
  "After each loose stool",
];

export const INTERACTIONS: Interaction[] = [
  { pair: ["war", "ibu"], level: "major", detail: "Raises bleeding risk. Prefer paracetamol for pain." },
  { pair: ["war", "asp"], level: "major", detail: "Raises bleeding risk. Avoid unless deliberately combined." },
  { pair: ["war", "azi"], level: "moderate", detail: "Can raise INR. Recheck INR within a week." },
  { pair: ["ibu", "asp"], level: "moderate", detail: "Ibuprofen can blunt aspirin's protective effect and adds stomach-bleeding risk." },
];

export const ICD10: Diagnosis[] = [
  { code: "J06.9", label: "Acute upper respiratory infection" },
  { code: "J02.9", label: "Acute pharyngitis" },
  { code: "J20.9", label: "Acute bronchitis" },
  { code: "J45.9", label: "Asthma" },
  { code: "J30.4", label: "Allergic rhinitis" },
  { code: "H66.9", label: "Otitis media" },
  { code: "B34.9", label: "Viral infection" },
  { code: "R50.9", label: "Fever" },
  { code: "R51", label: "Headache" },
  { code: "G43.9", label: "Migraine" },
  { code: "E11.9", label: "Type 2 diabetes mellitus" },
  { code: "I10", label: "Essential hypertension" },
  { code: "I48.9", label: "Atrial fibrillation" },
  { code: "E78.0", label: "Pure hypercholesterolaemia" },
  { code: "E03.9", label: "Hypothyroidism" },
  { code: "E55.9", label: "Vitamin D deficiency" },
  { code: "D50.9", label: "Iron deficiency anaemia" },
  { code: "K21.9", label: "Gastro-oesophageal reflux disease" },
  { code: "K29.7", label: "Gastritis" },
  { code: "A09", label: "Infectious gastroenteritis" },
  { code: "N39.0", label: "Urinary tract infection" },
  { code: "M54.5", label: "Low back pain" },
  { code: "M25.56", label: "Knee pain" },
  { code: "L30.9", label: "Dermatitis" },
  { code: "Z00.0", label: "General medical examination" },
];

/** Diagnoses that bring a patient back, and how often. Drives the front desk's "Due back" list. */
export const RECALLS: Recall[] = [
  { code: "E11.9", what: "Diabetes review with HbA1c", whatAr: "مراجعة السكري وفحص السكر التراكمي", days: 90 },
  { code: "E78.0", what: "Cholesterol review", whatAr: "مراجعة الكوليسترول", days: 90 },
  { code: "I10", what: "Blood pressure review", whatAr: "مراجعة ضغط الدم", days: 90 },
  { code: "I48.9", what: "INR check", whatAr: "فحص سيولة الدم", days: 30 },
  { code: "E03.9", what: "Thyroid review with TSH", whatAr: "مراجعة الغدة الدرقية", days: 42 },
  { code: "J45.9", what: "Asthma review", whatAr: "مراجعة الربو", days: 180 },
];
