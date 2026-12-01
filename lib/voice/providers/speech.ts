import "server-only";
import { env } from "@/lib/env";
import type { PreferenciasVoz } from "@/lib/types";
import { synthesizeGemini, transcribeGemini } from "./gemini-speech";
import { synthesizeOpenAI, transcribeOpenAI } from "./openai-speech";

/** Selección del proveedor de voz del servidor (SPEECH_PROVIDER=gemini | openai). */
export function transcribe(audio: Uint8Array, mime: string, signal?: AbortSignal): Promise<{ text: string }> {
  return env().SPEECH_PROVIDER === "openai" ? transcribeOpenAI(audio, mime, signal) : transcribeGemini(audio, mime, signal);
}

export async function synthesize(
  text: string,
  prefs: Pick<PreferenciasVoz, "voz" | "tono" | "velocidad">,
  signal?: AbortSignal,
): Promise<{ audio: ArrayBuffer; mime: string }> {
  if (env().SPEECH_PROVIDER === "openai") return { audio: await synthesizeOpenAI(text, prefs, signal), mime: "audio/mpeg" };
  return synthesizeGemini(text, prefs, signal);
}

export { speechSeconds } from "./openai-speech";
