"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth-provider";
import { Button, Card, ErrorText } from "@/components/ui";
import { Moon } from "@/components/motion/moon";
import { Reveal } from "@/components/motion/reveal";
import { t } from "@/lib/i18n/es-MX";

/**
 * Inicio de sesión SOLO con Google (decisión D-05): sin contraseñas propias que
 * se puedan filtrar o adivinar; Google aporta verificación en dos pasos y
 * detección de accesos sospechosos.
 */
function authMessage(err: unknown): string {
  const code = err instanceof FirebaseError ? err.code : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  if (code === "auth/popup-blocked") return t.auth.popupBloqueado;
  if (code === "auth/too-many-requests") return t.auth.demasiados;
  if (code === "auth/network-request-failed") return t.auth.sinRed;
  return t.comun.error;
}

export default function EntrarPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/inicio");
  }, [user, loading, router]);

  async function google() {
    setError("");
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth(), provider);
      router.replace("/inicio");
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Reveal className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div data-reveal className="flex flex-col items-center gap-2 text-center">
        <Moon size={120} />
        <h1 className="font-display text-4xl">{t.auth.titulo}</h1>
        <p className="text-muted">{t.app.lema}</p>
      </div>
      <Card className="flex flex-col gap-4">
        <Button big onClick={google} disabled={busy} className="flex items-center justify-center gap-3">
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path fill="currentColor" d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1a5.92 5.92 0 010-11.84c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.73 3.85 14.6 3 12 3a9 9 0 100 18c5.2 0 8.64-3.65 8.64-8.8 0-.6-.06-1.05-.15-1.5z" />
          </svg>
          {busy ? t.comun.cargando : t.auth.google}
        </Button>
        <ErrorText>{error}</ErrorText>
        <p className="text-center text-xs text-muted">{t.auth.soloGoogle}</p>
      </Card>
      <p data-reveal className="text-center text-xs text-muted">
        {t.app.noMedico} <a className="underline" href="/privacidad">{t.ajustes.privacidad}</a>
      </p>
    </Reveal>
  );
}
