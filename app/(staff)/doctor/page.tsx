"use client";

import { useRef, useState } from "react";
import {
  Activity, CalendarClock, Check, CheckCircle2, Circle, ClipboardList, Coffee, FileText, FlaskConical, History, Megaphone,
  Mic, Plus, Printer, Search, ShieldAlert, ShieldCheck, Sparkles, Square, Undo2, Volume2, X,
} from "lucide-react";
import { CLINIC_NAME, money } from "@/config";
import { DOCTORS, DRUGS, FREQUENCIES, ICD10, LAB_TESTS } from "@/data/catalog";
import { askAI } from "@/lib/ai";
import {
  age, date, describe, doctor, drug, dueBack, invoice, isToday, labFlag, minutes, safetyAlerts, test, token, uid, vitalFlags,
  type Cover, type Due,
} from "@/lib/clinic";
import { callAgain, callNext, editVisit, useClinic } from "@/lib/store";
import type { Diagnosis, Patient, Visit, Vitals } from "@/lib/types";
import {
  Button, Card, CoverPill, CoverTable, Empty, Modal, PageHead, Pill, PrintSheet, Result, SafetyAlert, Segmented, Token, Track, cx, field,
  useNow, waitTone,
} from "@/components/ui";

type Edit = (fn: (v: Visit) => void) => void;

export default function DoctorPage() {
  const s = useClinic();
  const now = useNow();
  const [doctorId, setDoctorId] = useState(DOCTORS[0].id);
  const d = doctor(doctorId);
  const mine = s.visits.filter((v) => v.doctorId === doctorId && isToday(v.checkedInAt, now));
  const current = mine.find((v) => v.status === "with-doctor");
  const waiting = mine.filter((v) => v.status === "waiting").sort((a, b) => a.token - b.token);
  const seen = mine.filter((v) => v.status === "done").length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Viewing as</span>
        <Segmented
          label="Doctor"
          value={doctorId}
          onChange={setDoctorId}
          options={DOCTORS.map((x) => ({ value: x.id, label: `${x.name} · Room ${x.room}` }))}
        />
      </div>
      <PageHead
        title={d.name}
        sub={`${d.specialty} · Room ${d.room} · ${waiting.length} waiting · ${seen} seen today`}
        action={
          <div className="flex gap-2">
            {current && (
              <Button size="lg" onClick={() => callAgain(current.id)}>
                <Volume2 aria-hidden />
                Call again
              </Button>
            )}
            <Button
              size="lg"
              variant="primary"
              disabled={!!current || !waiting.length}
              title={current ? "Finish the current visit first" : undefined}
              onClick={() => callNext(doctorId)}
            >
              <Megaphone aria-hidden />
              Call next
              {waiting[0] && !current && <span className="font-mono text-[13px] opacity-80">{token(waiting[0].token)}</span>}
            </Button>
          </div>
        }
      />
      {current ? <Consult key={current.id} visit={current} /> : <FreeRoom room={d.room} waiting={waiting} now={now} />}
    </>
  );
}

