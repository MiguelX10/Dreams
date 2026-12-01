"use client";

import type { MicVAD } from "@ricky0123/vad-web";

/**
 * Wrapper de Silero VAD en el navegador (RF-17, SEG-01).
 * El audio NUNCA sale del dispositivo salvo el segmento donde se detectó voz.
 *
 * Umbrales pensados para susurros y para ignorar ronquidos/ventilador (RNF-04):
 * - minSpeechMs alto descarta ruidos cortos (tos, sábanas, ronquido aislado).
 * - redemptionMs da margen a las pausas de una persona adormilada.
 */
export interface VadHandlers {
  onSpeechStart?: () => void;
  onSpeechEnd: (audio: Float32Array) => void;
  onMisfire?: () => void;
}

export interface VadOptions {
  sensitivity?: "susurro" | "normal" | "estricto";
}

const PRESETS = {
  susurro: { positiveSpeechThreshold: 0.45, negativeSpeechThreshold: 0.3, minSpeechMs: 350 },
  normal: { positiveSpeechThreshold: 0.6, negativeSpeechThreshold: 0.4, minSpeechMs: 400 },
  estricto: { positiveSpeechThreshold: 0.75, negativeSpeechThreshold: 0.55, minSpeechMs: 600 },
} as const;

export async function createVad(handlers: VadHandlers, opts: VadOptions = {}): Promise<MicVAD> {
  const { MicVAD } = await import("@ricky0123/vad-web");
  const preset = PRESETS[opts.sensitivity ?? "normal"];
  return MicVAD.new({
    model: "v5",
    baseAssetPath: "/vad/",
    onnxWASMBasePath: "/vad/",
    ...preset,
    redemptionMs: 900,
    preSpeechPadMs: 300,
    submitUserSpeechOnPause: false,
    startOnLoad: false,
    getStream: () =>
      navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      }),
    onSpeechStart: () => handlers.onSpeechStart?.(),
    onSpeechEnd: (audio) => handlers.onSpeechEnd(audio),
    onVADMisfire: () => handlers.onMisfire?.(),
  });
}
