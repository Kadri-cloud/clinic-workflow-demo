import { describe as group, expect, it } from "vitest";
import { DRUGS, LAB_TESTS } from "@/data/catalog";
import { seed } from "@/data/seed";
import { cover, diagnosedCodes, dueBack, invoice, labFlag, safetyAlerts, stages, vitalFlags } from "./clinic";
import type { Rx } from "./types";

const now = new Date("2026-10-13T11:00:00").getTime();
const s = seed(now);
const patient = (id: string) => s.patients.find((p) => p.id === id)!;
const rx = (drugId: string): Rx => ({ id: drugId, drugId, dose: "1 tablet", frequency: "Once daily", days: 5 });

group("safetyAlerts", () => {
  it("flags a new NSAID against long-term warfarin", () => {
    const [a] = safetyAlerts(patient("p2"), [rx("ibu")]);
    expect(a.level).toBe("major");
    expect(a.detail).toContain("Warfarin is a long-term medicine");
  });

  it("flags penicillin allergy by drug class, ahead of interactions", () => {
    const alerts = safetyAlerts(patient("p1"), [rx("azi"), rx("amox")]);
    expect(alerts.map((a) => a.level)).toEqual(["allergy"]);
  });

  it("matches allergy wording like 'NSAIDs' to aspirin and ibuprofen", () => {
    expect(safetyAlerts(patient("p5"), [rx("asp"), rx("ibu")]).filter((a) => a.level === "allergy")).toHaveLength(2);
  });

  it("stays quiet for a safe prescription", () => {
    expect(safetyAlerts(patient("p2"), [rx("para")])).toEqual([]);
  });

  it("ignores interactions between long-term medicines alone", () => {
    expect(safetyAlerts({ ...patient("p4"), meds: ["war", "asp"] }, [rx("para")])).toEqual([]);
  });
});

it("labFlag reads against the normal range", () => {
  expect(labFlag("a1c", 7.8)).toBe("high");
  expect(labFlag("vitd", 12)).toBe("low");
  expect(labFlag("glu", 90)).toBeNull();
});

it("vitalFlags catches fever, low oxygen and high blood pressure", () => {
  expect(vitalFlags({ temp: "38.4", spo2: "92", bp: "150/85", pulse: "80" })).toEqual({ temp: true, spo2: true, bp: true });
});

group("insurance", () => {
  const codes = (id: string) => diagnosedCodes(s.visits, id);
  const lab = (id: string) => ({ amount: 1000, category: "lab" as const, tags: LAB_TESTS.find((t) => t.id === id)!.tags, indication: LAB_TESTS.find((t) => t.id === id)!.indication });
  const med = (id: string, approval?: "approved" | "declined") => ({ amount: 2500, category: "pharmacy" as const, tags: DRUGS.find((d) => d.id === id)!.tags, approval });

  it("bills line by line in minor units: co-pays per benefit, insurer pays the rest", () => {
    const inv = invoice(s.visits.find((x) => x.id === "v4")!, patient("p8"), s.visits); // Crescent: 10% consult, 0% lab, 20% medicine
    expect([inv.total, inv.patientPays, inv.insurerPays]).toEqual([22000, 2100, 19900]);
    expect(invoice(s.visits.find((x) => x.id === "v1")!, patient("p4"), s.visits).patientPays).toBe(15800); // cash
  });

  it("excludes over-the-counter medicines and cites the clause", () => {
    const c = cover(patient("p6"), codes("p6"), med("cet"));
    expect([c.status, c.patientPays, c.clause?.ref]).toEqual(["excluded", 2500, "7.3"]);
  });

  it("holds antibiotics for approval, then applies the co-pay or the full charge", () => {
    expect(cover(patient("p2"), codes("p2"), med("amox")).status).toBe("approval");
    expect(cover(patient("p2"), codes("p2"), med("amox", "approved")).patientPays).toBe(500);
    expect(cover(patient("p2"), codes("p2"), med("amox", "declined")).patientPays).toBe(2500);
  });

  it("lifts the screening exclusion only when the related diagnosis is on file", () => {
    expect(cover(patient("p2"), codes("p2"), lab("a1c")).status).toBe("excluded");
    const diabetic = cover(patient("p10"), codes("p10"), lab("a1c"));
    expect([diabetic.status, diabetic.insurerPays, diabetic.clause?.ref]).toEqual(["covered", 1000, "5.1"]);
  });

  it("asks for approval on specialised tests under the other plan", () => {
    expect(cover(patient("p1"), codes("p1"), lab("vitd")).clause?.ref).toBe("3.2.1");
  });
});

it("dueBack lists who should be back this week, most overdue first", () => {
  expect(dueBack(s.visits, now).map((d) => d.patientId)).toEqual(["p10", "p2", "p1", "p11"]);
});

it("stages follow the visit through the clinic", () => {
  const byId = (id: string) => s.visits.find((x) => x.id === id)!;
  expect(stages(byId("v6"))).toEqual(["current", "pending", "skip", "skip", "pending"]);
  expect(stages(byId("v3"))).toEqual(["done", "current", "current", "skip", "pending"]);
  expect(stages(byId("v4"))).toEqual(["done", "done", "done", "current", "current"]);
});