function FreeRoom({ room, waiting, now }: { room: number; waiting: Visit[]; now: number }) {
  const s = useClinic();
  return (
    <Card className="mx-auto max-w-2xl">
      <Empty icon={Coffee} title={`Room ${room} is free`}>
        {waiting.length ? "Call the next patient when you're ready. Their number appears on the waiting-room screen." : "No one is waiting for you right now."}
      </Empty>
      {waiting.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {waiting.map((v) => {
            const p = s.patients.find((x) => x.id === v.patientId)!;
            const waited = minutes(v.checkedInAt, now);
            return (
              <li key={v.id} className="flex items-center gap-3 px-4 py-2.5">
                <Token n={v.token} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-xs text-muted">
                    {describe(p)} · {v.reason}
                  </p>
                </div>
                <span className={cx("font-mono text-xs", waitTone(waited))}>{waited} min</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Consult({ visit }: { visit: Visit }) {
  const s = useClinic();
  const p = s.patients.find((x) => x.id === visit.patientId)!;
  const history = s.visits
    .filter((v) => v.patientId === p.id && v.id !== visit.id && v.status === "done")
    .sort((a, b) => b.checkedInAt - a.checkedInAt);
  const alerts = safetyAlerts(p, visit.rx);
  const inv = invoice(visit, p, s.visits);
  const covers = Object.fromEntries(inv.lines.map((l) => [l.key, l.cover]));
  const due = dueBack(s.visits.filter((v) => v.patientId === p.id), Date.now(), 0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const edit: Edit = (fn) => editVisit(visit.id, fn);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid gap-5">
        <PatientBanner p={p} visit={visit} due={due} />
        <VitalsCard vitals={visit.vitals} edit={edit} />
        <NoteCard visit={visit} p={p} edit={edit} />
        <OrdersCard visit={visit} alerts={alerts} covers={covers} edit={edit} />
      </div>
      <aside className="grid gap-5 xl:sticky xl:top-20">
        <FinishCard visit={visit} blocked={alerts.some((a) => a.level === "allergy")} edit={edit} onSummary={() => setSummaryOpen(true)} />
        <Card
          title="Insurance check"
          icon={ShieldCheck}
          action={<span className="text-xs text-muted">{inv.plan ? `${inv.plan.insurer} · ${inv.plan.name}` : "Cash patient"}</span>}
        >
          <div className="px-4 pt-3">
            <CoverTable lines={inv.lines} />
          </div>
          <footer className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line bg-paper px-4 py-3 text-[13px]">
            <span className={inv.pending ? "text-warning" : "text-muted"}>
              {inv.pending
                ? `${inv.pending} ${inv.pending === 1 ? "item needs" : "items need"} approval. Billing requests it.`
                : inv.plan
                  ? `${inv.plan.insurer} pays ${money(inv.insurerPays)}`
                  : "Paid in full by the patient"}
            </span>
            <span>
              Patient pays <span className="font-mono font-semibold">{money(inv.patientPays)}</span>
            </span>
          </footer>
        </Card>
        {visit.labs.length > 0 && <ResultsCard visit={visit} />}
        <HistoryCard history={history} />
      </aside>
      <SummaryModal open={summaryOpen} onClose={() => setSummaryOpen(false)} p={p} visit={visit} />
    </div>
  );
}

function PatientBanner({ p, visit, due }: { p: Patient; visit: Visit; due: Due[] }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        <Token n={visit.token} tone="primary" size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight">{p.name}</h2>
          <p className="text-[13px] text-muted">
            {describe(p)} · {p.mrn} · {p.insurer ?? "Cash"} · <span className="text-ink">{visit.reason}</span>
          </p>
        </div>
        <Track visit={visit} labels className="pt-1" />
      </div>
      <div className="flex flex-wrap gap-1.5 border-t border-line px-4 py-2.5">
        {p.allergies.length ? (
          p.allergies.map((a) => (
            <Pill key={a} tone="danger">
              <ShieldAlert aria-hidden />
              Allergic to {a}
            </Pill>
          ))
        ) : (
          <Pill>No known allergies</Pill>
        )}
        {p.conditions.map((c) => (
          <Pill key={c}>{c}</Pill>
        ))}
        {p.meds.map((id) => (
          <Pill key={id} tone="info">
            Takes {drug(id).name}
          </Pill>
        ))}
        {due.map((d) => (
          <Pill key={d.recall.code} tone="warning">
            <CalendarClock aria-hidden />
            {d.recall.what} due
          </Pill>
        ))}
      </div>
    </Card>
  );
}

const VITALS: { key: keyof Vitals; label: string; unit: string; hint: string }[] = [
  { key: "bp", label: "Blood pressure", unit: "mmHg", hint: "120/80" },
  { key: "pulse", label: "Pulse", unit: "bpm", hint: "72" },
  { key: "temp", label: "Temperature", unit: "°C", hint: "37.0" },
  { key: "spo2", label: "SpO₂", unit: "%", hint: "98" },
  { key: "weight", label: "Weight", unit: "kg", hint: "70" },
];

function VitalsCard({ vitals, edit }: { vitals: Vitals; edit: Edit }) {
  const flags = vitalFlags(vitals);
  return (
    <Card title="Vitals" icon={Activity}>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-5">
        {VITALS.map((f) => (
          <label key={f.key} className="grid gap-1.5">
            <span className={cx("truncate text-xs font-medium", flags[f.key] ? "text-warning" : "text-muted")}>{f.label}</span>
            <span className="relative">
              <input
                value={vitals[f.key] ?? ""}
                onChange={(e) => edit((v) => void (v.vitals[f.key] = e.target.value))}
                placeholder={f.hint}
                inputMode="decimal"
                className={cx(field, "pr-11 font-mono text-[13px]", flags[f.key] && "border-warning bg-warning-wash text-warning")}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-faint">{f.unit}</span>
            </span>
          </label>
        ))}
      </div>
    </Card>
  );
}

/** Age, sex, history and vitals for the AI — deliberately no name, phone or file number. */
function context(p: Patient, v: Visit) {
  const vitals = VITALS.filter((f) => v.vitals[f.key]).map((f) => `${f.label} ${v.vitals[f.key]} ${f.unit}`);
  return [
    `${age(p.dob)}-year-old ${p.sex === "F" ? "female" : "male"}`,
    `Reason for visit: ${v.reason}`,
    `Allergies: ${p.allergies.join(", ") || "none known"}`,
    `Conditions: ${p.conditions.join(", ") || "none recorded"}`,
    `Long-term medicines: ${p.meds.map((id) => drug(id).name).join(", ") || "none"}`,
    `Vitals: ${vitals.join(", ") || "not recorded"}`,
  ].join("\n");
}

type Recognition = {
  lang: string;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
};

/** Browser speech-to-text (Chrome and Edge). Hidden where unsupported. */
function useDictation(onText: (text: string) => void) {
  const [on, setOn] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;

  function toggle() {
    if (on || !Ctor) return rec.current?.stop();
    const r = new Ctor();
    r.lang = "en-GB";
    r.continuous = true;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript);
    };
    r.onend = () => setOn(false);
    r.start();
    rec.current = r;
    setOn(true);
  }

  return { supported: !!Ctor, on, toggle };
}

function NoteCard({ visit, p, edit }: { visit: Visit; p: Patient; edit: Edit }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [before, setBefore] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<Diagnosis[]>([]);
  const [q, setQ] = useState("");
  const dictation = useDictation((t) => edit((v) => void (v.note = v.note ? `${v.note.trimEnd()} ${t.trim()}` : t.trim())));

  async function draft() {
    setBusy(true);
    setError("");
    try {
      const out = await askAI<{ note: string; diagnoses: Diagnosis[] }>({ task: "note", context: context(p, visit), text: visit.note });
      setBefore(visit.note);
      edit((v) => void (v.note = out.note));
      setSuggested(out.diagnoses);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function undo() {
    edit((v) => void (v.note = before ?? ""));
    setBefore(null);
    setSuggested([]);
  }

  const has = (code: string) => visit.diagnoses.some((d) => d.code === code);
  const add = (d: Diagnosis) => {
    if (!has(d.code)) edit((v) => void v.diagnoses.push(d));
    setQ("");
  };
  const ql = q.trim().toLowerCase();
  const matches = ql
    ? ICD10.filter((d) => !has(d.code) && (d.code.toLowerCase().startsWith(ql) || d.label.toLowerCase().includes(ql))).slice(0, 6)
    : [];
  const ideas = suggested.filter((d) => !has(d.code));

  return (
    <Card
      title="Clinical note"
      icon={FileText}
      action={
        <div className="flex gap-1.5">
          {dictation.supported && (
            <Button size="sm" variant={dictation.on ? "danger" : "secondary"} onClick={dictation.toggle}>
              {dictation.on ? <Square aria-hidden /> : <Mic aria-hidden />}
              {dictation.on ? "Stop" : "Dictate"}
            </Button>
          )}
          {before !== null && (
            <Button size="sm" variant="ghost" onClick={undo}>
              <Undo2 aria-hidden />
              Undo
            </Button>
          )}
          <Button size="sm" onClick={draft} disabled={busy || !visit.note.trim()}>
            <Sparkles aria-hidden />
            {busy ? "Drafting…" : "Draft with AI"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 p-4">
        {before !== null && (
          <p className="flex items-center gap-2 rounded-lg bg-warning-wash px-3 py-2 text-[13px] text-warning">
            <Sparkles className="size-4 shrink-0" aria-hidden />
            AI draft. Check every line against your findings before you finish.
          </p>
        )}
        <textarea
          value={visit.note}
          onChange={(e) => edit((v) => void (v.note = e.target.value))}
          rows={7}
          placeholder="Type or dictate. Shorthand is fine, e.g. “R knee pain 2/52, worse on stairs, no swelling, ROM full. ?OA. Analgesia, review 2/52.”"
          className={cx(field, "h-auto resize-y py-2.5 leading-relaxed")}
        />
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <p className="text-[11px] text-faint">AI sees age, sex and clinical details only. Never the name, phone or file number.</p>

        <div className="grid gap-2 border-t border-line pt-3">
          <span className="text-xs font-medium text-muted">Diagnosis</span>
          {(visit.diagnoses.length > 0 || ideas.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {visit.diagnoses.map((d) => (
                <span key={d.code} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper py-1 pr-1 pl-2 text-[13px]">
                  <span className="font-mono text-[11px] text-muted">{d.code}</span>
                  {d.label}
                  <button
                    onClick={() => edit((v) => void (v.diagnoses = v.diagnoses.filter((x) => x.code !== d.code)))}
                    aria-label={`Remove ${d.label}`}
                    className="grid size-5 place-items-center rounded text-faint hover:bg-line hover:text-ink"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {ideas.map((d) => (
                <button
                  key={d.code}
                  onClick={() => add(d)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-primary/50 px-2 py-1 text-[13px] text-primary hover:bg-wash"
                >
                  <Sparkles className="size-3" aria-hidden />
                  <span className="font-mono text-[11px]">{d.code}</span>
                  {d.label}
                  <Plus className="size-3" aria-hidden />
                </button>
              ))}
            </div>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && matches[0] && add(matches[0])}
              placeholder="Search diagnosis or ICD-10 code"
              aria-label="Search diagnosis"
              className={cx(field, "pl-9")}
            />
          </div>
          {matches.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
              {matches.map((d) => (
                <li key={d.code}>
                  <button onClick={() => add(d)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] hover:bg-paper">
                    <span className="w-14 font-mono text-[11px] text-muted">{d.code}</span>
                    {d.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

function OrdersCard({
  visit,
  alerts,
  covers,
  edit,
}: {
  visit: Visit;
  alerts: ReturnType<typeof safetyAlerts>;
  covers: Record<string, Cover>;
  edit: Edit;
}) {
  function toggleLab(testId: string) {
    edit((v) => {
      const i = v.labs.findIndex((l) => l.testId === testId);
      if (i < 0) v.labs.push({ id: uid(), testId, orderedAt: Date.now(), value: null, resultedAt: null });
      else if (v.labs[i].value === null) v.labs.splice(i, 1);
    });
  }

  function addRx(drugId: string) {
    const d = drug(drugId);
    edit((v) => void v.rx.push({ id: uid(), drugId, dose: d.dose, frequency: d.frequency, days: d.days }));
  }

  const editRx = (id: string, fn: (r: Visit["rx"][number]) => void) => edit((v) => fn(v.rx.find((r) => r.id === id)!));

  return (
    <Card title="Orders" icon={ClipboardList}>
      <div className="grid gap-5 p-4">
        <div className="grid gap-2">
          <span className="text-xs font-medium text-muted">Lab tests</span>
          <div className="flex flex-wrap gap-1.5">
            {LAB_TESTS.map((t) => {
              const order = visit.labs.find((l) => l.testId === t.id);
              const status = order && covers[order.id]?.status;
              return (
                <button
                  key={t.id}
                  onClick={() => toggleLab(t.id)}
                  disabled={order?.value != null}
                  aria-pressed={!!order}
                  title={order ? covers[order.id]?.note : undefined}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors disabled:cursor-default",
                    !order
                      ? "border-line text-ink hover:border-faint"
                      : status === "excluded" || status === "declined"
                        ? "border-danger/40 bg-danger-wash font-medium text-danger"
                        : status === "approval"
                          ? "border-warning/40 bg-warning-wash font-medium text-warning"
                          : "border-primary bg-wash font-medium text-primary",
                  )}
                >
                  {order ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5 text-faint" aria-hidden />}
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-2">
          <span className="text-xs font-medium text-muted">Medicines</span>
          {alerts.map((a) => (
            <SafetyAlert key={a.title} alert={a} />
          ))}
          {visit.rx.length > 0 && (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {visit.rx.map((r) => {
                const d = drug(r.drugId);
                return (
                  <li key={r.id} className="grid items-center gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_6.5rem_11rem_5.5rem_auto]">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                        {d.name}
                        <CoverPill cover={covers[r.id]} />
                      </p>
                      <p className="truncate text-xs text-muted">{d.form}</p>
                    </div>
                    <input
                      value={r.dose}
                      onChange={(e) => editRx(r.id, (x) => void (x.dose = e.target.value))}
                      aria-label={`${d.name} dose`}
                      className={cx(field, "h-8 text-[13px]")}
                    />
                    <select
                      value={r.frequency}
                      onChange={(e) => editRx(r.id, (x) => void (x.frequency = e.target.value))}
                      aria-label={`${d.name} frequency`}
                      className={cx(field, "h-8 px-2 text-[13px]")}
                    >
                      {FREQUENCIES.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                    <span className="relative">
                      <input
                        type="number"
                        min={1}
                        value={r.days}
                        onChange={(e) => editRx(r.id, (x) => void (x.days = Math.max(1, Number(e.target.value) || 1)))}
                        aria-label={`${d.name} days`}
                        className={cx(field, "h-8 pr-10 font-mono text-[13px]")}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-faint">days</span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${d.name}`}
                      onClick={() => edit((v) => void (v.rx = v.rx.filter((x) => x.id !== r.id)))}
                    >
                      <X />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          <select value="" onChange={(e) => e.target.value && addRx(e.target.value)} aria-label="Add a medicine" className={cx(field, "text-muted")}>
            <option value="">Add a medicine…</option>
            {DRUGS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} {d.form}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Card>
  );
}

function FinishCard({ visit, blocked, edit, onSummary }: { visit: Visit; blocked: boolean; edit: Edit; onSummary: () => void }) {
  const checks = [
    { ok: visit.diagnoses.length > 0, text: "Diagnosis recorded" },
    { ok: !blocked, text: "No allergy conflicts" },
  ];
  const pending = visit.labs.filter((l) => l.value === null).length;

  return (
    <Card>
      <div className="grid gap-3 p-4">
        <ul className="grid gap-2">
          {checks.map((c) => (
            <li key={c.text} className={cx("flex items-center gap-2 text-[13px]", !c.ok && "text-muted")}>
              {c.ok ? <CheckCircle2 className="size-4 text-primary" aria-hidden /> : <Circle className="size-4 text-faint" aria-hidden />}
              {c.text}
            </li>
          ))}
          {pending > 0 && (
            <li className="flex items-center gap-2 text-[13px] text-muted">
              <FlaskConical className="size-4 text-info" aria-hidden />
              {pending === 1 ? "1 test is" : `${pending} tests are`} with the lab. Results join the record.
            </li>
          )}
        </ul>
        <Button
          variant="primary"
          size="lg"
          disabled={!checks.every((c) => c.ok)}
          onClick={() =>
            edit((v) => {
              v.status = "done";
              v.finishedAt = Date.now();
            })
          }
        >
          Finish visit
        </Button>
        <Button onClick={onSummary}>
          <Sparkles aria-hidden />
          Patient summary
        </Button>
      </div>
    </Card>
  );
}

function ResultsCard({ visit }: { visit: Visit }) {
  return (
    <Card title="Results" icon={FlaskConical}>
      <ul className="divide-y divide-line">
        {visit.labs.map((l) => (
          <li key={l.id} className="px-4 py-2.5">
            <Result testId={l.testId} value={l.value} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function HistoryCard({ history }: { history: Visit[] }) {
  return (
    <Card title="Previous visits" icon={History}>
      {history.length ? (
        <ol className="grid gap-5 p-4">
          {history.map((v) => (
            <li key={v.id} className="relative border-l border-line pl-4">
              <span className="absolute top-1.5 -left-[4.5px] size-2 rounded-full bg-faint" />
              <p className="text-xs text-muted">
                {date(v.checkedInAt)} · {doctor(v.doctorId).name}
              </p>
              <p className="mt-0.5 font-medium">{v.diagnoses.map((d) => d.label).join(", ") || v.reason}</p>
              {v.note && <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-muted">{v.note}</p>}
              {v.labs.length > 0 && (
                <div className="mt-2 grid gap-1.5 rounded-lg bg-paper px-3 py-2">
                  {v.labs.map((l) => (
                    <Result key={l.id} testId={l.testId} value={l.value} />
                  ))}
                </div>
              )}
              {v.rx.length > 0 && <p className="mt-1.5 text-xs text-muted">Prescribed {v.rx.map((r) => drug(r.drugId).name).join(", ")}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="p-4 text-[13px] text-muted">First visit to the clinic.</p>
      )}
    </Card>
  );
}

/** The visit as the AI should see it for patient instructions — again, no identifiers. */
function record(p: Patient, v: Visit) {
  const rx = v.rx.map((r) => `${drug(r.drugId).name} ${drug(r.drugId).form}: ${r.dose}, ${r.frequency.toLowerCase()}, for ${r.days} days`);
  const labs = v.labs.map((l) => {
    const t = test(l.testId);
    if (l.value === null) return `${t.name}: result pending`;
    return `${t.name}: ${l.value} ${t.unit} (${labFlag(t.id, l.value) ?? "normal"}; normal range ${t.low}–${t.high})`;
  });
  return [
    `Patient: ${age(p.dob)}-year-old ${p.sex === "F" ? "female" : "male"}`,
    `Reason for visit: ${v.reason}`,
    `Diagnoses: ${v.diagnoses.map((d) => d.label).join(", ") || "none recorded"}`,
    `Doctor's note:\n${v.note || "none"}`,
    `Medicines: ${rx.join("; ") || "none"}`,
    `Tests: ${labs.join("; ") || "none"}`,
  ].join("\n");
}

function SummaryModal({ open, onClose, p, visit }: { open: boolean; onClose: () => void; p: Patient; visit: Visit }) {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dir = lang === "ar" ? "rtl" : "ltr";

  async function write() {
    setBusy(true);
    setError("");
    try {
      const out = await askAI<{ text: string }>({ task: "summary", lang, record: record(p, visit) });
      setText(out.text);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Summary for ${p.name}`}>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Language"
            value={lang}
            onChange={(l) => {
              setLang(l);
              setText("");
            }}
            options={[
              { value: "en", label: "English" },
              { value: "ar", label: "العربية" },
            ]}
          />
          <Button variant="primary" onClick={write} disabled={busy}>
            <Sparkles aria-hidden />
            {busy ? "Writing…" : text ? "Write again" : "Write summary"}
          </Button>
        </div>
        <textarea
          dir={dir}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder="Plain-language instructions for the patient, written from this visit's note, diagnosis, medicines and results."
          className={cx(field, "h-auto py-3 leading-relaxed")}
        />
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-faint">Read and edit before handing it to the patient.</p>
          <Button disabled={!text} onClick={() => window.print()}>
            <Printer aria-hidden />
            Print
          </Button>
        </div>
      </div>
      {open && text && (
        <PrintSheet>
          <div className="mx-auto max-w-[170mm] p-8 text-[13px] leading-relaxed">
            <p className="text-xs">{CLINIC_NAME}</p>
            <h1 className="mt-1 text-lg font-semibold">Visit summary · {p.name}</h1>
            <p className="text-xs">
              {date(visit.checkedInAt)} · {doctor(visit.doctorId).name}
            </p>
            <p dir={dir} className="mt-6 whitespace-pre-wrap">
              {text}
            </p>
          </div>
        </PrintSheet>
      )}
    </Modal>
  );
}
