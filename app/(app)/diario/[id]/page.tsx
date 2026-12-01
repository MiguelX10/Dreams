"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui";
import { DreamForm } from "@/components/dream-form";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import type { Sueno } from "@/lib/types";

export default function SuenoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [sueno, setSueno] = useState<Sueno | null>(null);
  const [error, setError] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    apiJson<{ sueno: Sueno }>(`/api/dreams/${encodeURIComponent(id)}`)
      .then((r) => setSueno(r.sueno))
      .catch(() => setError(true));
  }, [id]);

  async function borrar() {
    if (!window.confirm(t.diario.confirmarBorrar)) return;
    await apiJson(`/api/dreams/${encodeURIComponent(id)}`, { method: "DELETE" });
    router.replace("/diario");
  }

  if (error) return <p className="text-danger">{t.comun.error}</p>;
  if (!sueno) return <p className="text-muted">{t.comun.cargando}</p>;

  if (editando) {
    return (
      <DreamForm
        initial={sueno}
        onSubmit={async (d) => {
          await apiJson(`/api/dreams/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(d) });
          setSueno({ ...sueno, ...d, titulo: d.titulo ?? sueno.titulo });
          setEditando(false);
        }}
      />
    );
  }

  return (
    <article className="flex flex-col gap-4">
      <header data-reveal>
        <p className="text-sm text-muted">{sueno.fecha}</p>
        <h1 className="font-display text-3xl">
          {sueno.esLucido && <span className="mr-2 text-accent">✦</span>}
          {sueno.titulo}
        </h1>
      </header>
      {sueno.resumen && <p className="italic text-muted">{sueno.resumen}</p>}
      <Card>
        <p className="whitespace-pre-wrap">{sueno.texto}</p>
      </Card>
      {sueno.esLucido && (
        <p className="text-sm text-muted">
          {t.diario.nivelLucidez}: {sueno.nivelLucidez} · {t.diario.nivelControl}: {sueno.nivelControl}
        </p>
      )}
      {sueno.emociones.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">{t.diario.emociones}: </span>
          {sueno.emociones.join(", ")}
        </p>
      )}
      {sueno.etiquetas.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">{t.diario.etiquetas}: </span>
          {sueno.etiquetas.join(", ")}
        </p>
      )}
      <div className="flex gap-3">
        <Button variant="secondary" onClick={() => setEditando(true)}>
          {t.comun.editar}
        </Button>
        <Button variant="danger" onClick={borrar}>
          {t.comun.borrar}
        </Button>
      </div>
    </article>
  );
}
