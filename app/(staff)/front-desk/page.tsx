"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowRight, CalendarClock, CalendarPlus, Check, ListOrdered, MessageCircle, Printer, Search, ShieldAlert, UserPlus, UserRoundCheck,
} from "lucide-react";
import { CLINIC_NAME } from "@/config";
import { DOCTORS, REASONS } from "@/data/catalog";
import { INSURERS } from "@/data/plans";
import { age, clock, date, DAY, describe, doctor, dueBack, expectedWait, isToday, minutes, token, type Due } from "@/lib/clinic";
import { book, checkIn, markNoShow, register, remind, useClinic } from "@/lib/store";
import type { Appointment, Patient, Recall, Visit } from "@/lib/types";
import {
  Button, Card, Initials, Label, Modal, PageHead, Pill, PrintSheet, Segmented, Token, Track, cx, field, useNow, waitTone,
} from "@/components/ui";

type Issued = { token: number; doctorId: string; wait: number; at: number };

export default function FrontDeskPage() {
  const s = useClinic();
  const now = useNow();
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));
  const waiting = today.filter((v) => v.status === "waiting").length;
  const expected = s.appointments.filter((a) => a.status === "booked" && isToday(a.at, now)).length;

  return (
    <>
      <PageHead title="Front desk" sub={`${waiting} waiting · ${expected} appointments still expected · next token ${token(s.nextToken)}`} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="grid gap-5">
          <CheckIn today={today} now={now} />
          <DueBack today={today} now={now} />
        </div>
        <Queue today={today} now={now} />
      </div>
    </>
  );
}

