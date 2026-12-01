"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth-provider";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { Moon } from "@/components/motion/moon";
import { Reveal } from "@/components/motion/reveal";
import { t } from "@/lib/i18n/es-MX";

type Mode = "entrar" | "crear" | "reset";

/** Contraseña: mínimo 10 caracteres con letras y números (también configurar la política en Firebase). */
const strongPassword = (p: string) => p.length >= 10 && /[A-Za-z]/.test(p) && /\d/.test(p);

function authMessage(err: unknown): string {
  const code = err instanceof FirebaseError ? err.code : "";
  // Mensajes genéricos: no revelar si un correo existe (anti enumeración).
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(code)) return t.auth.credenciales;
  if (code === "auth/too-many-requests") return t.auth.demasiados;
  if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") return t.auth.contrasenaDebil;
  if (code === "auth/email-already-in-use") return t.auth.verifica;
  if (code === "auth/popup-closed-by-user") return "";
  return t.comun.error;
}

export default function EntrarPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const verified = user && (user.emailVerified || !user.providerData.some((p) => p.providerId === "password"));
    if (!loading && verified) router.replace("/inicio");
  }, [user, loading, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (mode === "reset") {
        await sendPasswordResetEmail(auth(), email.trim()).catch(() => undefined);
        setInfo(t.auth.resetEnviado);
        return;
      }
      if (mode === "crear") {
        if (!strongPassword(password)) {
          setError(t.auth.contrasenaDebil);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth(), email.trim(), password);
        await sendEmailVerification(cred.user);
        await signOut(auth());
        setInfo(t.auth.verifica);
        setMode("entrar");
        return;
      }
      const cred = await signInWithEmailAndPassword(auth(), email.trim(), password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user).catch(() => undefined);
        await signOut(auth());
        setInfo(t.auth.verifica);
        return;
      }
      router.replace("/inicio");
    } catch (err) {
      const msg = authMessage(err);
      if (msg === t.auth.verifica) setInfo(msg);
      else setError(msg);
    } finally {
      setBusy(false);
      setPassword("");
    }
  }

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
        <h1 className="font-display text-4xl">{mode === "crear" ? t.auth.crear : t.auth.titulo}</h1>
        <p className="text-muted">{t.app.lema}</p>
      </div>
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label={t.auth.correo}>
            <Input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {mode !== "reset" && (
            <Field label={t.auth.contrasena} hint={mode === "crear" ? t.auth.contrasenaDebil : undefined}>
              <Input
                type="password"
                autoComplete={mode === "crear" ? "new-password" : "current-password"}
                required
                minLength={mode === "crear" ? 10 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}
          <ErrorText>{error}</ErrorText>
          {info && (
            <p role="status" className="text-sm text-accent">
              {info}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {mode === "entrar" ? t.auth.entrar : mode === "crear" ? t.auth.crear : t.comun.continuar}
          </Button>
        </form>
        <div className="mt-4 flex flex-col gap-2">
          <Button variant="secondary" onClick={google} disabled={busy}>
            {t.auth.google}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <Button variant="ghost" onClick={() => setMode(mode === "crear" ? "entrar" : "crear")}>
              {mode === "crear" ? t.auth.yaTengo : t.auth.noTengo}
            </Button>
            <Button variant="ghost" onClick={() => setMode("reset")}>
              {t.auth.olvide}
            </Button>
          </div>
        </div>
      </Card>
      <p data-reveal className="text-center text-xs text-muted">
        {t.app.noMedico} <a className="underline" href="/privacidad">{t.ajustes.privacidad}</a>
      </p>
    </Reveal>
  );
}
