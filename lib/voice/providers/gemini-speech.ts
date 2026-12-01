import "server-only";
import { env } from "@/lib/env";
import { gemini } from "@/lib/ai/providers/gemini";
import type { PreferenciasVoz } from "@/lib/types";

/**
 * Transcripción (STT) y voz (TTS) con Gemini. Solo se usa en modo "completo" (D-06):
 * en modo privado la voz y el reconocimiento ocurren en el propio dispositivo.
 */

/** Voces del producto → voces de Gemini, elegidas por timbre suave para la noche (RF-03). */
const VOICE_MAP: Record<PreferenciasVoz["voz"], string> = {
  luna: "Achernar", // suave
  sol: "Sulafat", // cálida
  brisa: "Vindemiatrix", // gentil
};

const STYLE: Record<PreferenciasVoz["tono"], string> = {
  calmado: "susurro cálido, muy lento y tranquilo, acento de México",
  neutro: "voz baja, pausada y serena, acento de México",
  motivador: "voz baja pero animada y cálida, sin prisa, acento de México",
};

export async function transcribeGemini(audio: Uint8Array, mime: string, signal?: AbortSignal): Promise<{ text: string }> {
  const interaction = await gemini().interactions.create(
    {
      model: env().GEMINI_STT_MODEL,
      input: [
        { type: "text", text: "Transcribe literalmente en español lo que dice la persona (puede susurrar). Si no hay voz, responde vacío." },
        { type: "audio", data: Buffer.from(audio).toString("base64"), mime_type: mime as "audio/wav" },
      ],
    },
    { signal },
  );
  return { text: (interaction.output_text ?? "").trim().slice(0, 2000) };
}

export async function synthesizeGemini(
  text: string,
  prefs: Pick<PreferenciasVoz, "voz" | "tono" | "velocidad">,
  signal?: AbortSignal,
): Promise<{ audio: ArrayBuffer; mime: string }> {
  const ritmo = prefs.velocidad < 0.85 ? ", aún más despacio" : "";
  const interaction = await gemini().interactions.create(
    {
      model: env().GEMINI_TTS_MODEL,
      input: [
        {
          type: "user_input",
          content: [{ type: "text", text: text.slice(0, 1000), annotations: [{ type: "speech_metadata", style: `${STYLE[prefs.tono]}${ritmo}` }] }],
        },
      ] as never,
      response_format: { type: "audio", mime_type: "audio/mp3" },
      generation_config: { speech_config: [{ voice: VOICE_MAP[prefs.voz] }] },
    },
    { signal },
  );
  const data = interaction.output_audio?.data;
  if (!data) throw new Error("TTS sin audio");
  const buf = Buffer.from(data, "base64");
  return { audio: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), mime: "audio/mpeg" };
}
