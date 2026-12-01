import "server-only";
import { z } from "zod";
import { askStructured, userData } from "@/lib/ai/claude";
import { SAFETY_RULES, TECHNIQUE_GUIDES } from "@/lib/ai/prompts";
import type { Clasificacion, Comando } from "@/lib/ai/classifier";
import type { Tecnica, TipoEvento } from "@/lib/types";

/**
 * Respuesta en vivo durante la sesión (RF-18, RF-20).
 * Devuelve qué decir (corto, en susurro) y cómo ajustar la guía.
 */
export const RespuestaSchema = z.object({
  tipo: z.enum(["pregunta", "comando", "estado", "habla-dormida", "ruido"]),
  responder: z.boolean(),
  texto: z.string().max(300),
  ajuste: z.enum(["ninguno", "mas-lento", "mas-rapido", "cambiar-a-ssild", "relajacion-corporal", "pausar", "terminar"]),
});
export type Respuesta = z.infer<typeof RespuestaSchema>;

/** Respuestas fijas a comandos: sin LLM, sin latencia extra. */
const COMMAND_REPLIES: Record<Comando, string> = {
  pausar: "Claro. Aquí espero.",
  reanudar: "Seguimos.",
  terminar: "Está bien. Terminamos aquí. Descansa.",
  "mas-lento": "Claro. Más despacio.",
  "mas-rapido": "De acuerdo.",
  repetir: "Te lo repito.",
  "mas-bajo": "Bajo la voz.",
  "mas-alto": "Subo un poco la voz.",
};

export function commandReply(cmd: Comando): string {
  return COMMAND_REPLIES[cmd];
}

export async function respond(input: {
  transcripcion: string;
  local: Clasificacion;
  tecnica: Tecnica;
  ultimoSegmento: string;
  signal?: AbortSignal;
}): Promise<{ respuesta: Respuesta; costUsd: number }> {
  const system = `${SAFETY_RULES}

Estás guiando una sesión nocturna. La persona está acostada, a oscuras, quizá medio dormida.
Técnica actual: ${TECHNIQUE_GUIDES[input.tecnica]}

Decide si lo que dijo merece respuesta:
- "habla-dormida" o "ruido": responder=false, texto="" (nunca despiertes a alguien que duerme).
- "pregunta": responde en 1-2 frases muy cortas y suaves, y retoma la guía.
- "estado": si dice que no puede dormir, propón con suavidad cambiar a SSILD o a relajación corporal.
  Si dice que está soñando, susurra que mantenga la calma, se mire las manos y siga el sueño.
Tus respuestas se leen en susurro: máximo 35 palabras.`;

  const prompt = `Pre-clasificación local: ${input.local.tipo} (confianza ${input.local.confianza.toFixed(2)}).
Último fragmento narrado: "${input.ultimoSegmento.slice(0, 300)}"

${userData("transcripcion", input.transcripcion, 1000)}`;

  const { data, costUsd } = await askStructured({
    system,
    prompt,
    schema: RespuestaSchema,
    effort: "low",
    maxTokens: 1500,
    signal: input.signal,
  });
  // Defensa: si clasificó como dormido/ruido, nunca hablar.
  if (data.tipo === "habla-dormida" || data.tipo === "ruido") {
    return { respuesta: { ...data, responder: false, texto: "" }, costUsd };
  }
  return { respuesta: data, costUsd };
}

export type { TipoEvento };
