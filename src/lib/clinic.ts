import { DOCTORS, DRUGS, INTERACTIONS, LAB_TESTS, RECALLS } from "@/data/catalog";
import { PLANS } from "@/data/plans";
import type { Approval, Category, Clause, Patient, Recall, Rx, Visit, Vitals } from "./types";

export const MIN = 60_000;
export const DAY = 1440 * MIN;
export const dayKey = (t: number) => new Date(t).toDateString();
export const isToday = (t: number, now = Date.now()) => dayKey(t) === dayKey(now);
export const token = (n: number) => String(n).padStart(3, "0");
export const minutes = (from: number, to = Date.now()) => Math.max(0, Math.round((to - from) / MIN));
export const clock = (t: number) =>
  new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const date = (t: number) =>
  new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const uid = () => Math.random().toString(36).slice(2, 10);

export const doctor = (id: string) => DOCTORS.find((d) => d.id === id)!;
export const test = (id: string) => LAB_TESTS.find((t) => t.id === id)!;
export const drug = (id: string) => DRUGS.find((d) => d.id === id)!;

export function age(dob: string, now = Date.now()) {
  const d = new Date(dob);
  const n = new Date(now);
  const birthdayPassed =
    n.getMonth() > d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() >= d.getDate());
  return n.getFullYear() - d.getFullYear() - (birthdayPassed ? 0 : 1);
}

export const describe = (p: Patient) => `${age(p.dob)} y · ${p.sex === "F" ? "Female" : "Male"}`;

export function newVisit(v: Pick<Visit, "id" | "patientId" | "doctorId" | "token" | "reason" | "checkedInAt"> & Partial<Visit>): Visit {
  return {
    status: "waiting",
    calledAt: null,
    finishedAt: null,
    vitals: {},
    note: "",
    diagnoses: [],
    labs: [],
    rx: [],
    dispensedAt: null,
    paidAt: null,
    payment: null,
    ...v,
  };
}

export function labFlag(testId: string, value: number): "low" | "high" | null {
  const t = test(testId);
  return value < t.low ? "low" : value > t.high ? "high" : null;
}

/** Vitals outside the usual adult range, keyed by field. */
export function vitalFlags(v: Vitals): Partial<Record<keyof Vitals, true>> {
  const n = (s?: string) => (s ? parseFloat(s) : NaN);
  const [sys, dia] = (v.bp ?? "").split("/").map(Number);
  return {
    ...(sys >= 140 || dia >= 90 ? { bp: true } : {}),
    ...(n(v.pulse) > 100 || n(v.pulse) < 50 ? { pulse: true } : {}),
    ...(n(v.temp) >= 38 ? { temp: true } : {}),
    ...(n(v.spo2) < 94 ? { spo2: true } : {}),
  };
}

export type Alert = { level: "allergy" | "major" | "moderate"; title: string; detail: string };
const RANK = { allergy: 0, major: 1, moderate: 2 };

/** Deterministic safety checks: allergies and known interactions, including long-term medicines. */
export function safetyAlerts(p: Patient, rx: Rx[]): Alert[] {
  const prescribed = rx.map((r) => r.drugId);
  const alerts: Alert[] = [];

  for (const id of new Set(prescribed)) {
    const d = drug(id);
    const keys = [d.name.toLowerCase(), ...d.classes];
    const allergy = p.allergies.find((a) => keys.some((k) => a.toLowerCase().includes(k)));
    if (allergy)
      alerts.push({ level: "allergy", title: `${d.name}: patient is allergic to ${allergy}`, detail: "Remove it and choose an alternative." });
  }

  const all = new Set([...prescribed, ...p.meds]);
  for (const { pair, level, detail } of INTERACTIONS) {
    if (!pair.every((id) => all.has(id)) || !pair.some((id) => prescribed.includes(id))) continue;
    const longTerm = pair.find((id) => p.meds.includes(id) && !prescribed.includes(id));
    alerts.push({
      level,
      title: `${drug(pair[0]).name} + ${drug(pair[1]).name}`,
      detail: longTerm ? `${detail} ${drug(longTerm).name} is a long-term medicine.` : detail,
    });
  }

  return alerts.sort((a, b) => RANK[a.level] - RANK[b.level]);
}

export type Cover = {
  status: "cash" | "covered" | "approval" | "approved" | "declined" | "excluded";
  insurerPays: number;
  patientPays: number;
  note: string;
  clause?: Clause;
};

type Billable = { amount: number; category: Category; tags?: string[]; indication?: string; approval?: Approval };

export const planFor = (p: Patient) => PLANS.find((x) => x.insurer === p.insurer);

/** Every ICD-10 code ever recorded for the patient, including the visit in progress. */
export const diagnosedCodes = (visits: Visit[], patientId: string) =>
  visits.filter((v) => v.patientId === patientId).flatMap((v) => v.diagnoses.map((d) => d.code));

/**
 * The insurer's answer for one line: exclusions first (a related diagnosis on file can lift one),
 * then prior approval, then the co-payment. Each answer cites the clause it rests on.
 */