function CheckIn({ today, now }: { today: Visit[]; now: number }) {
  const s = useClinic();
  const [query, setQuery] = useState("");
  const [patientId, setPatientId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [notice, setNotice] = useState("");
  const patient = s.patients.find((p) => p.id === patientId);

  function restart(message = "") {
    setQuery("");
    setPatientId(null);
    setCreating(false);
    setIssued(null);
    setNotice(message);
  }

  function arrive(a: Appointment) {
    const wait = expectedWait(today, a.doctorId);
    const t = checkIn(a.patientId, a.doctorId, a.reason, a.id);
    setPatientId(a.patientId);
    setIssued({ token: t, doctorId: a.doctorId, wait, at: Date.now() });
  }

  if (issued && patient) return <TicketIssued issued={issued} patient={patient} onNext={() => restart()} />;

  return (
    <Card title="Check in" icon={UserRoundCheck}>
      {patient ? (
        <ChooseDoctor patient={patient} today={today} onBack={() => setPatientId(null)} onIssued={setIssued} onBooked={restart} />
      ) : creating ? (
        <NewPatient
          initialName={/\d/.test(query) ? "" : query}
          onCancel={() => setCreating(false)}
          onSaved={(p) => {
            setPatientId(p.id);
            setCreating(false);
          }}
        />
      ) : (
        <FindPatient
          query={query}
          setQuery={(q) => {
            setQuery(q);
            setNotice("");
          }}
          notice={notice}
          today={today}
          now={now}
          onPick={setPatientId}
          onArrive={arrive}
          onNew={() => setCreating(true)}
        />
      )}
    </Card>
  );
}

function FindPatient({
  query,
  setQuery,
  notice,
  today,
  now,
  onPick,
  onArrive,
  onNew,
}: {
  query: string;
  setQuery: (q: string) => void;
  notice: string;
  today: Visit[];
  now: number;
  onPick: (id: string) => void;
  onArrive: (a: Appointment) => void;
  onNew: () => void;
}) {
  const s = useClinic();
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const matches = q
    ? s.patients
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.mrn.toLowerCase().includes(q) ||
            (digits.length >= 3 && p.phone.replace(/\D/g, "").includes(digits)),
        )
        .slice(0, 6)
    : [];

  return (
    <div className="grid gap-3 p-4">
      {notice && (
        <p className="flex items-center gap-2 rounded-lg bg-wash px-3 py-2 text-[13px] text-primary">
          <Check className="size-4 shrink-0" aria-hidden />
          {notice}
        </p>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && matches[0] && onPick(matches[0].id)}
          placeholder="Name, mobile or file number"
          aria-label="Find a patient"
          className={cx(field, "h-12 pl-10 text-[15px]")}
        />
      </div>

      {q ? (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {matches.map((p) => {
            const queued = today.find((v) => v.patientId === p.id && v.status !== "done");
            return (
              <li key={p.id}>
                <button onClick={() => onPick(p.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-paper">
                  <Initials name={p.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {describe(p)} · {p.mrn} · {p.phone}
                    </span>
                  </span>
                  {queued ? <Pill tone="info">In queue · {token(queued.token)}</Pill> : <ArrowRight className="size-4 text-faint" aria-hidden />}
                </button>
              </li>
            );
          })}
          {!matches.length && <li className="px-3 py-3 text-[13px] text-muted">No patient matches “{query.trim()}”.</li>}
        </ul>
      ) : (
        <Appointments today={today} now={now} onArrive={onArrive} />
      )}

      <button
        onClick={onNew}
        className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-line py-3 text-[13px] font-medium text-muted transition-colors hover:border-primary hover:text-primary"
      >
        <UserPlus className="size-4" aria-hidden />
        Register a new patient
      </button>
    </div>
  );
}

function Appointments({ today, now, onArrive }: { today: Visit[]; now: number; onArrive: (a: Appointment) => void }) {
  const s = useClinic();
  const list = s.appointments.filter((a) => isToday(a.at, now)).sort((a, b) => a.at - b.at);

  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-muted">Today&apos;s appointments</span>
      {list.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {list.map((a) => {
            const p = s.patients.find((x) => x.id === a.patientId)!;
            const visit = today.find((v) => v.id === a.visitId);
            const late = a.status === "booked" && a.at < now && minutes(a.at, now) >= 10;
            const closed = a.status !== "booked";
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                <span className={cx("w-11 font-mono text-xs tabular-nums", closed ? "text-faint" : "text-ink")}>{clock(a.at)}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx("block truncate text-[13px] font-medium", closed && "text-muted", a.status === "no-show" && "line-through")}>
                    {p.name}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    Room {doctor(a.doctorId).room} · {a.reason}
                  </span>
                </span>
                {a.status === "arrived" ? (
                  <Pill>Arrived{visit ? ` · ${token(visit.token)}` : ""}</Pill>
                ) : a.status === "no-show" ? (
                  <Pill>No-show</Pill>
                ) : (
                  <span className="flex items-center gap-1.5">
                    {late && <span className="mr-1 font-mono text-xs text-warning">{minutes(a.at, now)} min late</span>}
                    {late && (
                      <Button size="sm" variant="ghost" onClick={() => markNoShow(a.id)}>
                        No-show
                      </Button>
                    )}
                    <Button size="sm" variant="primary" onClick={() => onArrive(a)}>
                      Check in
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg border border-line px-3 py-3 text-[13px] text-muted">No appointments today. Search to check in a walk-in.</p>
      )}
    </div>
  );
}

function NewPatient({ initialName, onSaved, onCancel }: { initialName: string; onSaved: (p: Patient) => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: initialName, phone: "", dob: "", sex: "F" as Patient["sex"], allergies: "", insurer: "" });
  const valid = f.name.trim() && f.phone.trim() && f.dob;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    onSaved(
      register({
        name: f.name.trim(),
        phone: f.phone.trim(),
        dob: f.dob,
        sex: f.sex,
        allergies: f.allergies.split(",").map((a) => a.trim()).filter(Boolean),
        conditions: [],
        meds: [],
        insurer: f.insurer || null,
      }),
    );
  }

  return (
    <form onSubmit={save} className="grid gap-3.5 p-4 sm:grid-cols-2">
      <Label text="Full name" className="sm:col-span-2">
        <input autoFocus required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} />
      </Label>
      <Label text="Mobile">
        <input required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={field} />
      </Label>
      <Label text="Date of birth">
        <input
          required
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          value={f.dob}
          onChange={(e) => setF({ ...f, dob: e.target.value })}
          className={field}
        />
      </Label>
      <div className="grid content-start gap-1.5">
        <span className="text-xs font-medium text-muted">Sex</span>
        <Segmented
          label="Sex"
          value={f.sex}
          onChange={(sex) => setF({ ...f, sex })}
          options={[
            { value: "F", label: "Female" },
            { value: "M", label: "Male" },
          ]}
        />
      </div>
      <Label text="Payment">
        <select value={f.insurer} onChange={(e) => setF({ ...f, insurer: e.target.value })} className={field}>
          <option value="">Cash</option>
          {INSURERS.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </Label>
      <Label text="Allergies" className="sm:col-span-2">
        <input
          value={f.allergies}
          onChange={(e) => setF({ ...f, allergies: e.target.value })}
          placeholder="e.g. Penicillin, NSAIDs. Leave empty if none."
          className={field}
        />
      </Label>
      <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!valid}>
          Save and continue
        </Button>
      </div>
    </form>
  );
}

function ChooseDoctor({
  patient,
  today,
  onBack,
  onIssued,
  onBooked,
}: {
  patient: Patient;
  today: Visit[];
  onBack: () => void;
  onIssued: (i: Issued) => void;
  onBooked: (message: string) => void;
}) {
  const s = useClinic();
  const child = age(patient.dob) < 14;
  const waits = Object.fromEntries(DOCTORS.map((d) => [d.id, expectedWait(today, d.id)]));
  const quickest = DOCTORS.reduce((a, b) => (waits[b.id] < waits[a.id] ? b : a));
  const suggested = child ? (DOCTORS.find((d) => d.specialty === "Paediatrics") ?? quickest) : quickest;
  const upcoming = s.appointments.filter((a) => a.patientId === patient.id && a.status === "booked").sort((a, b) => a.at - b.at);
  const bookedToday = upcoming.find((a) => isToday(a.at));
  const [doctorId, setDoctorId] = useState(bookedToday?.doctorId ?? suggested.id);
  const [reason, setReason] = useState(bookedToday?.reason ?? "");
  const [booking, setBooking] = useState(false);
  const queued = today.find((v) => v.patientId === patient.id && v.status !== "done");

  function submit() {
    const t = checkIn(patient.id, doctorId, reason.trim() || "General consultation", bookedToday?.id);
    onIssued({ token: t, doctorId, wait: waits[doctorId], at: Date.now() });
  }

  return (
    <div className="grid gap-5 p-4">
      <div className="flex items-start gap-3 rounded-lg bg-paper p-3">
        <Initials name={patient.name} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{patient.name}</p>
          <p className="text-xs text-muted">
            {describe(patient)} · {patient.mrn} · {patient.insurer ?? "Cash"}
          </p>
          {upcoming[0] && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-info">
              <CalendarClock className="size-3.5" aria-hidden />
              Booked {isToday(upcoming[0].at) ? "today" : date(upcoming[0].at)} at {clock(upcoming[0].at)} with {doctor(upcoming[0].doctorId).name}
            </p>
          )}
          {patient.allergies.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {patient.allergies.map((a) => (
                <Pill key={a} tone="danger">
                  <ShieldAlert aria-hidden />
                  {a}
                </Pill>
              ))}
            </div>
          )}
        </div>
        <Button size="sm" variant="ghost" onClick={onBack}>
          Change
        </Button>
      </div>

      {queued ? (
        <p className="rounded-lg bg-info-wash px-3 py-2.5 text-[13px] text-info">
          Already in the queue with token {token(queued.token)} for Room {doctor(queued.doctorId).room}.
        </p>
      ) : (
        <>
          <Label text="Reason for visit">
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What brings them in today?" className={field} />
          </Label>
          <div className="-mt-3 flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                onClick={() => setReason(r)}
                className={cx(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                  reason === r ? "border-primary bg-wash text-primary" : "border-line text-muted hover:border-faint hover:text-ink",
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid gap-1.5">
            <span className="text-xs font-medium text-muted">Doctor</span>
            {DOCTORS.map((d) => {
              const ahead = today.filter((v) => v.doctorId === d.id && v.status !== "done").length;
              const picked = doctorId === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setDoctorId(d.id)}
                  aria-pressed={picked}
                  className={cx(
                    "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                    picked ? "border-primary bg-wash ring-1 ring-primary" : "border-line hover:border-faint",
                  )}
                >
                  <Initials name={d.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                      {d.name}
                      {bookedToday?.doctorId === d.id ? (
                        <Pill tone="info">Booked</Pill>
                      ) : (
                        !bookedToday && d.id === suggested.id && <Pill tone="primary">{child ? "Child patient" : "Shortest wait"}</Pill>
                      )}
                    </span>
                    <span className="block text-xs text-muted">
                      {d.specialty} · Room {d.room}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-mono text-[13px]">{waits[d.id] ? `~${waits[d.id]} min` : "Free"}</span>
                    <span className="block text-[11px] text-muted">{ahead} ahead</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-2">
            <Button variant="primary" size="lg" onClick={submit}>
              Check in and issue token
            </Button>
            <Button variant="ghost" onClick={() => setBooking(true)}>
              <CalendarPlus aria-hidden />
              Book for another time
            </Button>
          </div>
        </>
      )}
      {booking && (
        <BookModal
          patient={patient}
          doctorId={doctorId}
          reason={reason}
          onClose={() => setBooking(false)}
          onBooked={onBooked}
        />
      )}
    </div>
  );
}

const tomorrowAt10 = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function BookModal({
  patient,
  doctorId,
  reason,
  onClose,
  onBooked,
}: {
  patient: Patient;
  doctorId: string;
  reason: string;
  onClose: () => void;
  onBooked: (message: string) => void;
}) {
  const [f, setF] = useState({ doctorId, reason, when: tomorrowAt10() });

  function save() {
    const at = new Date(f.when).getTime();
    book(patient.id, f.doctorId, at, f.reason.trim() || "Consultation");
    onBooked(`Booked ${patient.name} for ${isToday(at) ? "today" : date(at)} at ${clock(at)}, Room ${doctor(f.doctorId).room}.`);
  }

  return (
    <Modal open onClose={onClose} title={`Book ${patient.name}`}>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Label text="Doctor">
          <select value={f.doctorId} onChange={(e) => setF({ ...f, doctorId: e.target.value })} className={field}>
            {DOCTORS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · Room {d.room}
              </option>
            ))}
          </select>
        </Label>
        <Label text="Date and time">
          <input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} className={field} />
        </Label>
        <Label text="Reason" className="sm:col-span-2">
          <input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className={field} />
        </Label>
        <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={!f.when}>
            Book appointment
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const sentenceStart = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

// Demo phone numbers are fictional, so WhatsApp opens its contact picker; a pilot would send to wa.me/<number>.
function whatsapp(p: Patient, r: Recall) {
  const first = p.name.split(" ")[0];
  const text =
    `Hello ${first}, this is ${CLINIC_NAME}. Your ${sentenceStart(r.what)} is due. Reply to this message or call us to book a time.\n\n` +
    `مرحباً ${first}، معكم ${CLINIC_NAME}. حان موعد ${r.whatAr}. يرجى الرد على هذه الرسالة أو الاتصال بنا لحجز موعد.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function DueBack({ today, now }: { today: Visit[]; now: number }) {
  const s = useClinic();
  const [booking, setBooking] = useState<Due | null>(null);
  const here = new Set(today.map((v) => v.patientId));
  const booked = new Set(s.appointments.filter((a) => a.status === "booked" && a.at > now).map((a) => a.patientId));
  const due = dueBack(s.visits, now).filter((d) => !here.has(d.patientId) && !booked.has(d.patientId));
  const patient = (id: string) => s.patients.find((p) => p.id === id)!;

  return (
    <Card title="Due back" icon={CalendarClock} action={<span className="text-xs text-muted">From diagnoses on file</span>}>
      {due.length ? (
        <ul className="divide-y divide-line">
          {due.map((d) => {
            const p = patient(d.patientId);
            const days = Math.round((now - d.dueAt) / DAY);
            const reminded = s.reminders[`${p.id}:${d.recall.code}`];
            return (
              <li key={`${p.id}:${d.recall.code}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                <Initials name={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-xs text-muted">
                    {d.recall.what} · last seen {date(d.lastAt)}
                  </p>
                  {reminded && <p className="text-[11px] text-faint">Reminder sent at {clock(reminded)}</p>}
                </div>
                <span className={cx("font-mono text-xs", days > 0 ? "text-warning" : "text-muted")}>
                  {days > 0 ? `${days} days overdue` : days === 0 ? "Due today" : `Due in ${-days} days`}
                </span>
                <span className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => {
                      remind(p.id, d.recall.code);
                      window.open(whatsapp(p, d.recall), "_blank", "noopener");
                    }}
                  >
                    <MessageCircle aria-hidden />
                    {reminded ? "Remind again" : "WhatsApp"}
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => setBooking(d)}>
                    Book
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="p-4 text-[13px] text-muted">No one is due back this week.</p>
      )}
      {booking && (
        <BookModal
          patient={patient(booking.patientId)}
          doctorId={s.visits.filter((v) => v.patientId === booking.patientId && v.status === "done").sort((a, b) => b.checkedInAt - a.checkedInAt)[0]?.doctorId ?? DOCTORS[0].id}
          reason={booking.recall.what}
          onClose={() => setBooking(null)}
          onBooked={() => setBooking(null)}
        />
      )}
    </Card>
  );
}

function TicketIssued({ issued, patient, onNext }: { issued: Issued; patient: Patient; onNext: () => void }) {
  const d = doctor(issued.doctorId);
  return (
    <Card>
      <div className="rise grid justify-items-center gap-3 px-6 py-10 text-center">
        <span className="grid size-10 place-items-center rounded-full bg-wash text-primary">
          <Check className="size-5" aria-hidden />
        </span>
        <p className="text-[13px] text-muted">{patient.name} is checked in</p>
        <div className="my-2">
          <Token n={issued.token} size="xl" />
        </div>
        <p className="text-base font-semibold">
          Room {d.room} · {d.name}
        </p>
        <p className="text-[13px] text-muted">{issued.wait ? `Expected wait about ${issued.wait} min` : "Next in line"}</p>
        <div className="mt-3 flex gap-2">
          <Button onClick={() => window.print()}>
            <Printer aria-hidden />
            Print ticket
          </Button>
          <Button variant="primary" onClick={onNext} autoFocus>
            Next patient
          </Button>
        </div>
      </div>
      <PrintSheet>
        <div className="mx-auto grid w-[72mm] justify-items-center gap-1 py-4 text-center font-mono">
          <p className="text-[11px]">{CLINIC_NAME}</p>
          <p className="mt-2 text-[10px] tracking-widest uppercase">Your token</p>
          <p className="text-6xl font-bold">{token(issued.token)}</p>
          <p className="mt-2 text-xs">
            Room {d.room} · {d.name}
          </p>
          <p className="text-[10px]">Checked in {clock(issued.at)}. Please wait to be called.</p>
        </div>
      </PrintSheet>
    </Card>
  );
}

function Queue({ today, now }: { today: Visit[]; now: number }) {
  const groups = [
    { title: "Waiting", items: today.filter((v) => v.status === "waiting").sort((a, b) => a.token - b.token) },
    { title: "With doctor", items: today.filter((v) => v.status === "with-doctor").sort((a, b) => a.token - b.token) },
    { title: "Finished", items: today.filter((v) => v.status === "done").sort((a, b) => b.finishedAt! - a.finishedAt!) },
  ];

  return (
    <Card title="Today's queue" icon={ListOrdered} action={<span className="text-xs text-muted">{today.length} patients today</span>}>
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <div key={g.title}>
              <h3 className="flex items-center gap-2 border-b border-line bg-paper px-4 py-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                {g.title}
                <span className="font-mono">{g.items.length}</span>
              </h3>
              <ul className="divide-y divide-line">
                {g.items.map((v) => (
                  <QueueRow key={v.id} v={v} now={now} />
                ))}
              </ul>
            </div>
          ),
      )}
    </Card>
  );
}

