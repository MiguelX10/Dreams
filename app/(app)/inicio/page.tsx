"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/components/onboarding-gate";
import { Card, Heading } from "@/components/ui";
import { CountUp } from "@/components/motion/count-up";
import { Moon } from "@/components/motion/moon";
import { Reveal } from "@/components/motion/reveal";
import { apiJson } from "@/lib/api-client";
import { gsap, reducedMotion, useGSAP } from "@/lib/motion";
import { t } from "@/lib/i18n/es-MX";

interface Stats {
  racha: number;
  recientes: { id: string; titulo: string; fecha: string; esLucido: boolean }[];
}

function saludo() {
  const h = new Date().getHours();
  return h < 6 ? "Buenas noches" : h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

/** Inicio (SRS §6.1): racha, próxima sesión y botón grande "Grabar sueño". */
export default function InicioPage() {
  const { perfil } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const recordRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    apiJson<Stats>("/api/stats?resumen=1").then(setStats).catch(() => setStats({ racha: 0, recientes: [] }));
  }, []);

  // Ondas suaves alrededor del botón de grabar.
  useGSAP(
    () => {
      if (reducedMotion()) return;
      gsap.utils.toArray<HTMLElement>(".ripple").forEach((r, i) =>
        gsap.fromTo(r, { scale: 0.85, opacity: 0.5 }, { scale: 1.25, opacity: 0, duration: 3.2, repeat: -1, delay: i * 1.05, ease: "sine.out" }),
      );
    },
    { scope: recordRef },
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Heading kicker={saludo()}>
          Hola{perfil?.nombre ? `, ${perfil.nombre}` : ""}
        </Heading>
        <Moon size={72} />
      </div>

      <Link ref={recordRef} data-reveal href="/diario/nuevo?grabar=1" className="relative isolate block">
        <span className="ripple absolute inset-0 -z-10 rounded-[2rem] ring-2 ring-accent/40" />
        <span className="ripple absolute inset-0 -z-10 rounded-[2rem] ring-2 ring-accent/30" />
        <span className="ripple absolute inset-0 -z-10 rounded-[2rem] ring-2 ring-accent/20" />
        <span className="shine glow flex min-h-36 flex-col items-center justify-center gap-1 rounded-[2rem] bg-gradient-to-br from-[#d8ccff] via-accent to-accent-deep text-[#120f2a]">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden>
            <path d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 006 6.9V21h2v-2.1A7 7 0 0019 12z" />
          </svg>
          <span className="font-display text-2xl">{t.inicio.grabar}</span>
          <span className="text-sm opacity-70">Cuéntalo antes de que se esfume</span>
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <p className="text-sm text-muted">{t.inicio.racha}</p>
          <p className="mt-1 font-display text-4xl">
            {stats ? <CountUp value={stats.racha} /> : "–"} <span className="text-base text-muted">{t.inicio.noches}</span>
          </p>
        </Card>
        <Link href="/sesion/nueva" className="group" data-reveal>
          <section className="glass flex h-full flex-col justify-between rounded-3xl p-5 transition-colors group-hover:bg-surface-2">
            <p className="text-sm text-muted">Esta noche</p>
            <p className="font-display text-xl">
              {t.inicio.nuevaSesion} <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
            </p>
          </section>
        </Link>
      </div>

      <Card>
        <h2 className="mb-3 font-display text-xl">{t.inicio.ultimos}</h2>
        {stats && stats.recientes.length === 0 && <p className="text-muted">{t.inicio.vacio}</p>}
        <Reveal deps={[stats]} stagger={0.06}>
          <ul className="flex flex-col gap-1">
            {stats?.recientes.map((s) => (
              <li key={s.id} data-reveal>
                <Link href={`/diario/${s.id}`} className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-2">
                  <span>
                    {s.esLucido && <span className="mr-2 text-accent">✦</span>}
                    {s.titulo}
                  </span>
                  <span className="text-sm text-muted">{s.fecha}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </Card>
    </div>
  );
}
