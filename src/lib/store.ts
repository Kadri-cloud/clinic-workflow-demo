"use client";

import { useSyncExternalStore } from "react";
import { seed } from "@/data/seed";
import { dayKey, isToday, newVisit, uid } from "./clinic";
import type { Patient, State, Visit } from "./types";

// The whole demo lives in localStorage. Other tabs (the queue screen) follow along
// through the browser's `storage` event, so no server is needed.
const KEY = "nabd-demo-v2";
const listeners = new Set<() => void>();
let state: State | null = null;

function read(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null;
    // The demo is one clinic day; a new day starts fresh so wait times stay believable.
    if (saved?.day === dayKey(Date.now())) return saved;
  } catch {}
  return save(seed());
}

function save(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

const get = () => (state ??= read());
const emit = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    state = null;
    emit();
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const useClinic = () => useSyncExternalStore(subscribe, get, get);

function update(fn: (draft: State) => void) {
  const draft = structuredClone(get());
  fn(draft);
  save(draft);
  emit();
}

export function editVisit(id: string, fn: (v: Visit) => void) {
  update((s) => fn(s.visits.find((v) => v.id === id)!));
}

export function register(p: Omit<Patient, "id" | "mrn">) {
  const patient: Patient = { ...p, id: uid(), mrn: `NB-${10001 + get().patients.length}` };
  update((s) => void s.patients.push(patient));
  return patient;
}

export function checkIn(patientId: string, doctorId: string, reason: string, appointmentId?: string) {
  const token = get().nextToken;
  update((s) => {
    const visit = newVisit({ id: uid(), patientId, doctorId, token, reason, checkedInAt: Date.now() });
    s.nextToken++;
    s.visits.push(visit);
    const appt = s.appointments.find((a) => a.id === appointmentId);
    if (appt) Object.assign(appt, { status: "arrived", visitId: visit.id });
  });
  return token;
}

export const book = (patientId: string, doctorId: string, at: number, reason: string) =>
  update((s) => void s.appointments.push({ id: uid(), patientId, doctorId, at, reason, status: "booked" }));

export const markNoShow = (appointmentId: string) =>
  update((s) => void (s.appointments.find((a) => a.id === appointmentId)!.status = "no-show"));

export const remind = (patientId: string, code: string) =>
  update((s) => void (s.reminders[`${patientId}:${code}`] = Date.now()));

export function callNext(doctorId: string) {
  update((s) => {
    const next = s.visits
      .filter((v) => v.doctorId === doctorId && v.status === "waiting" && isToday(v.checkedInAt))
      .sort((a, b) => a.token - b.token)[0];
    if (!next) return;
    next.status = "with-doctor";
    next.calledAt = Date.now();
    s.lastCall = { visitId: next.id, at: next.calledAt };
  });
}

export const callAgain = (visitId: string) => update((s) => void (s.lastCall = { visitId, at: Date.now() }));

export function dispense(visitId: string) {
  update((s) => {
    const v = s.visits.find((x) => x.id === visitId)!;
    for (const r of v.rx) s.stock[r.drugId] = (s.stock[r.drugId] ?? 0) - 1;
    v.dispensedAt = Date.now();
  });
}

export const resetDemo = () => {
  save(seed());
  emit();
};

export const restock = (drugId: string, qty: number) =>
  update((s) => void (s.stock[drugId] = (s.stock[drugId] ?? 0) + qty));
