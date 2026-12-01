import "server-only";
import type { PreferenciasVoz } from "@/lib/types";
import { synthesizeGemini, transcribeGemini } from "./gemini-speech";

/** Voz del servidor (solo modo completo, D-06): Gemini para STT y TTS. */
export function transcribe(audio: Uint8Array, mime: string, signal?: AbortSignal): Promise<{ text: string }> {
  return transcribeGemini(audio, mime, signal);
}

export function synthesize(
  text: string,
  prefs: Pick<PreferenciasVoz, "voz" | "tono" | "velocidad">,
  signal?: AbortSignal,
): Promise<{ audio: ArrayBuffer; mime: string }> {
  return synthesizeGemini(text, prefs, signal);
}

/** Segundos aproximados de voz de un texto (para cuota y costo). */
export const speechSeconds = (text: string) => Math.ceil(text.length / 14);