export function cover(p: Patient, codes: string[], item: Billable): Cover {
  const plan = planFor(p);
  if (!plan) return { status: "cash", insurerPays: 0, patientPays: item.amount, note: "Cash patient" };
  const clause = (ref: string) => plan.clauses.find((c) => c.ref === ref);
  const tags = item.tags ?? [];
  const benefit = plan.benefits[item.category];
  let basis = clause(benefit.clause);
  let waived = false;

  for (const ex of plan.exclusions) {
    if (!tags.includes(ex.tag)) continue;
    const onFile = item.indication && codes.some((c) => c.startsWith(item.indication!));
    if (onFile && ex.waiverClause) {
      basis = clause(ex.waiverClause);
      waived = true;
      continue;
    }
    const c = clause(ex.clause);
    return { status: "excluded", insurerPays: 0, patientPays: item.amount, note: `Not covered: ${c?.title.toLowerCase()}`, clause: c };
  }

  const patientPays = Math.round(item.amount * benefit.copay);
  const split = { insurerPays: item.amount - patientPays, patientPays };
  const copay = benefit.copay ? `${Math.round(benefit.copay * 100)}% co-pay` : "Covered in full";

  if (benefit.approval && tags.includes(benefit.approval.tag)) {
    const c = clause(benefit.approval.clause);
    if (item.approval === "declined")
      return { status: "declined", insurerPays: 0, patientPays: item.amount, note: `Declined by ${plan.insurer}`, clause: c };
    if (item.approval === "approved") return { status: "approved", ...split, note: `Approved by ${plan.insurer} · ${copay}`, clause: c };
    return { status: "approval", ...split, note: `${c?.title} need ${plan.insurer} approval`, clause: c };
  }

  return { status: "covered", ...split, note: waived ? "Covered: related diagnosis on file" : copay, clause: basis };
}

export type InvoiceLine = { key: string; label: string; amount: number; cover: Cover; approvalFor?: { kind: "lab" | "rx"; id: string } };

/** The visit's bill, line by line, as the patient's plan answers it. */
export function invoice(v: Visit, p: Patient, visits: Visit[]) {
  const codes = diagnosedCodes(visits, p.id);
  const doc = doctor(v.doctorId);
  const lines: InvoiceLine[] = [
    { key: "consult", label: `Consultation · ${doc.specialty}`, amount: doc.fee, cover: cover(p, codes, { amount: doc.fee, category: "consultation" }) },
    ...v.labs.map((l) => {
      const t = test(l.testId);
      return { key: l.id, label: t.name, amount: t.price, approvalFor: { kind: "lab" as const, id: l.id }, cover: cover(p, codes, { amount: t.price, category: "lab", tags: t.tags, indication: t.indication, approval: l.approval }) };
    }),
    ...v.rx.map((r) => {
      const d = drug(r.drugId);
      return { key: r.id, label: `${d.name} ${d.form}`, amount: d.price, approvalFor: { kind: "rx" as const, id: r.id }, cover: cover(p, codes, { amount: d.price, category: "pharmacy", tags: d.tags, approval: r.approval }) };
    }),
  ];
  const sum = (f: (l: InvoiceLine) => number) => lines.reduce((n, l) => n + f(l), 0);
  return {
    lines,
    plan: planFor(p),
    total: sum((l) => l.amount),
    insurerPays: sum((l) => l.cover.insurerPays),
    patientPays: sum((l) => l.cover.patientPays),
    pending: lines.filter((l) => l.cover.status === "approval").length,
  };
}

export type Due = { patientId: string; recall: Recall; lastAt: number; dueAt: number };

/** Patients whose recorded diagnoses say they should be back within `withinDays`, most overdue first. */
export function dueBack(visits: Visit[], now = Date.now(), withinDays = 7): Due[] {
  const last = new Map<string, Due>();
  for (const v of visits) {
    if (v.status !== "done") continue;
    for (const recall of RECALLS) {
      if (!v.diagnoses.some((d) => d.code === recall.code)) continue;
      const key = `${v.patientId}:${recall.code}`;
      const at = v.finishedAt ?? v.checkedInAt;
      if ((last.get(key)?.lastAt ?? 0) < at) last.set(key, { patientId: v.patientId, recall, lastAt: at, dueAt: at + recall.days * DAY });
    }
  }
  return [...last.values()].filter((d) => d.dueAt <= now + withinDays * DAY).sort((a, b) => a.dueAt - b.dueAt);
}

export const STAGES = ["Check-in", "Doctor", "Lab", "Pharmacy", "Paid"] as const;
export type StageState = "done" | "current" | "pending" | "skip";

/** Where a visit stands on each stop of its journey. Lab, pharmacy and billing run in parallel. */
export function stages(v: Visit): StageState[] {
  const seen = v.status !== "waiting";
  const done = v.status === "done";
  return [
    seen ? "done" : "current",
    done ? "done" : seen ? "current" : "pending",
    !v.labs.length ? "skip" : v.labs.every((l) => l.value !== null) ? "done" : "current",
    !v.rx.length ? "skip" : v.dispensedAt ? "done" : done ? "current" : "pending",
    v.paidAt ? "done" : done ? "current" : "pending",
  ];
}

export function avgConsult(visits: Visit[], doctorId: string) {
  const mins = visits
    .filter((v) => v.doctorId === doctorId && v.calledAt && v.finishedAt)
    .map((v) => (v.finishedAt! - v.calledAt!) / MIN);
  return mins.length ? Math.round(mins.reduce((a, b) => a + b) / mins.length) : 12;
}

// ponytail: patients ahead × average consult; ignores how long the current consult has already run.
export function expectedWait(today: Visit[], doctorId: string) {
  const ahead = today.filter((v) => v.doctorId === doctorId && v.status !== "done").length;
  return ahead * avgConsult(today, doctorId);
}
