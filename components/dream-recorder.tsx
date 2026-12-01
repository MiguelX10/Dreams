"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";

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

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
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

  useEffect(() => () => stop(), []);

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={state === "recording" ? stop : start}
        disabled={state === "sending"}
        aria-pressed={state === "recording"}
        className={`flex h-44 w-44 items-center justify-center rounded-full text-xl font-semibold transition-colors ${
          state === "recording" ? "bg-danger/80 text-background animate-pulse" : "bg-accent text-background"
        }`}
      >
        {state === "recording" ? "■" : state === "sending" ? "…" : "●"}
      </button>
      <p aria-live="polite" className="text-sm text-muted">
        {state === "recording" ? t.diario.grabando : state === "sending" ? t.diario.transcribiendo : state === "error" ? t.comun.error : t.inicio.grabar}
      </p>
    </div>
  );
}
