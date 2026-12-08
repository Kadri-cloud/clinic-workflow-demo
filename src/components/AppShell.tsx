"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ConciergeBell, FlaskConical, LayoutGrid, MonitorPlay, Pill, Receipt, RotateCcw, Stethoscope } from "lucide-react";
import { CLINIC_NAME, PRODUCT_NAME } from "@/config";
import { clock, isToday } from "@/lib/clinic";
import { resetDemo, useClinic } from "@/lib/store";
import { Logo, cx, useHydrated, useNow } from "./ui";

export function AppShell({ children }: { children: ReactNode }) {
  if (!useHydrated())
    return (
      <div className="grid min-h-screen place-items-center">
        <Logo className="size-9 animate-pulse" />
      </div>
    );
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const s = useClinic();
  const path = usePathname();
  const now = useNow(15_000);
  const today = s.visits.filter((v) => isToday(v.checkedInAt, now));

  // Each tab shows the work waiting at that desk.
  const nav = [
    {
      href: "/front-desk",
      label: "Front desk",
      icon: ConciergeBell,
      count: s.appointments.filter((a) => a.status === "booked" && isToday(a.at, now) && a.at <= now + 30 * 60_000).length,
    },
    { href: "/doctor", label: "Doctor", icon: Stethoscope, count: today.filter((v) => v.status === "waiting").length },
    { href: "/lab", label: "Lab", icon: FlaskConical, count: today.flatMap((v) => v.labs).filter((l) => l.value === null).length },
    { href: "/pharmacy", label: "Pharmacy", icon: Pill, count: today.filter((v) => v.status === "done" && v.rx.length && !v.dispensedAt).length },
    { href: "/billing", label: "Billing", icon: Receipt, count: today.filter((v) => v.status === "done" && !v.paidAt).length },
    { href: "/overview", label: "Overview", icon: LayoutGrid, count: 0 },
  ];

  function reset() {
    if (window.confirm("Reset the demo to this morning's patients? Changes made today will be lost.")) resetDemo();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
          <Link href="/front-desk" className="flex items-center gap-2.5">
            <Logo />
            <span className="font-mono text-[15px] font-semibold tracking-tight">{PRODUCT_NAME}</span>
          </Link>
          <span className="hidden h-5 w-px bg-line xl:block" />
          <span className="hidden text-[13px] text-muted xl:block">{CLINIC_NAME}</span>

          <nav className="order-last -mx-1 flex w-full gap-0.5 overflow-x-auto md:order-none md:mx-auto md:w-auto">
            {nav.map(({ href, label, icon: Icon, count }) => {
              const active = path.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors",
                    active ? "bg-wash text-primary" : "text-muted hover:bg-paper hover:text-ink",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                  {count > 0 && (
                    <span
                      className={cx(
                        "grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 font-mono text-[10px] font-semibold",
                        active ? "bg-primary text-white" : "bg-ink/[0.07] text-ink",
                      )}
                    >
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <span className="mr-2 hidden font-mono text-[13px] tabular-nums text-muted sm:block">{clock(now)}</span>
            <Link
              href="/display"
              target="_blank"
              className="flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-[13px] font-medium hover:border-faint hover:bg-paper"
            >
              <MonitorPlay className="size-4" aria-hidden />
              Queue screen
            </Link>
            <button
              onClick={reset}
              title="Reset demo"
              aria-label="Reset demo"
              className="grid size-9 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</main>
    </>
  );
}
