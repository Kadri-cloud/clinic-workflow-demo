"use client";

import { useState } from "react";
import { CheckCircle2, FlaskConical } from "lucide-react";
import { clock, describe, doctor, invoice, isToday, labFlag, minutes, test } from "@/lib/clinic";
import { editVisit, useClinic } from "@/lib/store";
import type { LabOrder, Visit } from "@/lib/types";
import { Button, Card, CoverPill, Empty, PageHead, Pill, Result, Token, cx, field, useNow } from "@/components/ui";

export default function LabPage() {
  const s = useClinic();
  const now = useNow();
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));
  const open = (v: Visit) => v.labs.filter((l) => l.value === null);
  const pending = today.filter((v) => open(v).length).sort((a, b) => open(a)[0].orderedAt - open(b)[0].orderedAt);
  const count = pending.reduce((n, v) => n + open(v).length, 0);
  const released = today
    .flatMap((v) => v.labs.filter((l) => l.value !== null).map((l) => ({ v, l })))
    .sort((a, b) => b.l.resultedAt! - a.l.resultedAt!);

  return (
    <>
      <PageHead title="Lab" sub={count ? `${count} ${count === 1 ? "test" : "tests"} to run` : "All results released"} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid gap-4">
          {pending.length ? (
            pending.map((v) => <Worklist key={v.id} v={v} orders={open(v)} now={now} />)
          ) : (
            <Card>
              <Empty icon={FlaskConical} title="No tests waiting">
                Orders appear here the moment a doctor places them.
              </Empty>
            </Card>
          )}
        </div>
        <Card title="Released today" icon={CheckCircle2}>
          {released.length ? (
            <ul className="divide-y divide-line">
              {released.map(({ v, l }) => (
                <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Token n={v.token} tone="muted" size="sm" />
                  <div className="min-w-0 flex-1">
                    <Result testId={l.testId} value={l.value} />
                  </div>
                  <span className="font-mono text-[11px] text-faint">{clock(l.resultedAt!)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-[13px] text-muted">Nothing released yet today.</p>
          )}
        </Card>
      </div>
    </>
  );
}

function Worklist({ v, orders, now }: { v: Visit; orders: LabOrder[]; now: number }) {
  const s = useClinic();
  const p = s.patients.find((x) => x.id === v.patientId)!;
  const [values, setValues] = useState<Record<string, string>>({});
  const covers = Object.fromEntries(invoice(v, p, s.visits).lines.map((l) => [l.key, l.cover]));

  function release(order: LabOrder) {
    const value = parseFloat(values[order.id]);
    if (Number.isNaN(value)) return;
    editVisit(v.id, (x) => {
      const o = x.labs.find((l) => l.id === order.id)!;
      o.value = value;
      o.resultedAt = Date.now();
    });
  }

  return (
    <Card>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Token n={v.token} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{p.name}</p>
          <p className="truncate text-xs text-muted">
            {describe(p)} · {p.mrn} · for {doctor(v.doctorId).name}
          </p>
        </div>
        <span className="font-mono text-xs text-muted">{minutes(orders[0].orderedAt, now)} min ago</span>
      </header>
      <ul className="divide-y divide-line">
        {orders.map((o) => {
          const t = test(o.testId);
          const raw = values[o.id] ?? "";
          const n = parseFloat(raw);
          const flag = Number.isNaN(n) ? null : labFlag(t.id, n);
          return (
            <li key={o.id} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_10rem_3.5rem_auto]">
              <div>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                  {t.name}
                  <CoverPill cover={covers[o.id]} />
                </p>
                <p className="text-xs text-muted">
                  Normal {t.low}–{t.high} {t.unit}
                </p>
              </div>
              <span className="relative">
                <input
                  value={raw}
                  onChange={(e) => setValues({ ...values, [o.id]: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && release(o)}
                  inputMode="decimal"
                  placeholder="Result"
                  aria-label={`${t.name} result`}
                  className={cx(field, "pr-16 font-mono", flag && "border-danger text-danger")}
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-faint">{t.unit}</span>
              </span>
              <span>{flag && <Pill tone="danger">{flag === "high" ? "High" : "Low"}</Pill>}</span>
              <Button variant="primary" size="sm" disabled={Number.isNaN(n)} onClick={() => release(o)}>
                Release
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
