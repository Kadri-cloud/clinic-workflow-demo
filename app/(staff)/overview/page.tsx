"use client";

import Link from "next/link";
import { AlertTriangle, BarChart3, Bell, ChevronRight, ClipboardList, Stethoscope } from "lucide-react";
import { money } from "@/config";
import { DOCTORS, DRUGS } from "@/data/catalog";
import { avgConsult, clock, doctor, invoice, isToday, labFlag, MIN, minutes, test, token } from "@/lib/clinic";
import { useClinic } from "@/lib/store";
import type { Visit } from "@/lib/types";
import { Card, PageHead, Token, cx, useNow } from "@/components/ui";

export default function OverviewPage() {
  const s = useClinic();
  const now = useNow();
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));
  const bill = (v: Visit) => invoice(v, s.patients.find((p) => p.id === v.patientId)!, s.visits);

  const waiting = today.filter((v) => v.status === "waiting");
  const seen = today.filter((v) => v.status === "done").length;
  const called = today.filter((v) => v.calledAt);
  const avgWait = called.length ? Math.round(called.reduce((n, v) => n + v.calledAt! - v.checkedInAt, 0) / called.length / MIN) : 0;
  const longest = Math.max(0, ...waiting.map((v) => minutes(v.checkedInAt, now)));
  const paid = today.filter((v) => v.paidAt);
  const due = today.filter((v) => v.status === "done" && !v.paidAt);
  const noShows = s.appointments.filter((a) => a.status === "no-show" && isToday(a.at, now)).length;

  const kpis = [
    { label: "Patients today", value: String(today.length), sub: `${seen} seen · ${waiting.length} waiting${noShows ? ` · ${noShows} no-show` : ""}` },
    { label: "Average wait", value: `${avgWait} min`, sub: waiting.length ? `Longest now ${longest} min` : "No one waiting" },
    { label: "Collected", value: money(paid.reduce((n, v) => n + bill(v).patientPays, 0)), sub: `${money(paid.reduce((n, v) => n + bill(v).insurerPays, 0))} to claim from insurers` },
    { label: "To collect", value: money(due.reduce((n, v) => n + bill(v).patientPays, 0)), sub: `${due.length} at billing` },
  ];

  return (
    <>
      <PageHead title="Overview" sub="How the clinic is running right now" />
      <div className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-xl border border-line bg-card p-4 shadow-[0_1px_2px_rgb(15_28_25/0.05)]">
              <p className="text-xs text-muted">{k.label}</p>
              <p className="mt-1.5 text-[26px] leading-tight font-semibold tracking-tight">{k.value}</p>
              <p className="mt-1 text-xs text-muted">{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="grid gap-5">
            <Doctors today={today} />
            <Arrivals today={today} now={now} />
          </div>
          <div className="grid gap-5">
            <Attention today={today} now={now} />
            <TopDiagnoses today={today} />
          </div>
        </div>
      </div>
    </>
  );
}

