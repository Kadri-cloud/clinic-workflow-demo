"use client";

import { Boxes, PackageCheck, Pill as PillIcon, ShieldAlert } from "lucide-react";
import { DRUGS } from "@/data/catalog";
import { describe, doctor, drug, invoice, isToday, minutes, safetyAlerts } from "@/lib/clinic";
import { dispense, restock, useClinic } from "@/lib/store";
import type { Visit } from "@/lib/types";
import { Button, Card, CoverPill, Empty, PageHead, Pill, SafetyAlert, Token, cx, useNow, waitTone } from "@/components/ui";

export default function PharmacyPage() {
  const s = useClinic();
  const now = useNow();
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));
  const queue = today.filter((v) => v.status === "done" && v.rx.length && !v.dispensedAt).sort((a, b) => a.finishedAt! - b.finishedAt!);
  const dispensed = today.filter((v) => v.dispensedAt).length;

  return (
    <>
      <PageHead
        title="Pharmacy"
        sub={`${queue.length ? `${queue.length} to dispense` : "Nothing waiting"} · ${dispensed} dispensed today`}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid gap-4">
          {queue.length ? (
            queue.map((v) => <Prescription key={v.id} v={v} now={now} />)
          ) : (
            <Card>
              <Empty icon={PillIcon} title="No prescriptions waiting">
                Prescriptions arrive here as soon as the doctor finishes the visit.
              </Empty>
            </Card>
          )}
        </div>
        <Stock />
      </div>
    </>
  );
}

function Prescription({ v, now }: { v: Visit; now: number }) {
  const s = useClinic();
  const p = s.patients.find((x) => x.id === v.patientId)!;
  const alerts = safetyAlerts(p, v.rx);
  const covers = Object.fromEntries(invoice(v, p, s.visits).lines.map((l) => [l.key, l.cover]));
  const missing = v.rx.filter((r) => (s.stock[r.drugId] ?? 0) < 1).map((r) => drug(r.drugId).name);
  const waited = minutes(v.finishedAt!, now);

  return (
    <Card>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Token n={v.token} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{p.name}</p>
          <p className="truncate text-xs text-muted">
            {describe(p)} · {p.mrn} · from {doctor(v.doctorId).name}
          </p>
        </div>
        <span className={cx("font-mono text-xs", waitTone(waited))}>{waited} min</span>
      </header>
      <div className="grid gap-3 p-4">
        {p.allergies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {p.allergies.map((a) => (
              <Pill key={a} tone="danger">
                <ShieldAlert aria-hidden />
                Allergic to {a}
              </Pill>
            ))}
          </div>
        )}
        {alerts.map((a) => (
          <SafetyAlert key={a.title} alert={a} />
        ))}
        <ul className="divide-y divide-line rounded-lg border border-line">
          {v.rx.map((r) => {
            const d = drug(r.drugId);
            const left = s.stock[r.drugId] ?? 0;
            return (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {d.name} <span className="font-normal text-muted">{d.form}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {r.dose} · {r.frequency.toLowerCase()} · {r.days} days
                  </p>
                </div>
                <CoverPill cover={covers[r.id]} />
                {left < 1 ? (
                  <Pill tone="danger">Out of stock</Pill>
                ) : (
                  <span className={cx("font-mono text-xs", left <= d.reorder ? "text-warning" : "text-muted")}>{left} in stock</span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-danger">{missing.length > 0 && `Restock ${missing.join(", ")} to dispense.`}</p>
          <Button variant="primary" disabled={missing.length > 0} onClick={() => dispense(v.id)}>
            <PackageCheck aria-hidden />
            Dispense
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Stock() {
  const s = useClinic();
  const rows = DRUGS.map((d) => ({ d, left: s.stock[d.id] ?? 0 })).sort((a, b) => a.left / a.d.reorder - b.left / b.d.reorder);
  const low = rows.filter((r) => r.left <= r.d.reorder).length;

  return (
    <Card title="Stock" icon={Boxes} action={low > 0 && <Pill tone="warning">{low} low</Pill>}>
      <ul className="divide-y divide-line">
        {rows.map(({ d, left }) => {
          const out = left < 1;
          const isLow = left <= d.reorder;
          return (
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
              <p className="truncate text-[13px] font-medium">
                {d.name} <span className="font-normal text-muted">{d.form}</span>
              </p>
              <div className="flex items-center gap-2">
                {isLow && (
                  <Button size="sm" variant="ghost" onClick={() => restock(d.id, d.reorder * 3)}>
                    Restock
                  </Button>
                )}
                <span className={cx("w-8 text-right font-mono text-xs", out ? "text-danger" : isLow ? "text-warning" : "text-muted")}>{left}</span>
              </div>
              <div className="col-span-2 h-1 overflow-hidden rounded-full bg-paper">
                <div
                  className={cx("h-full rounded-full", out ? "bg-danger" : isLow ? "bg-warning" : "bg-primary/60")}
                  style={{ width: `${Math.min(100, (left / (d.reorder * 4)) * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
