import "server-only";
import { createHash } from "node:crypto";
import type { PreferenciasVoz } from "@/lib/types";
import { synthesizeGemini, transcribeGemini } from "./gemini-speech";

/** Voz del servidor con Gemini (STT y TTS). */
export function transcribe(audio: Uint8Array, mime: string, signal?: AbortSignal): Promise<{ text: string }> {
  return transcribeGemini(audio, mime, signal);
}

type Prefs = Pick<PreferenciasVoz, "voz" | "tono" | "velocidad">;

/**
 * Caché en memoria del servidor para el audio de frases NO personales (guiones
 * genéricos, calma, respuestas fijas): ahorra la cuota gratuita y responde al instante.
 * La clave es un hash; el texto no se guarda como clave legible.
 */
const MAX_ENTRIES = 400;
const cache = new Map<string, { audio: ArrayBuffer; mime: string }>();

export async function synthesize(text: string, prefs: Prefs, signal?: AbortSignal): Promise<{ audio: ArrayBuffer; mime: string }> {
  const key = createHash("sha256").update(`${prefs.voz}|${prefs.tono}|${prefs.velocidad}|${text}`).digest("hex");
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit); // LRU: marcar como reciente
    return hit;
  }
  const voz = await synthesizeGemini(text, prefs, signal);
  cache.set(key, voz);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  return voz;
}

/** Segundos aproximados de voz de un texto (para cuota y costo). */
export const speechSeconds = (text: string) => Math.ceil(text.length / 14);
