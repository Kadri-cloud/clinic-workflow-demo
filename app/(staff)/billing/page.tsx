"use client";

import { useState } from "react";
import { Banknote, Check, CreditCard, Printer, Receipt, Users, X } from "lucide-react";
import { CLINIC_NAME, money } from "@/config";
import { clock, date, doctor, invoice, isToday, token, type InvoiceLine } from "@/lib/clinic";
import { editVisit, useClinic } from "@/lib/store";
import type { Approval, Patient, Visit } from "@/lib/types";
import { Button, Card, CoverTable, Empty, PageHead, Pill, PrintSheet, Token, cx, useNow } from "@/components/ui";

export default function BillingPage() {
  const s = useClinic();
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));
  const patient = (v: Visit) => s.patients.find((p) => p.id === v.patientId)!;
  const bill = (v: Visit) => invoice(v, patient(v), s.visits);
  const due = today.filter((v) => v.status === "done" && !v.paidAt).sort((a, b) => a.finishedAt! - b.finishedAt!);
  const paid = today.filter((v) => v.paidAt).sort((a, b) => b.paidAt! - a.paidAt!);
  const selected = today.find((v) => v.id === picked) ?? due[0];
  const collected = paid.reduce((n, v) => n + bill(v).patientPays, 0);

  const row = (v: Visit) => {
    const inv = bill(v);
    return (
      <li key={v.id}>
        <button
          onClick={() => setPicked(v.id)}
          aria-current={selected?.id === v.id}
          className={cx("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", selected?.id === v.id ? "bg-wash" : "hover:bg-paper")}
        >
          <Token n={v.token} tone={v.paidAt ? "muted" : "ink"} />
          <span className="min-w-0 flex-1">
            <span className={cx("block truncate font-medium", !!v.paidAt && "text-muted")}>{patient(v).name}</span>
            <span className="block truncate text-xs text-muted">
              {v.paidAt ? `Paid by ${v.payment} · ${clock(v.paidAt)}` : (inv.plan?.insurer ?? "Cash")}
            </span>
          </span>
          {!v.paidAt && inv.pending > 0 && <Pill tone="warning">Approval</Pill>}
          <span className={cx("font-mono text-[13px]", !!v.paidAt && "text-muted")}>{money(inv.patientPays)}</span>
        </button>
      </li>
    );
  };

  return (
    <>
      <PageHead title="Billing" sub={`${due.length} to collect · ${money(collected)} collected today`} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card title="Patients" icon={Users}>
          {[
            { title: "To collect", items: due },
            { title: "Paid", items: paid },
          ].map(
            (g) =>
              g.items.length > 0 && (
                <div key={g.title}>
                  <h3 className="flex items-center gap-2 border-b border-line bg-paper px-4 py-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                    {g.title}
                    <span className="font-mono">{g.items.length}</span>
                  </h3>
                  <ul className="divide-y divide-line">{g.items.map(row)}</ul>
                </div>
              ),
          )}
          {!due.length && !paid.length && <p className="p-4 text-[13px] text-muted">No finished visits yet today.</p>}
        </Card>
        {selected ? (
          <Invoice key={selected.id} v={selected} p={patient(selected)} visits={s.visits} onPaid={() => setPicked(selected.id)} />
        ) : (
          <Card>
            <Empty icon={Receipt} title="No bills waiting">
              Each bill builds itself from the visit as soon as the doctor finishes.
            </Empty>
          </Card>
        )}
      </div>
    </>
  );
}

function Invoice({ v, p, visits, onPaid }: { v: Visit; p: Patient; visits: Visit[]; onPaid: () => void }) {
  const inv = invoice(v, p, visits);

  function pay(method: "cash" | "card") {
    editVisit(v.id, (x) => {
      x.paidAt = Date.now();
      x.payment = method;
    });
    onPaid(); // keep the receipt on screen for printing
  }

  function decide(line: InvoiceLine, approval: Approval) {
    const target = line.approvalFor!;
    editVisit(v.id, (x) => {
      const list: { id: string; approval?: Approval }[] = target.kind === "lab" ? x.labs : x.rx;
      list.find((i) => i.id === target.id)!.approval = approval;
    });
  }

  const body = (actions: boolean) => (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-muted">{CLINIC_NAME}</p>
          <h2 className="text-lg font-semibold">{v.paidAt ? "Receipt" : "Invoice"}</h2>
          <p className="text-xs text-muted">
            {date(v.finishedAt!)} · Token {token(v.token)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-medium">{p.name}</p>
          <p className="text-xs text-muted">
            {p.mrn} · {inv.plan ? `${inv.plan.insurer} ${inv.plan.name}` : "Cash"}
          </p>
          <p className="text-xs text-muted">{doctor(v.doctorId).name}</p>
        </div>
      </div>
      <CoverTable
        lines={inv.lines}
        showCharge
        action={(l) =>
          actions &&
          l.cover.status === "approval" && (
            <div className="mt-2 flex gap-1.5">
              <Button size="sm" onClick={() => decide(l, "approved")}>
                <Check aria-hidden />
                Approved
              </Button>
              <Button size="sm" variant="ghost" onClick={() => decide(l, "declined")}>
                <X aria-hidden />
                Declined
              </Button>
            </div>
          )
        }
      />
      <dl className="grid gap-1.5 border-t border-line pt-3 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-muted">Total charges</dt>
          <dd className="font-mono tabular-nums">{money(inv.total)}</dd>
        </div>
        {inv.plan && (
          <div className="flex justify-between">
            <dt className="text-muted">{inv.plan.insurer} pays</dt>
            <dd className="font-mono text-muted tabular-nums">− {money(inv.insurerPays)}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between">
          <dt className="font-semibold">Patient pays</dt>
          <dd className="font-mono text-xl font-semibold tabular-nums">{money(inv.patientPays)}</dd>
        </div>
      </dl>
    </div>
  );

  return (
    <Card>
      <div className="p-5 sm:p-6">{body(!v.paidAt)}</div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper px-5 py-4">
        {v.paidAt ? (
          <>
            <Pill tone="primary">
              <Check aria-hidden />
              Paid by {v.payment} at {clock(v.paidAt)}
            </Pill>
            <Button onClick={() => window.print()}>
              <Printer aria-hidden />
              Print receipt
            </Button>
          </>
        ) : (
          <>
            <span className={cx("text-[13px]", inv.pending ? "text-warning" : "text-muted")}>
              {inv.pending
                ? `Record the insurer's answer on ${inv.pending === 1 ? "1 item" : `${inv.pending} items`} before payment`
                : `Collect ${money(inv.patientPays)}`}
            </span>
            <div className="flex gap-2">
              <Button disabled={inv.pending > 0} onClick={() => pay("cash")}>
                <Banknote aria-hidden />
                Paid in cash
              </Button>
              <Button variant="primary" disabled={inv.pending > 0} onClick={() => pay("card")}>
                <CreditCard aria-hidden />
                Paid by card
              </Button>
            </div>
          </>
        )}
      </footer>
      {v.paidAt && (
        <PrintSheet>
          <div className="mx-auto max-w-[120mm] p-6">{body(false)}</div>
        </PrintSheet>
      )}
    </Card>
  );
}
