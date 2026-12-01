"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, Heading, Input, Toggle } from "@/components/ui";
import { Reveal } from "@/components/motion/reveal";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import type { Sueno } from "@/lib/types";

/** Lista del diario con búsqueda y filtros (RF-10). */
export default function DiarioPage() {
  const [q, setQ] = useState("");
  const [lucido, setLucido] = useState(false);
  const [suenos, setSuenos] = useState<Sueno[] | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      const p = new URLSearchParams();
      if (q.trim()) p.set("q", q.trim());
      if (lucido) p.set("lucido", "1");
      apiJson<{ suenos: Sueno[] }>(`/api/dreams?${p}`)
        .then((r) => setSuenos(r.suenos))
        .catch(() => setSuenos([]));
    }, 300);
    return () => clearTimeout(id);
  }, [q, lucido]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <Heading kicker="Tus noches">{t.diario.titulo}</Heading>
        <Link href="/diario/nuevo" className="shine glow rounded-2xl bg-accent px-4 py-2.5 font-medium text-[#120f2a]">
          + {t.diario.nuevo}
        </Link>
      </header>
      <Input type="search" placeholder="Buscar…" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} aria-label="Buscar sueños" />
      <Toggle checked={lucido} onChange={setLucido} label="Solo lúcidos" />
      {suenos === null && <p className="text-muted">{t.comun.cargando}</p>}
      {suenos?.length === 0 && <p className="text-muted">{t.inicio.vacio}</p>}
      <Reveal deps={[suenos]} stagger={0.05}>
      <ul className="flex flex-col gap-3">
        {suenos?.map((s) => (
          <li key={s.id}>
            <Link href={`/diario/${s.id}`} className="block transition-transform hover:-translate-y-0.5">
              <Card className="hover:bg-surface-2">
                <div className="flex justify-between gap-2">
                  <h2 className="font-medium">
                    {s.esLucido && <span className="mr-2 text-accent">✦</span>}
                    {s.titulo}
                  </h2>
                  <span className="text-sm text-muted">{s.fecha}</span>
                </div>
                {s.resumen && <p className="mt-1 text-sm text-muted">{s.resumen}</p>}
                {s.etiquetas.length > 0 && (
                  <p className="mt-2 flex flex-wrap gap-1">
                    {s.etiquetas.slice(0, 6).map((e) => (
                      <span key={e} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">
                        {e}
                      </span>
                    ))}
                  </p>
                )}
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      </Reveal>
    </div>
  );
}