function QueueRow({ v, now }: { v: Visit; now: number }) {
  const s = useClinic();
  const p = s.patients.find((x) => x.id === v.patientId)!;
  const d = doctor(v.doctorId);
  const waited = minutes(v.checkedInAt, now);
  const status =
    v.status === "waiting"
      ? { text: `${waited} min`, tone: waitTone(waited) }
      : v.status === "with-doctor"
        ? { text: `in ${minutes(v.calledAt!, now)} min`, tone: "text-primary" }
        : { text: clock(v.finishedAt!), tone: "text-faint" };

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 sm:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1fr)_auto_4.5rem]">
      <Token n={v.token} tone={v.status === "done" ? "muted" : v.status === "with-doctor" ? "primary" : "ink"} />
      <div className="min-w-0">
        <p className={cx("truncate font-medium", v.status === "done" && "text-muted")}>{p.name}</p>
        <p className="truncate text-xs text-muted">{v.reason}</p>
      </div>
      <p className="hidden truncate text-[13px] text-muted sm:block">
        Room {d.room} · {d.name}
      </p>
      <div className="hidden sm:block">
        <Track visit={v} />
      </div>
      <p className={cx("text-right font-mono text-xs tabular-nums", status.tone)}>{status.text}</p>
    </li>
  );
}
