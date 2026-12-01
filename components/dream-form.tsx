"use client";

import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, Input, Toggle } from "@/components/ui";
import { t } from "@/lib/i18n/es-MX";
import type { DreamInput } from "@/lib/types";

const today = () => new Date().toLocaleDateString("en-CA");

export function DreamForm({
  initial,
  onSubmit,
  submitLabel = t.comun.guardar,
}: {
  initial?: Partial<DreamInput>;
  onSubmit: (d: DreamInput) => Promise<void>;
  submitLabel?: string;
}) {
  const [d, setD] = useState<DreamInput>({
    texto: initial?.texto ?? "",
    fecha: initial?.fecha ?? today(),
    esLucido: initial?.esLucido ?? false,
    nivelLucidez: initial?.nivelLucidez ?? null,
    nivelControl: initial?.nivelControl ?? null,
    titulo: initial?.titulo,
    etiquetas: initial?.etiquetas,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.texto.trim()) return setError("Escribe o graba tu sueño.");
    setBusy(true);
    setError("");
    try {
      await onSubmit(d);
    } catch {
      setError(t.comun.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t.diario.escribe}>
        <textarea
          className="min-h-48 rounded-xl bg-surface-2 p-3 text-foreground"
          value={d.texto}
          maxLength={20000}
          onChange={(e) => setD({ ...d, texto: e.target.value })}
        />
      </Field>
      <Field label={t.diario.fecha}>
        <Input type="date" value={d.fecha} max={today()} onChange={(e) => setD({ ...d, fecha: e.target.value })} />
      </Field>
      <Toggle checked={d.esLucido} onChange={(v) => setD({ ...d, esLucido: v, nivelLucidez: v ? d.nivelLucidez ?? 3 : null, nivelControl: v ? d.nivelControl ?? 3 : null })} label={t.diario.lucido} />
      {d.esLucido && (
        <div className="grid grid-cols-2 gap-4">
          {(["nivelLucidez", "nivelControl"] as const).map((k) => (
            <Field key={k} label={`${k === "nivelLucidez" ? t.diario.nivelLucidez : t.diario.nivelControl}: ${d[k] ?? 3}`}>
              <input type="range" min={1} max={5} step={1} value={d[k] ?? 3} onChange={(e) => setD({ ...d, [k]: Number(e.target.value) })} className="accent-[var(--accent)]" />
            </Field>
          ))}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" big disabled={busy}>
        {busy ? t.comun.cargando : submitLabel}
      </Button>
    </form>
  );
}
