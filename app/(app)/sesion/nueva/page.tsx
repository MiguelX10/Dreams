"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/components/onboarding-gate";
import { Button, Card, ErrorText, Field, Select, Toggle } from "@/components/ui";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { AMBIENTES, TECNICAS, type SessionInput } from "@/lib/types";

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const requiereSalud = (s.tecnica === "WBTB" || s.tecnica === "WILD") && !perfil?.consentimientos.avisoSalud;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (requiereSalud) return setError(t.sesion.avisoSalud);
    setBusy(true);
    setError("");
    try {
      const { id } = await apiJson<{ id: string }>("/api/session", { method: "POST", body: JSON.stringify(s) });
      router.push(`/sesion/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.comun.error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t.sesion.configurar}</h1>
      <Card className="flex flex-col gap-4">
        <Field label={t.sesion.tecnica} hint={DESCRIPCION[s.tecnica]}>
          <Select value={s.tecnica} onChange={(e) => setS({ ...s, tecnica: e.target.value as SessionInput["tecnica"] })}>
            {TECNICAS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </Field>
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
                {a === "ninguno" ? "Ninguno" : a === "ruido-rosa" ? "Ruido rosa" : "Lluvia"}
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
