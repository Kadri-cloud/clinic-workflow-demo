"use client";

import { useEffect, useRef, useState } from "react";
import { CLINIC_NAME, PRODUCT_NAME } from "@/config";
import { DOCTORS } from "@/data/catalog";
import { clock, doctor, isToday, token } from "@/lib/clinic";
import { useClinic } from "@/lib/store";
import { Logo, cx, useHydrated, useNow } from "@/components/ui";

const arabic = (s: string | number) => String(s).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);

function chime(ctx: AudioContext) {
  [784, 523].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.connect(gain).connect(ctx.destination);
    const t = ctx.currentTime + i * 0.32;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc.start(t);
    osc.stop(t + 1);
  });
}

function say(text: string, lang: string) {
  if (!("speechSynthesis" in window)) return;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (!voice && lang.startsWith("ar")) return; // no Arabic voice installed: English only
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

export default function DisplayPage() {
  return useHydrated() ? <Board /> : <div className="min-h-screen bg-board" />;
}

type Call = { token: number; room: number; at: number };

function Board() {
  const s = useClinic();
  const now = useNow(10_000);
  const audio = useRef<AudioContext | null>(null);
  const [started, setStarted] = useState(false);
  const [seenAt, setSeenAt] = useState(s.lastCall?.at ?? 0);
  const [call, setCall] = useState<Call | null>(null);

  // A doctor pressed "Call next" or "Call again" in another tab.
  if (s.lastCall && s.lastCall.at !== seenAt) {
    setSeenAt(s.lastCall.at);
    const v = s.visits.find((x) => x.id === s.lastCall!.visitId);
    if (v) setCall({ token: v.token, room: doctor(v.doctorId).room, at: s.lastCall.at });
  }

  useEffect(() => {
    if (!call) return;
    if (audio.current) {
      chime(audio.current);
      setTimeout(() => {
        say(`Token ${call.token}, please go to room ${call.room}`, "en-GB");
        say(`الرقم ${call.token}، تفضل إلى غرفة ${call.room}`, "ar-SA");
      }, 900);
    }
    const t = setTimeout(() => setCall(null), 8000);
    return () => clearTimeout(t);
  }, [call]);

  function start() {
    audio.current = new AudioContext();
    window.speechSynthesis?.getVoices();
    document.documentElement.requestFullscreen?.().catch(() => {});
    setStarted(true);
  }

  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-board text-white">
      <header className="flex items-center justify-between gap-6 px-[4vw] pt-[4vh]">
        <div className="flex items-center gap-3">
          <Logo className="size-10" />
          <div>
            <p className="font-mono text-lg font-semibold">{PRODUCT_NAME}</p>
            <p className="text-sm text-white/50">{CLINIC_NAME}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-[clamp(1.75rem,3vw,3rem)] font-semibold">{clock(now)}</p>
          <p className="text-sm text-white/50">{new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
      </header>

      <main className="grid flex-1 content-center gap-[2vw] px-[4vw] py-[5vh] md:grid-cols-3">
        {DOCTORS.map((d) => {
          const current = today.find((v) => v.doctorId === d.id && v.status === "with-doctor");
          const next = today
            .filter((v) => v.doctorId === d.id && v.status === "waiting")
            .sort((a, b) => a.token - b.token)
            .slice(0, 3);
          return (
            <section key={d.id} className="rounded-3xl border border-board-line bg-white/[0.03] p-[clamp(1.25rem,2vw,2.5rem)]">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[clamp(1.5rem,2vw,2.25rem)] font-semibold">Room {d.room}</h2>
                <p className="truncate text-[clamp(0.85rem,1vw,1.1rem)] text-white/50">{d.name}</p>
              </div>
              <p className="mt-[3vh] text-[clamp(0.7rem,0.8vw,0.9rem)] font-medium tracking-[0.25em] text-trace uppercase">Now serving</p>
              <p
                className={cx(
                  "mt-1 font-mono text-[clamp(4rem,8vw,9rem)] leading-none font-semibold tracking-tight",
                  current ? "text-white" : "text-white/15",
                )}
              >
                {current ? token(current.token) : "–––"}
              </p>
              <div className="mt-[4vh] border-t border-board-line pt-[2.5vh]">
                <p className="text-[clamp(0.7rem,0.8vw,0.9rem)] font-medium tracking-[0.25em] text-white/40 uppercase">Next</p>
                <div className="mt-3 flex min-h-10 flex-wrap gap-2">
                  {next.map((v) => (
                    <span key={v.id} className="ticket rounded-md bg-white/10 px-3 py-1.5 font-mono text-[clamp(1rem,1.4vw,1.6rem)] font-medium">
                      {token(v.token)}
                    </span>
                  ))}
                  {!next.length && <span className="self-center text-white/30">No one waiting</span>}
                </div>
              </div>
            </section>
          );
        })}
      </main>

      <Trace />
      <footer className="flex flex-wrap justify-between gap-4 px-[4vw] pt-3 pb-[4vh] text-[clamp(0.85rem,1.1vw,1.25rem)] text-white/50">
        <p>Please keep your ticket. Your number will appear here.</p>
        <p dir="rtl">يرجى الاحتفاظ بتذكرتك. سيظهر رقمك هنا.</p>
      </footer>

      {call && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-board/95" role="status" aria-live="assertive">
          <div key={call.at} className="rise grid justify-items-center text-center">
            <p className="text-[clamp(1rem,2vw,2rem)] font-medium tracking-[0.3em] text-trace uppercase">Now calling</p>
            <p className="ticket mt-[4vh] rounded-3xl bg-white px-[5vw] py-[3vh] font-mono text-[clamp(5rem,16vw,18rem)] leading-none font-bold text-board [--notch:clamp(10px,1.4vw,22px)]">
              {token(call.token)}
            </p>
            <p className="mt-[5vh] text-[clamp(2rem,5vw,5.5rem)] font-semibold">Please go to Room {call.room}</p>
            <p dir="rtl" className="mt-2 text-[clamp(1.25rem,3vw,3.25rem)] text-white/60">
              الرقم {arabic(token(call.token))} · تفضل إلى غرفة {arabic(call.room)}
            </p>
          </div>
        </div>
      )}

      {!started && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-board/90 px-6">
          <div className="grid max-w-sm justify-items-center gap-4 text-center">
            <Logo className="size-12" />
            <h1 className="text-2xl font-semibold">Queue screen</h1>
            <p className="text-white/60">
              Put this window on the waiting-room TV. Numbers and calls follow the doctors&apos; screens live, with a chime and a spoken announcement.
            </p>
            <button onClick={start} className="mt-2 rounded-xl bg-trace px-6 py-3 font-semibold text-board hover:brightness-110">
              Start with sound
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The monitor trace: one heartbeat repeated, scrolling left forever. */
function Trace() {
  const beat = "h40 l6 -14 l6 28 l5 -40 l6 34 l5 -8 h40";
  return (
    <div className="pointer-events-none h-14 overflow-hidden opacity-60" aria-hidden>
      <svg className="sweep h-full w-[200%]" viewBox="0 0 2160 60" preserveAspectRatio="none">
        <path
          d={`M0 30 ${Array(20).fill(beat).join(" ")}`}
          fill="none"
          stroke="var(--color-trace)"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
