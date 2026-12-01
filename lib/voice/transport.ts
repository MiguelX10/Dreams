"use client";

import { apiFetch } from "@/lib/api-client";
import { encodeWav } from "@/lib/voice/wav";

/**
 * Transporte de voz entre el navegador y la API.
 *
 * Opción B (pipeline): cada segmento con voz detectado por el VAD se manda por HTTPS
 * como WAV; el servidor hace STT → clasificación → LLM → TTS y devuelve la respuesta.
 * Opción A (realtime): ver `providers/realtime-client.ts` (WebRTC con token efímero).
 */
export interface TurnResult {
  transcripcion: string;
  tipo: string;
  accion: "nada" | "responder" | "comando" | "calma" | "crisis";
  comando?: string;
  ajuste?: string;
  texto: string;
  audioB64?: string;
  audioMime?: string;
  showHelpline?: boolean;
  latenciaServidorMs: number;
}

export async function sendTurn(audio: Float32Array, ctx: { sesionId?: string; segmento?: number; tecnica?: string }): Promise<TurnResult> {
  const params = new URLSearchParams();
  if (ctx.sesionId) params.set("sesion", ctx.sesionId);
  if (ctx.segmento !== undefined) params.set("segmento", String(ctx.segmento));
  if (ctx.tecnica) params.set("tecnica", ctx.tecnica);

  const res = await apiFetch(`/api/voice/turn?${params}`, {
    method: "POST",
    headers: { "Content-Type": "audio/wav" },
    body: encodeWav(audio).slice().buffer,
  });
  const data = (await res.json()) as TurnResult & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
  return data;
}

export function b64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

/** Modo privado: manda solo el TEXTO reconocido en el dispositivo a nuestro servidor. */
export async function sendIntent(transcripcion: string, sesionId?: string): Promise<TurnResult> {
  const res = await apiFetch("/api/voice/intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcripcion: transcripcion.slice(0, 2000), ...(sesionId ? { sesionId } : {}) }),
  });
  const data = (await res.json()) as TurnResult & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
  return data;
}
