import type { Plan } from "@/lib/types";

// Two fictional insurers. Every coverage answer in the app cites one of these clauses.
export const PLANS: Plan[] = [
  {
    insurer: "Crescent Health",
    name: "Silver",
    benefits: {
      consultation: { copay: 0.1, clause: "3.1" },
      lab: { copay: 0, clause: "3.2", approval: { tag: "specialised", clause: "3.2.1" } },
      pharmacy: { copay: 0.2, clause: "3.3" },
    },
    exclusions: [],
    clauses: [
      { ref: "3.1", title: "Outpatient consultations", text: "Consultations with network doctors are covered, subject to a 10% co-payment by the member." },
      { ref: "3.2", title: "Laboratory tests", text: "Laboratory tests ordered by the treating doctor are covered in full." },
      { ref: "3.2.1", title: "Specialised tests", text: "Specialised tests, including thyroid function and vitamin levels, need the insurer's prior approval before they are performed." },
      { ref: "3.3", title: "Prescribed medicines", text: "Prescribed medicines are covered, subject to a 20% co-payment by the member." },
    ],
  },
  {
    insurer: "Falcon Care",
    name: "Essential",
    benefits: {
      consultation: { copay: 0.2, clause: "3.1" },
      lab: { copay: 0, clause: "3.2" },
      pharmacy: { copay: 0.2, clause: "3.3", approval: { tag: "antibiotic", clause: "3.3.2" } },
    },
    exclusions: [
      { tag: "screening", clause: "7.1", waiverClause: "5.1" },
      { tag: "otc", clause: "7.3" },
    ],
    clauses: [
      { ref: "3.1", title: "Outpatient consultations", text: "Consultations with network doctors are covered, subject to a 20% co-payment by the member." },
      { ref: "3.2", title: "Laboratory tests", text: "Laboratory tests ordered by the treating doctor are covered in full." },
      { ref: "3.3", title: "Prescribed medicines", text: "Prescribed medicines are covered, subject to a 20% co-payment by the member." },
      { ref: "3.3.2", title: "Antibiotics", text: "Antibiotics need the insurer's prior approval, supported by the doctor's diagnosis." },
      { ref: "5.1", title: "Monitoring a diagnosed condition", text: "Tests that monitor a condition already diagnosed and recorded on the member's file are covered, notwithstanding clause 7.1." },
      { ref: "7.1", title: "Screening without a related diagnosis", text: "Screening tests performed without a related diagnosis on the member's file are excluded." },
      { ref: "7.3", title: "Over-the-counter medicines", text: "Medicines available without a prescription are excluded, even when a doctor prescribes them." },
    ],
  },
];

export const INSURERS = PLANS.map((p) => p.insurer);
