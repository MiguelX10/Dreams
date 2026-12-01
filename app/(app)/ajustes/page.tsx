"use client";

import Link from "next/link";
import { useState } from "react";
import { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } from "firebase/auth";
import { useAuth } from "@/components/auth-provider";
import { useProfile } from "@/components/onboarding-gate";
import { Button, Card, ErrorText, Field, Heading, Input, Select, Toggle } from "@/components/ui";
import { apiFetch, apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { TONOS, VOCES, type Consentimientos, type PreferenciasVoz } from "@/lib/types";

/** Ajustes: consentimientos (SEG-04), voz (RF-03), palabra clave (RF-24), exportar/borrar (RF-04). */
export default function AjustesPage() {
  const { perfil, recargar } = useProfile();
  const { user, logout } = useAuth();
  const [c, setC] = useState<Consentimientos>(perfil!.consentimientos);
  const [p, setP] = useState<PreferenciasVoz>(perfil!.preferencias);
  const [wbtb, setWbtb] = useState(perfil!.wbtbNochesPorSemana);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [password, setPassword] = useState("");
  const [borrando, setBorrando] = useState(false);

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  };

  async function guardarConsentimientos(next: Consentimientos) {
    setC(next);
    try {
      await apiJson("/api/me/consentimientos", { method: "PUT", body: JSON.stringify(next) });
      await recargar();
      flash("Guardado");
    } catch {
      setError(t.comun.error);
    }
  }

  async function guardarPreferencias() {
    try {
      await apiJson("/api/me/preferencias", { method: "PUT", body: JSON.stringify({ preferencias: p, wbtbNochesPorSemana: wbtb }) });
      await recargar();
      flash("Guardado");
    } catch {
      setError(t.comun.error);
    }
  }

  async function exportar() {
    const res = await apiFetch("/api/me/export");
    if (!res.ok) return setError(t.comun.error);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `oneiro-mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const esPassword = user?.providerData.some((x) => x.providerId === "password");

  async function borrarCuenta() {
    if (confirmacion !== "BORRAR" || !user) return;
    setBorrando(true);
    setError("");
    try {
      // Reautenticación obligatoria para una acción irreversible.
      if (esPassword) {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? "", password));
      } else {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      }
      await user.getIdToken(true);
      await apiJson("/api/me", { method: "DELETE", body: JSON.stringify({ confirmacion: "BORRAR" }) });
      await logout();
    } catch {
      setError("No se pudo confirmar tu identidad o borrar la cuenta. Intenta de nuevo.");
      setBorrando(false);
    } finally {
      setPassword("");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Heading kicker="Tu cuenta">{t.ajustes.titulo}</Heading>
      <p aria-live="polite" className="h-5 text-sm text-accent">
        {msg}
      </p>
      <ErrorText>{error}</ErrorText>

      <Card>
        <h2 className="mb-2 font-medium">{t.ajustes.consentimientos}</h2>
        <Toggle checked={c.microfonoEnSesion} onChange={(v) => guardarConsentimientos({ ...c, microfonoEnSesion: v })} label={t.ajustes.microfono} />
        <Toggle checked={c.guardarAudio} onChange={(v) => guardarConsentimientos({ ...c, guardarAudio: v })} label={t.ajustes.guardarAudio} />
        <Toggle checked={c.mejorarModelo} onChange={(v) => guardarConsentimientos({ ...c, mejorarModelo: v })} label={t.ajustes.mejorar} />
        <Toggle checked={c.avisoSalud} onChange={(v) => guardarConsentimientos({ ...c, avisoSalud: v })} label={t.salud.acepto} description={t.salud.texto} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="font-medium">{t.ajustes.voz}</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.ajustes.voz}>
            <Select value={p.voz} onChange={(e) => setP({ ...p, voz: e.target.value as PreferenciasVoz["voz"] })}>
              {VOCES.map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.ajustes.tono}>
            <Select value={p.tono} onChange={(e) => setP({ ...p, tono: e.target.value as PreferenciasVoz["tono"] })}>
              {TONOS.map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label={`${t.ajustes.velocidad}: ${p.velocidad.toFixed(2)}×`}>
          <input type="range" min={0.6} max={1.2} step={0.05} value={p.velocidad} onChange={(e) => setP({ ...p, velocidad: Number(e.target.value) })} className="accent-[var(--accent)]" />
        </Field>
        <Field label={t.ajustes.palabraClave} hint='Ej. "Oneiro, para". Solo letras.'>
          <Input value={p.palabraClave} maxLength={20} onChange={(e) => setP({ ...p, palabraClave: e.target.value.replace(/[^\p{L} ]/gu, "") })} />
        </Field>
        <Field label={`${t.ajustes.wbtb}: ${wbtb}`}>
          <input type="range" min={1} max={7} value={wbtb} onChange={(e) => setWbtb(Number(e.target.value))} className="accent-[var(--accent)]" />
        </Field>
        <Button onClick={guardarPreferencias}>{t.comun.guardar}</Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-medium">Tus datos</h2>
        <Button variant="secondary" onClick={exportar}>
          {t.ajustes.exportar}
        </Button>
        <Link href="/privacidad" className="text-sm text-muted underline">
          {t.ajustes.privacidad}
        </Link>
      </Card>

      <Card className="flex flex-col gap-3 border border-danger/30">
        <h2 className="font-medium text-danger">{t.ajustes.borrarCuenta}</h2>
        <p className="text-sm text-muted">{t.ajustes.confirmarCuenta}</p>
        <Input value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} aria-label="Confirmación" autoComplete="off" />
        {esPassword && (
          <Field label="Tu contraseña">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        <Button variant="danger" disabled={confirmacion !== "BORRAR" || borrando || (esPassword && !password)} onClick={borrarCuenta}>
          {borrando ? t.comun.cargando : t.ajustes.borrarCuenta}
        </Button>
      </Card>

      <Button variant="ghost" onClick={logout}>
        {t.comun.salir}
      </Button>
    </div>
  );
}
