"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/components/onboarding-gate";
import { Button, Card, ErrorText, Field, Heading, Select, Toggle } from "@/components/ui";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { AMBIENTES, TECNICAS, type SessionInput, type WbtbConfig } from "@/lib/types";
import { wbtbWakeTime } from "@/lib/wbtb";

const AMBIENTE_LABEL: Record<SessionInput["ambiente"], string> = {
  ninguno: "Ninguno",
  "ruido-rosa": "Ruido suave",
  lluvia: "Lluvia",
  olas: "Olas",
};

const DESCRIPCION: Record<SessionInput["tecnica"], string> = {
  MILD: "Intención y visualización antes de dormir. Ideal para empezar.",
  WBTB: "Despertar a mitad de la noche y volver a dormir con intención.",
  WILD: "Entrar al sueño desde la vigilia. Avanzado.",
  SSILD: "Ciclos de atención a vista, oído y tacto.",
};

/** Configurar sesión (RF-11, SRS §6.1). */
export default function NuevaSesionPage() {
  const router = useRouter();
  const { perfil } = useProfile();
  const [s, setS] = useState<SessionInput>({
    tecnica: "MILD",
    duracionMin: 20,
    escuchaActiva: Boolean(perfil?.consentimientos.microfonoEnSesion),
    ambiente: "ruido-rosa",
  });
  const [wbtb, setWbtb] = useState<WbtbConfig>({
    horaAlarma: wbtbWakeTime(perfil?.horaDormir ?? "23:00", 5),
    vigiliaMin: 15,
    siguiente: "MILD",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const requiereSalud = (s.tecnica === "WBTB" || s.tecnica === "WILD") && !perfil?.consentimientos.avisoSalud;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (requiereSalud) return setError(t.sesion.avisoSalud);
    setBusy(true);
    setError("");
    try {
      const { id } = await apiJson<{ id: string }>("/api/session", { method: "POST", body: JSON.stringify(s.tecnica === "WBTB" ? { ...s, wbtb } : s) });
      router.push(`/sesion/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.comun.error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Heading kicker="Esta noche">{t.sesion.configurar}</Heading>
      <Card className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-2 text-sm text-muted">{t.sesion.tecnica}</legend>
          <div className="grid grid-cols-2 gap-2">
            {TECNICAS.map((x) => (
              <label
                key={x}
                className={`cursor-pointer rounded-2xl p-3 ring-1 transition-all ${s.tecnica === x ? "bg-accent/15 ring-accent/60 glow" : "bg-white/[0.04] ring-border hover:bg-white/[0.07]"}`}
              >
                <input type="radio" name="tecnica" value={x} checked={s.tecnica === x} onChange={() => setS({ ...s, tecnica: x })} className="sr-only" />
                <span className="font-display text-lg">{x}</span>
                <span className="mt-1 block text-xs text-muted">{DESCRIPCION[x]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {s.tecnica === "WBTB" && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-2 p-3">
            <Field label="Alarma" hint="Por defecto 5 h después de tu hora de dormir">
              <input
                type="time"
                className="min-h-11 rounded-xl bg-surface px-3"
                value={wbtb.horaAlarma}
                onChange={(e) => setWbtb({ ...wbtb, horaAlarma: e.target.value })}
              />
            </Field>
            <Field label={`Vigilia: ${wbtb.vigiliaMin} min`}>
              <input
                type="range"
                min={10}
                max={30}
                step={5}
                value={wbtb.vigiliaMin}
                onChange={(e) => setWbtb({ ...wbtb, vigiliaMin: Number(e.target.value) })}
                className="accent-[var(--accent)]"
              />
            </Field>
            <Field label="Después">
              <Select value={wbtb.siguiente} onChange={(e) => setWbtb({ ...wbtb, siguiente: e.target.value as WbtbConfig["siguiente"] })}>
                <option value="MILD">MILD</option>
                <option value="WILD">WILD</option>
              </Select>
            </Field>
            <p className="col-span-2 text-xs text-muted">Máximo {perfil?.wbtbNochesPorSemana ?? 3} noches por semana para cuidar tu descanso.</p>
          </div>
        )}
        <Field label={`${t.sesion.duracion}: ${s.duracionMin}`}>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={s.duracionMin}
            onChange={(e) => setS({ ...s, duracionMin: Number(e.target.value) })}
            className="accent-[var(--accent)]"
          />
        </Field>
        <Field label={t.sesion.ambiente}>
          <Select value={s.ambiente} onChange={(e) => setS({ ...s, ambiente: e.target.value as SessionInput["ambiente"] })}>
            {AMBIENTES.map((a) => (
              <option key={a} value={a}>
                {AMBIENTE_LABEL[a]}
              </option>
            ))}
          </Select>
        </Field>
        <Toggle
          checked={s.escuchaActiva}
          onChange={(v) => setS({ ...s, escuchaActiva: v })}
          label={t.sesion.escucha}
          description={perfil?.consentimientos.microfonoEnSesion ? t.sesion.escuchaDesc : "Primero activa el permiso de micrófono en Ajustes."}
        />
      </Card>
      {requiereSalud && <p className="text-sm text-danger">{t.sesion.avisoSalud}</p>}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" big disabled={busy || requiereSalud}>
        {busy ? t.sesion.preparando : t.sesion.iniciar}
      </Button>
      <p className="text-xs text-muted">
        Consejo: deja el celular conectado a la corriente, con la pantalla encendida en brillo mínimo. En iPhone, instala Oneiro
        en la pantalla de inicio para que el micrófono siga activo.
      </p>
    </form>
  );
}
