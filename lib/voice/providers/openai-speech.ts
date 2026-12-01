import "server-only";
import { env } from "@/lib/env";
import type { PreferenciasVoz } from "@/lib/types";

/**
 * Proveedor de voz (STT, TTS y realtime). Solo servidor: la llave nunca llega
 * al navegador; el canal realtime usa un token efímero de 60 s (SEG-09).
 *
 * SEG-06: configura la organización del proveedor con retención de datos mínima /
 * zero data retention y sin uso para entrenamiento (se hace en su consola).
 */
const BASE = "https://api.openai.com/v1";

function key(): string {
  const k = env().OPENAI_API_KEY;
  if (!k) throw new Error("OPENAI_API_KEY no configurada");
  return k;
}

/** Voces del producto → voces del proveedor (RF-03). */
const VOICE_MAP: Record<PreferenciasVoz["voz"], string> = {
  luna: "shimmer",
  sol: "sage",
  brisa: "coral",
};

const TONE_INSTRUCTIONS: Record<PreferenciasVoz["tono"], string> = {
  calmado: "Habla en español de México, casi en susurro, muy lento, cálido y tranquilo, con pausas suaves.",
  neutro: "Habla en español de México, en voz baja y pausada, clara y serena.",
  motivador: "Habla en español de México, en voz baja pero con un tono animado y cálido, sin prisa.",
};

export async function transcribeOpenAI(audio: Uint8Array, mime: string, signal?: AbortSignal): Promise<{ text: string }> {
  const form = new FormData();
  const ext = mime.split("/")[1] ?? "wav";
  form.append("file", new Blob([audio.slice()], { type: mime }), `voz.${ext}`);
  form.append("model", "gpt-4o-mini-transcribe");
  form.append("language", "es");
  form.append("response_format", "json");
  // Pista de contexto: mejora la precisión con voz baja y vocabulario del dominio (RNF-03).
  form.append("prompt", "Persona hablando en voz baja o susurrando, adormilada. Palabras: sueño lúcido, despacio, para, repite, Oneiro.");

  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}` },
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(`STT ${res.status}`);
  const data = (await res.json()) as { text?: unknown };
  return { text: typeof data.text === "string" ? data.text.slice(0, 2000) : "" };
}

export async function synthesizeOpenAI(text: string, prefs: Pick<PreferenciasVoz, "voz" | "tono" | "velocidad">, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(`${BASE}/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice: VOICE_MAP[prefs.voz],
      input: text.slice(0, 1000),
      instructions: TONE_INSTRUCTIONS[prefs.tono],
      speed: prefs.velocidad,
      response_format: "mp3",
    }),
    signal,
  });
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  return res.arrayBuffer();
}

/** Token efímero para el canal realtime voz-a-voz (opción A). Expira en 60 s. */
export async function realtimeClientSecret(instructions: string, prefs: Pick<PreferenciasVoz, "voz">): Promise<{ value: string; expiresAt: number }> {
  const res = await fetch(`${BASE}/realtime/client_secrets`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      expires_after: { anchor: "created_at", seconds: 60 },
      session: {
        type: "realtime",
        model: "gpt-realtime",
        instructions,
        audio: { output: { voice: VOICE_MAP[prefs.voz] } },
      },
    }),
  });
  if (!res.ok) throw new Error(`Realtime token ${res.status}`);
  const data = (await res.json()) as { value?: string; expires_at?: number };
  if (!data.value) throw new Error("Realtime token vacío");
  return { value: data.value, expiresAt: data.expires_at ?? Math.floor(Date.now() / 1000) + 60 };
}

/** Segundos aproximados de voz de un texto (para cuota y costo). */
export const speechSeconds = (text: string) => Math.ceil(text.length / 14);
