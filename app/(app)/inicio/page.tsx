"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfile } from "@/components/onboarding-gate";
import { useAuth } from "@/components/auth-provider";
import { Button, Card } from "@/components/ui";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";

interface Stats {
  racha: number;
  recientes: { id: string; titulo: string; fecha: string; esLucido: boolean }[];
}

/** Inicio (SRS §6.1): racha, próxima sesión y botón grande "Grabar sueño". */
export default function InicioPage() {
  const { perfil } = useProfile();
  const { logout } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    apiJson<Stats>("/api/stats?resumen=1").then(setStats).catch(() => setStats({ racha: 0, recientes: [] }));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {t.inicio.hola}
          {perfil?.nombre ? `, ${perfil.nombre}` : ""}
        </h1>
        <Button variant="ghost" onClick={logout}>
          {t.comun.salir}
        </Button>
      </header>

      <Link
        href="/diario/nuevo?grabar=1"
        className="flex min-h-32 items-center justify-center rounded-3xl bg-accent text-2xl font-semibold text-background"
      >
        {t.inicio.grabar}
      </Link>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <p className="text-sm text-muted">{t.inicio.racha}</p>
          <p className="text-3xl font-semibold">
            {stats?.racha ?? "–"} <span className="text-base text-muted">{t.inicio.noches}</span>
          </p>
        </Card>
        <Card className="flex items-center">
          <Link href="/sesion/nueva" className="w-full">
            <Button variant="secondary" big className="w-full">
              {t.inicio.nuevaSesion}
            </Button>
          </Link>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-medium">{t.inicio.ultimos}</h2>
        {stats && stats.recientes.length === 0 && <p className="text-muted">{t.inicio.vacio}</p>}
        <ul className="flex flex-col gap-2">
          {stats?.recientes.map((s) => (
            <li key={s.id}>
              <Link href={`/diario/${s.id}`} className="flex justify-between rounded-xl px-2 py-2 hover:bg-surface-2">
                <span>
                  {s.esLucido && <span className="mr-2 text-accent">✦</span>}
                  {s.titulo}
                </span>
                <span className="text-sm text-muted">{s.fecha}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
