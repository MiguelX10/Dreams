"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { apiJson } from "@/lib/api-client";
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

/** Progreso (RF-32, RF-33, RF-08). */
export default function ProgresoPage() {
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    apiJson<Stats>("/api/stats").then(setS).catch(() => setError(true));
  }, []);

  if (error) return <p className="text-danger">{t.comun.error}</p>;
  if (!s) return <p className="text-muted">{t.comun.cargando}</p>;

  const max = Math.max(1, ...s.semanas.map((w) => w.registrados));

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">{t.nav.progreso}</h1>
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Racha", `${s.racha}`],
          ["Sueños", `${s.total}`],
          ["Lúcidos", `${s.lucidos}`],
        ].map(([k, v]) => (
          <Card key={k} className="text-center">
            <p className="text-3xl font-semibold" data-count={v}>
              {v}
            </p>
            <p className="text-sm text-muted">{k}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 font-medium">Sueños por semana</h2>
        <div className="flex h-40 items-end gap-2" role="img" aria-label="Sueños registrados y lúcidos en las últimas 8 semanas">
          {s.semanas.map((w) => (
            <div key={w.semana} className="flex flex-1 flex-col items-center gap-1">
              <div className="relative flex w-full flex-1 items-end">
                <div className="bar w-full rounded-t-md bg-surface-2" style={{ height: `${(w.registrados / max) * 100}%` }}>
                  <div className="w-full rounded-t-md bg-accent" style={{ height: w.registrados ? `${(w.lucidos / w.registrados) * 100}%` : 0 }} />
                </div>
              </div>
              <span className="text-[10px] text-muted">{w.semana.slice(5)}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          Tasa de recuerdo esta semana: {pct(s.semanas.at(-1)?.tasaRecuerdo ?? 0)} · <span className="text-accent">■</span> lúcidos
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-medium">Técnicas que mejor te funcionan</h2>
        {s.tecnicas.length === 0 ? (
          <p className="text-muted">Haz algunas sesiones para comparar.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr>
                <th className="text-left font-normal">Técnica</th>
                <th className="text-right font-normal">Noches</th>
                <th className="text-right font-normal">Con lucidez</th>
              </tr>
            </thead>
            <tbody>
              {s.tecnicas.map((x) => (
                <tr key={x.tecnica}>
                  <td className="py-1">{x.tecnica}</td>
                  <td className="text-right">{x.noches}</td>
                  <td className="text-right">{pct(x.tasa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-medium">Tus dream signs</h2>
        {s.dreamSigns.length === 0 ? (
          <p className="text-muted">Aparecerán cuando algo se repita en tus sueños.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {s.dreamSigns.map((d) => (
              <li key={d.nombre} className="rounded-full bg-surface-2 px-3 py-1 text-sm">
                {d.nombre} <span className="text-muted">×{d.apariciones}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
