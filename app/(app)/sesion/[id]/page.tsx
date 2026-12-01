"use client";

import { use, useEffect, useState } from "react";
import { useProfile } from "@/components/onboarding-gate";
import { SessionRunner, type SessionData } from "@/components/session-runner";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import type { Ambiente } from "@/lib/voice/player";

interface ApiSession {
  sesion: { id: string; tecnica: string; escuchaActiva: boolean; resultado: string; guion: SessionData["guion"] } & { ambiente?: Ambiente; wbtb?: SessionData["wbtb"] };
}

export default function SesionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { perfil } = useProfile();
  const [data, setData] = useState<SessionData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    apiJson<ApiSession>(`/api/session/${encodeURIComponent(id)}`)
      .then(({ sesion }) =>
        setData({
          id: sesion.id,
          tecnica: sesion.tecnica,
          escuchaActiva: sesion.escuchaActiva,
          ambiente: sesion.ambiente ?? "ninguno",
          velocidad: perfil?.preferencias.velocidad ?? 1,
          wbtb: sesion.wbtb ?? null,
          guion: sesion.guion,
        }),
      )
      .catch(() => setError(true));
  }, [id, perfil?.preferencias.velocidad]);

  if (error) return <p className="text-danger">{t.comun.error}</p>;
  if (!data || !perfil) return <p className="text-muted">{t.comun.cargando}</p>;
  return <SessionRunner data={data} />;
}