function Doctors({ today }: { today: Visit[] }) {
  return (
    <Card title="Doctors" icon={Stethoscope}>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-4 py-2 font-medium">Doctor</th>
              <th className="px-4 py-2 font-medium">With</th>
              <th className="px-4 py-2 text-right font-medium">Waiting</th>
              <th className="px-4 py-2 text-right font-medium">Seen</th>
              <th className="px-4 py-2 text-right font-medium">Avg consult</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {DOCTORS.map((d) => {
              const mine = today.filter((v) => v.doctorId === d.id);
              const current = mine.find((v) => v.status === "with-doctor");
              return (
                <tr key={d.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-xs text-muted">
                      Room {d.room} · {d.specialty}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">{current ? <Token n={current.token} tone="primary" size="sm" /> : <span className="text-muted">Free</span>}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{mine.filter((v) => v.status === "waiting").length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{mine.filter((v) => v.status === "done").length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{avgConsult(mine, d.id)} min</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Arrivals({ today, now }: { today: Visit[]; now: number }) {
  const hourOf = (t: number) => new Date(t).getHours();
  const last = hourOf(now);
  const first = Math.min(8, last, ...today.map((v) => hourOf(v.checkedInAt)));
  const hours = Array.from({ length: last - first + 1 }, (_, i) => {
    const h = first + i;
    return { h, n: today.filter((v) => hourOf(v.checkedInAt) === h).length };
  });
  const max = Math.max(1, ...hours.map((x) => x.n));
  const peak = hours.reduce((a, b) => (b.n > a.n ? b : a));
  const hh = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;

  return (
    <Card title="Check-ins by hour" icon={BarChart3}>
      <div className="px-4 pt-6 pb-3">
        <div className="flex h-36 items-end gap-0.5 border-b border-line">
          {hours.map((x) => {
            const height = `${(x.n / max) * 100}%`;
            return (
              <div
                key={x.h}
                tabIndex={0}
                aria-label={`${hh(x.h)} to ${hh(x.h + 1)}: ${x.n} check-ins`}
                className="group relative flex h-full flex-1 items-end justify-center focus-visible:outline-offset-0"
              >
                <div className="w-full max-w-6 rounded-t-[4px] bg-primary group-hover:bg-primary-strong" style={{ height }} />
                {x === peak && x.n > 0 && (
                  <span className="absolute text-[11px] font-medium group-hover:hidden" style={{ bottom: `calc(${height} + 4px)` }}>
                    {x.n}
                  </span>
                )}
                <span
                  role="tooltip"
                  className="pointer-events-none absolute z-10 hidden rounded-md bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-white group-hover:block group-focus-visible:block"
                  style={{ bottom: `calc(${height} + 6px)` }}
                >
                  {hh(x.h)}–{hh(x.h + 1)} · {x.n} {x.n === 1 ? "check-in" : "check-ins"}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex gap-0.5" aria-hidden>
          {hours.map((x) => (
            <span key={x.h} className="flex-1 text-center font-mono text-[10px] text-faint tabular-nums">
              {String(x.h).padStart(2, "0")}
            </span>
          ))}
        </div>
        <table className="sr-only">
          <caption>Check-ins by hour</caption>
          <tbody>
            {hours.map((x) => (
              <tr key={x.h}>
                <th scope="row">{hh(x.h)}</th>
                <td>{x.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Attention({ today, now }: { today: Visit[]; now: number }) {
  const s = useClinic();
  const patient = (id: string) => s.patients.find((p) => p.id === id)!;
  const items = [
    ...s.appointments
      .filter((a) => a.status === "booked" && isToday(a.at, now) && a.at < now && minutes(a.at, now) >= 10)
      .map((a) => ({
        id: a.id,
        serious: false,
        text: `${patient(a.patientId).name} is ${minutes(a.at, now)} min late for ${clock(a.at)}, Room ${doctor(a.doctorId).room}`,
        href: "/front-desk",
      })),
    ...today
      .filter((v) => v.status === "done" && !v.paidAt)
      .map((v) => ({ v, inv: invoice(v, patient(v.patientId), s.visits) }))
      .filter(({ inv }) => inv.pending > 0)
      .map(({ v, inv }) => ({
        id: `ap-${v.id}`,
        serious: false,
        text: `Token ${token(v.token)}: ${inv.pending === 1 ? "1 item awaits" : `${inv.pending} items await`} ${inv.plan!.insurer} approval`,
        href: "/billing",
      })),
    ...today
      .filter((v) => v.status === "waiting" && minutes(v.checkedInAt, now) > 20)
      .map((v) => ({
        id: v.id,
        serious: minutes(v.checkedInAt, now) > 30,
        text: `Token ${token(v.token)} has waited ${minutes(v.checkedInAt, now)} min for Room ${doctor(v.doctorId).room}`,
        href: "/front-desk",
      })),
    ...today.flatMap((v) =>
      v.labs
        .filter((l) => l.value !== null && labFlag(l.testId, l.value))
        .map((l) => ({
          id: l.id,
          serious: true,
          text: `Token ${token(v.token)}: ${test(l.testId).name} ${l.value} ${test(l.testId).unit}, ${labFlag(l.testId, l.value!)}`,
          href: "/lab",
        })),
    ),
    ...DRUGS.filter((d) => (s.stock[d.id] ?? 0) <= d.reorder).map((d) => {
      const left = s.stock[d.id] ?? 0;
      return { id: d.id, serious: left < 1, text: `${d.name} ${d.form}: ${left < 1 ? "out of stock" : `${left} left`}`, href: "/pharmacy" };
    }),
  ];

  return (
    <Card title="Needs attention" icon={Bell} action={<span className="font-mono text-xs text-muted">{items.length}</span>}>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={i.href} className="flex items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-paper">
                <AlertTriangle className={cx("size-4 shrink-0", i.serious ? "text-danger" : "text-warning")} aria-hidden />
                <span className="sr-only">{i.serious ? "Urgent:" : "Warning:"}</span>
                <span className="flex-1">{i.text}</span>
                <ChevronRight className="size-4 text-faint" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-4 text-[13px] text-muted">Nothing needs attention.</p>
      )}
    </Card>
  );
}

function TopDiagnoses({ today }: { today: Visit[] }) {
  const counts = new Map<string, { label: string; code: string; n: number }>();
  for (const d of today.flatMap((v) => v.diagnoses)) {
    const c = counts.get(d.code) ?? { ...d, n: 0 };
    counts.set(d.code, { ...c, n: c.n + 1 });
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 5);

  return (
    <Card title="Diagnoses today" icon={ClipboardList}>
      {top.length ? (
        <ul className="divide-y divide-line">
          {top.map((d) => (
            <li key={d.code} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
              <span className="w-14 font-mono text-[11px] text-muted">{d.code}</span>
              <span className="flex-1">{d.label}</span>
              <span className="font-mono tabular-nums">{d.n}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-4 text-[13px] text-muted">No diagnoses recorded yet today.</p>
      )}
    </Card>
  );
}
