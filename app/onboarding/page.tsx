"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/require-auth";
import { Button, Card, ErrorText, Field, Heading, Input, Select, Toggle } from "@/components/ui";
import { Reveal } from "@/components/motion/reveal";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { NIVELES, type Consentimientos, type Onboarding } from "@/lib/types";

/** Onboarding (RF-02) con aviso de salud (BIE-01) y consentimientos separados (SEG-04). */
export default function OnboardingPage() {
  return (
    <RequireAuth>
      <OnboardingForm />
    </RequireAuth>
  );
}

function OnboardingForm() {
  const router = useRouter();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [o, setO] = useState<Onboarding>({
    nombre: "",
    zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Mexico_City",
    horaDormir: "23:00",
    horaDespertar: "07:00",
    frecuenciaRecuerdo: "a-veces",
    nivel: "principiante",
    objetivos: [],
  });
  const [objetivo, setObjetivo] = useState("");
  const [c, setC] = useState<Consentimientos>({
    microfonoEnSesion: false,
    guardarAudio: false,
    mejorarModelo: false,
    avisoSalud: false,
    avisoPrivacidad: false,
  });

  function next(e: FormEvent) {
    e.preventDefault();
    if (!o.nombre.trim()) return setError("Escribe tu nombre o apodo.");
    setError("");
    setPaso(2);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!c.avisoPrivacidad) return setError("Necesitas aceptar el aviso de privacidad para continuar.");
    setBusy(true);
    setError("");
    try {
      const objetivos = objetivo
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);
      await apiJson("/api/me/onboarding", {
        method: "POST",
        body: JSON.stringify({ onboarding: { ...o, objetivos }, consentimientos: c }),
      });
      router.replace("/inicio");
    } catch {
      setError(t.comun.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Reveal deps={[paso]} className="mx-auto flex w-full max-w-xl flex-col gap-5 p-5 pt-10">
      <Heading kicker={`Paso ${paso} de 2`}>Bienvenido a Oneiro</Heading>
      {paso === 1 ? (
        <Card>
          <form className="flex flex-col gap-4" onSubmit={next}>
            <Field label="¿Cómo te llamamos?">
              <Input value={o.nombre} maxLength={60} onChange={(e) => setO({ ...o, nombre: e.target.value })} autoComplete="given-name" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Te duermes a las">
                <Input type="time" value={o.horaDormir} onChange={(e) => setO({ ...o, horaDormir: e.target.value })} />
              </Field>
              <Field label="Te despiertas a las">
                <Input type="time" value={o.horaDespertar} onChange={(e) => setO({ ...o, horaDespertar: e.target.value })} />
              </Field>
            </div>
            <Field label="¿Qué tan seguido recuerdas tus sueños?">
              <Select value={o.frecuenciaRecuerdo} onChange={(e) => setO({ ...o, frecuenciaRecuerdo: e.target.value as Onboarding["frecuenciaRecuerdo"] })}>
                <option value="nunca">Casi nunca</option>
                <option value="a-veces">A veces</option>
                <option value="casi-siempre">Casi siempre</option>
                <option value="siempre">Siempre</option>
              </Select>
            </Field>
            <Field label="Experiencia con sueños lúcidos">
              <Select value={o.nivel} onChange={(e) => setO({ ...o, nivel: e.target.value as Onboarding["nivel"] })}>
                {NIVELES.map((n) => (
                  <option key={n} value={n}>
                    {n[0].toUpperCase() + n.slice(1)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="¿Qué te gustaría lograr? (separa con comas)">
              <Input value={objetivo} maxLength={600} onChange={(e) => setObjetivo(e.target.value)} placeholder="volar, recordar más sueños…" />
            </Field>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" big>
              {t.comun.continuar}
            </Button>
          </form>
        </Card>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <Card>
            <h2 className="mb-2 font-medium">{t.salud.titulo}</h2>
            <p className="text-sm text-muted">{t.salud.texto}</p>
            <Toggle checked={c.avisoSalud} onChange={(v) => setC({ ...c, avisoSalud: v })} label={t.salud.acepto} />
          </Card>
          <Card>
            <h2 className="mb-2 font-medium">{t.ajustes.consentimientos}</h2>
            <p className="mb-2 text-sm text-muted">Cada permiso es independiente y puedes cambiarlo cuando quieras en Ajustes.</p>
            <Toggle checked={c.microfonoEnSesion} onChange={(v) => setC({ ...c, microfonoEnSesion: v })} label={t.ajustes.microfono} description={t.sesion.escuchaDesc} />
            <Toggle checked={c.guardarAudio} onChange={(v) => setC({ ...c, guardarAudio: v })} label={t.ajustes.guardarAudio} />
            <Toggle checked={c.mejorarModelo} onChange={(v) => setC({ ...c, mejorarModelo: v })} label={t.ajustes.mejorar} />
            <Toggle
              checked={c.avisoPrivacidad}
              onChange={(v) => setC({ ...c, avisoPrivacidad: v })}
              label="Leí y acepto el aviso de privacidad"
              description="Disponible en /privacidad"
            />
          </Card>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => setPaso(1)}>
              {t.comun.volver}
            </Button>
            <Button type="submit" big disabled={busy} className="flex-1">
              {t.comun.guardar}
            </Button>
          </div>
        </form>
      )}
    </Reveal>
  );
}
