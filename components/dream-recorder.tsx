"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { gsap, reducedMotion, useGSAP } from "@/lib/motion";
import { t } from "@/lib/i18n/es-MX";
import { isPrivate } from "@/lib/ai/mode";
import { installOnDeviceStt, LocalRecognizer, onDeviceSttStatus } from "@/lib/voice/local-speech";

/**
 * Grabar sueño con un solo toque (RF-05). Pantalla oscura, botón enorme.
 * Al terminar manda el audio a transcribir (RF-06) y devuelve el texto.
 */
const MAX_MS = 5 * 60 * 1000;

function pickMime(): string {
  const options = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

export function DreamRecorder({ autoStart, onText }: { autoStart?: boolean; onText: (text: string) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "sending" | "error">("idle");
  const recRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(false);
  const scope = useRef<HTMLDivElement>(null);
  const localRec = useRef<LocalRecognizer | null>(null);
  const unmounted = useRef(false);
  const dictado = useRef<string[]>([]);
  const [interim, setInterim] = useState("");
  const [sinDictado, setSinDictado] = useState(false);

  /** Modo privado (D-06): dictado en el dispositivo; el audio nunca sale del celular. */
  async function startLocal() {
    let status = await onDeviceSttStatus();
    if (status === "descargable") status = (await installOnDeviceStt()) ? "disponible" : "no-disponible";
    if (status !== "disponible") {
      setSinDictado(true);
      setState("idle");
      return;
    }
    dictado.current = [];
    const rec = new LocalRecognizer({
      onFinal: (txt) => txt && dictado.current.push(txt),
      onInterim: setInterim,
      onError: () => setState("error"),
    });
    if (!rec.start()) {
      setSinDictado(true);
      return;
    }
    localRec.current = rec;
    setState("recording");
    timerRef.current = setTimeout(stopLocal, MAX_MS);
  }

  function stopLocal() {
    if (timerRef.current) clearTimeout(timerRef.current);
    localRec.current?.stop();
    localRec.current = null;
    setInterim("");
    setState("idle");
    const texto = dictado.current.join(" ").trim();
    if (texto) onText(texto);
  }

  // Mientras graba: anillos que se expanden y barras de "ondas" que laten.
  useGSAP(
    () => {
      if (state !== "recording" || reducedMotion()) return;
      gsap.utils.toArray<HTMLElement>(".rec-ring").forEach((r, i) =>
        gsap.fromTo(r, { scale: 1, opacity: 0.55 }, { scale: 1.7, opacity: 0, duration: 2.4, repeat: -1, delay: i * 0.8, ease: "sine.out" }),
      );
      gsap.utils.toArray<HTMLElement>(".wave").forEach((w) =>
        gsap.fromTo(w, { scaleY: 0.25 }, { scaleY: () => gsap.utils.random(0.5, 1), duration: () => gsap.utils.random(0.25, 0.5), repeat: -1, yoyo: true, repeatRefresh: true, ease: "sine.inOut" }),
      );
    },
    { scope, dependencies: [state], revertOnUpdate: true },
  );

  async function start() {
    if (isPrivate()) return startLocal();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (unmounted.current) return; // salió de la página: no se envía nada
        if (timerRef.current) clearTimeout(timerRef.current);
        setState("sending");
        try {
          const type = (rec.mimeType || "audio/webm").split(";")[0];
          const res = await apiFetch("/api/dreams/transcribe", {
            method: "POST",
            headers: { "Content-Type": type },
            body: new Blob(chunks, { type }),
          });
          const data = (await res.json()) as { texto?: string };
          if (!res.ok) throw new Error();
          onText(data.texto ?? "");
          setState("idle");
        } catch {
          setState("error");
        }
      };
      rec.start(1000);
      recRef.current = rec;
      setState("recording");
      timerRef.current = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_MS);
    } catch {
      setState("error");
    }
  }

  function stop() {
    if (localRec.current) return stopLocal();
    if (recRef.current?.state === "recording") recRef.current.stop();
  }

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      // Iniciar en el siguiente tick: el clic que trajo a esta página cuenta como gesto del usuario.
      const id = setTimeout(() => void start(), 0);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // Al salir de la página: apagar micrófono sin guardar nada.
  useEffect(
    () => () => {
      unmounted.current = true;
      localRec.current?.stop();
      if (recRef.current?.state === "recording") recRef.current.stop();
    },
    [],
  );

  return (
    <div ref={scope} className="flex flex-col items-center gap-4 py-4">
      <div className="relative flex items-center justify-center">
      {state === "recording" && (
        <>
          <span aria-hidden className="rec-ring absolute h-44 w-44 rounded-full ring-2 ring-danger/50" />
          <span aria-hidden className="rec-ring absolute h-44 w-44 rounded-full ring-2 ring-danger/40" />
          <span aria-hidden className="rec-ring absolute h-44 w-44 rounded-full ring-2 ring-danger/30" />
        </>
      )}
      <button
        type="button"
        onClick={state === "recording" ? stop : start}
        disabled={state === "sending"}
        aria-pressed={state === "recording"}
        aria-label={state === "recording" ? "Terminar grabación" : "Grabar sueño"}
        className={`relative flex h-44 w-44 items-center justify-center rounded-full transition-colors ${
          state === "recording" ? "bg-gradient-to-br from-[#fecaca] to-[#f87171] text-[#2a0f12]" : "shine glow bg-gradient-to-br from-[#d8ccff] via-accent to-accent-deep text-[#120f2a]"
        }`}
      >
        {state === "recording" ? (
          <span className="flex h-12 items-center gap-1.5" aria-hidden>
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className="wave h-full w-1.5 origin-center rounded-full bg-current" />
            ))}
          </span>
        ) : state === "sending" ? (
          <span className="h-10 w-10 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
        ) : (
          <svg viewBox="0 0 24 24" className="h-12 w-12" fill="currentColor" aria-hidden>
            <path d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 006 6.9V21h2v-2.1A7 7 0 0019 12z" />
          </svg>
        )}
      </button>
      </div>
      {interim && <p className="max-w-md text-center text-sm italic text-muted">{interim}…</p>}
      {sinDictado && (
        <p role="status" className="max-w-md text-center text-sm text-muted">
          Tu navegador no puede dictar sin enviar tu voz a internet. Para proteger tu privacidad, escribe tu sueño abajo.
        </p>
      )}
      <p aria-live="polite" className="text-sm text-muted">
        {state === "recording" ? t.diario.grabando : state === "sending" ? t.diario.transcribiendo : state === "error" ? t.comun.error : t.inicio.grabar}
      </p>
    </div>
  );
}
