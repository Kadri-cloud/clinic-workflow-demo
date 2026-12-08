export type Doctor = { id: string; name: string; specialty: string; room: number; fee: number };
export type LabTest = {
  id: string;
  name: string;
  unit: string;
  low: number;
  high: number;
  price: number;
  /** Insurance tags, e.g. "screening", "specialised". */
  tags?: string[];
  /** ICD-10 prefix that makes this test monitoring rather than screening, e.g. "E11" for HbA1c. */
  indication?: string;
};
export type Drug = {
  id: string;
  name: string;
  form: string;
  /** Allergy classes besides the drug's own name, e.g. "penicillin". */
  classes: string[];
  /** Insurance tags, e.g. "antibiotic", "otc". */
  tags?: string[];
  price: number;
  reorder: number;
  dose: string;
  frequency: string;
  days: number;
};
export type Interaction = { pair: [string, string]; level: "major" | "moderate"; detail: string };
export type Diagnosis = { code: string; label: string };
export type Recall = { code: string; what: string; whatAr: string; days: number };

export type Category = "consultation" | "lab" | "pharmacy";
export type Clause = { ref: string; title: string; text: string };
export type Plan = {
  insurer: string;
  name: string;
  benefits: Record<Category, { copay: number; clause: string; approval?: { tag: string; clause: string } }>;
  /** A related diagnosis on file lifts the exclusion when the item has an `indication`. */
  exclusions: { tag: string; clause: string; waiverClause?: string }[];
  clauses: Clause[];
};
export type Approval = "approved" | "declined";

export type Patient = {
  id: string;
  mrn: string;
  name: string;
  phone: string;
  dob: string;
  sex: "F" | "M";
  allergies: string[];
  conditions: string[];
  /** Long-term medicines (drug ids), checked against every new prescription. */
  meds: string[];
  insurer: string | null;
};

export type Vitals = { bp?: string; pulse?: string; temp?: string; spo2?: string; weight?: string };
export type LabOrder = { id: string; testId: string; orderedAt: number; value: number | null; resultedAt: number | null; approval?: Approval };
export type Rx = { id: string; drugId: string; dose: string; frequency: string; days: number; approval?: Approval };

export type Visit = {
  id: string;
  patientId: string;
  doctorId: string;
  token: number;
  reason: string;
  status: "waiting" | "with-doctor" | "done";
  checkedInAt: number;
  calledAt: number | null;
  finishedAt: number | null;
  vitals: Vitals;
  note: string;
  diagnoses: Diagnosis[];
  labs: LabOrder[];
  rx: Rx[];
  dispensedAt: number | null;
  paidAt: number | null;
  payment: "cash" | "card" | null;
};

export type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  at: number;
  reason: string;
  status: "booked" | "arrived" | "no-show";
  visitId?: string;
};

export type State = {
  day: string;
  patients: Patient[];
  visits: Visit[];
  appointments: Appointment[];
  /** When a recall reminder was last sent, keyed "patientId:icdCode". */
  reminders: Record<string, number>;
  stock: Record<string, number>;
  nextToken: number;
  lastCall: { visitId: string; at: number } | null;
};
