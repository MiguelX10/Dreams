"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "@/lib/motion";
import { t } from "@/lib/i18n/es-MX";

const NAV = [
  { href: "/inicio", label: t.nav.inicio, icon: "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { href: "/diario", label: t.nav.diario, icon: "M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11" },
  { href: "/sesion/nueva", label: t.nav.sesion, icon: "M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" },
  { href: "/progreso", label: t.nav.progreso, icon: "M4 20V10m6 10V4m6 16v-7m4 7H2" },
  { href: "/ajustes", label: t.nav.ajustes, icon: "M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14.5 3h-5l-.4 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2l.4 2.6h5l.4-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" },
] as const;

/** Barra inferior con indicador que se desliza hacia la sección activa. */
export function AppNav() {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const active = NAV.findIndex((n) => pathname === n.href || pathname.startsWith(n.href.replace("/nueva", "")));

  useEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    const el = list.children[active + 1] as HTMLElement | undefined; // +1: el primer hijo es la píldora
    if (!el) {
      gsap.to(pill, { autoAlpha: 0, duration: 0.2 });
      return;
    }
    const vars = { x: el.offsetLeft, width: el.offsetWidth, autoAlpha: 1 };
    if (reducedMotion()) gsap.set(pill, vars);
    else gsap.to(pill, { ...vars, duration: 0.6, ease: "elastic.out(1, 0.75)" });
  }, [active]);

  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <ul ref={listRef} className="glass relative mx-auto flex max-w-xl justify-between rounded-3xl p-1.5">
        <span ref={pillRef} aria-hidden className="absolute left-0 top-1.5 bottom-1.5 invisible rounded-2xl bg-accent/15 ring-1 ring-accent/30" />
        {NAV.map((n, i) => (
          <li key={n.href} className="relative flex-1">
            <Link
              href={n.href}
              aria-current={i === active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${i === active ? "text-accent" : "text-muted hover:text-foreground"}`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={n.icon} />
              </svg>
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
