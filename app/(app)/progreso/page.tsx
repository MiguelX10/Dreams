"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Heading } from "@/components/ui";
import { CountUp } from "@/components/motion/count-up";
import { apiJson } from "@/lib/api-client";
import { gsap, reducedMotion, useGSAP } from "@/lib/motion";
import { t } from "@/lib/i18n/es-MX";
import type { WeekStats } from "@/lib/stats";

interface Stats {
  racha: number;
  total: number;
  lucidos: number;
  semanas: WeekStats[];
  tecnicas: { tecnica: string; noches: number; lucidas: number; tasa: number }[];
  dreamSigns: { nombre: string; apariciones: number }[];
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Progreso (RF-32, RF-33, RF-08). Las barras crecen con GSAP (sin estilos inline en el HTML). */
export default function ProgresoPage() {
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const chart = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiJson<Stats>("/api/stats").then(setS).catch(() => setError(true));
  }, []);

  useGSAP(
    () => {
      if (!s) return;
      const max = Math.max(1, ...s.semanas.map((w) => w.registrados));
      const bars = gsap.utils.toArray<HTMLElement>(".bar", chart.current);
      const fills = gsap.utils.toArray<HTMLElement>(".bar-fill", chart.current);
      const tasas = gsap.utils.toArray<HTMLElement>(".tasa", chart.current);
      const d = reducedMotion() ? 0 : 1.2;
      bars.forEach((b, i) => gsap.fromTo(b, { height: "0%" }, { height: `${(s.semanas[i].registrados / max) * 100}%`, duration: d, delay: i * 0.06, ease: "power3.out" }));
      fills.forEach((f, i) => {
        const w = s.semanas[i];
        gsap.fromTo(f, { height: "0%" }, { height: w.registrados ? `${(w.lucidos / w.registrados) * 100}%` : "0%", duration: d, delay: 0.5 + i * 0.06 });
      });
      tasas.forEach((el, i) => gsap.fromTo(el, { width: "0%" }, { width: `${s.tecnicas[i].tasa * 100}%`, duration: d, delay: 0.3 + i * 0.1 }));
      if (!reducedMotion()) gsap.from(".sign", { scale: 0.6, autoAlpha: 0, stagger: 0.05, ease: "back.out(2.5)", duration: 0.7, delay: 0.4 });
    },
    { scope: chart, dependencies: [s] },
  );

  if (error) return <p className="text-danger">{t.comun.error}</p>;
  if (!s) return <p className="text-muted">{t.comun.cargando}</p>;

  return (
    <div ref={chart} className="flex flex-col gap-5">
      <Heading kicker="Tu camino">{t.nav.progreso}</Heading>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ["Racha", s.racha],
            ["Sueños", s.total],
            ["Lúcidos", s.lucidos],
          ] as const
        ).map(([k, v]) => (
          <Card key={k} className="text-center">
            <CountUp value={v} className="font-display text-4xl" />
            <p className="text-sm text-muted">{k}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 font-display text-xl">Sueños por semana</h2>
        <div className="flex h-44 items-end gap-2" role="img" aria-label="Sueños registrados y lúcidos en las últimas 8 semanas">
          {s.semanas.map((w) => (
            <div key={w.semana} className="flex h-full flex-1 flex-col items-center gap-1.5">
              <div className="flex w-full flex-1 items-end">
                <div className="bar flex w-full items-end overflow-hidden rounded-t-lg bg-white/10" title={`${w.registrados} sueños, ${w.lucidos} lúcidos`}>
                  <div className="bar-fill w-full rounded-t-lg bg-gradient-to-t from-accent-deep to-accent" />
                </div>
              </div>
              <span className="text-[10px] text-muted">{w.semana.slice(5)}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          Recuerdo esta semana: {pct(s.semanas.at(-1)?.tasaRecuerdo ?? 0)} · <span className="text-accent">■</span> lúcidos
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-display text-xl">Técnicas que mejor te funcionan</h2>
        {s.tecnicas.length === 0 ? (
          <p className="text-muted">Haz algunas sesiones para comparar.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {s.tecnicas.map((x) => (
              <li key={x.tecnica}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{x.tecnica}</span>
                  <span className="text-muted">
                    {pct(x.tasa)} · {x.noches} noches
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="tasa h-full rounded-full bg-gradient-to-r from-accent-deep to-accent" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-display text-xl">Tus dream signs</h2>
        {s.dreamSigns.length === 0 ? (
          <p className="text-muted">Aparecerán cuando algo se repita en tus sueños.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {s.dreamSigns.map((d) => (
              <li key={d.nombre} className="sign rounded-full bg-accent/10 px-3 py-1 text-sm ring-1 ring-accent/25">
                {d.nombre} <span className="text-muted">×{d.apariciones}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
