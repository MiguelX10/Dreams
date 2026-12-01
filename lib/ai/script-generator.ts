import "server-only";
import { z } from "zod";
import { askStructured, userData } from "@/lib/ai/llm";
import { PROMPT_VERSION, SAFETY_RULES, TECHNIQUE_GUIDES } from "@/lib/ai/prompts";
import { fallbackScript } from "@/lib/ai/prompts/fallback-scripts";
import type { Tecnica } from "@/lib/types";
import { isPrivate } from "@/lib/ai/mode";
import { personalizeScript } from "@/lib/ai/personalize";

/** Guion de la sesión (RF-12): segmentos cortos con pausas, para narrar con TTS. */
export const GuionSchema = z.object({
  titulo: z.string().max(80),
  segmentos: z
    .array(
      z.object({
        texto: z.string().min(1).max(400),
        pausaSegundos: z.number().int().min(0).max(60),
      }),
    )
    .min(4)
    .max(80),
});
export type Guion = Omit<z.infer<typeof GuionSchema>, "segmentos"> & {
  segmentos: Array<z.infer<typeof GuionSchema>["segmentos"][number] & { personal?: boolean }>;
  version: string;
  origen: "ia" | "respaldo";
};

export async function generateScript(input: {
  tecnica: Tecnica;
  duracionMin: number;
  nivel: string;
  nombre: string;
  objetivos: string[];
  dreamSigns: string[];
  wbtb?: { vigiliaMin: number; siguiente: "MILD" | "WILD" };
}): Promise<{ guion: Guion; costUsd: number }> {
  const system = `${SAFETY_RULES}

Escribes guiones de inducción para narrar en voz baja, de noche, a alguien acostado.
Reglas de estilo: segunda persona ("tú"), frases de máximo 20 palabras, ritmo lento,
pausas generosas entre segmentos, sin emojis ni listas, sin palabras en inglés.
La última cuarta parte del guion debe ser cada vez más breve y espaciada, para que la voz se desvanezca.

Técnica:
${TECHNIQUE_GUIDES[input.tecnica]}${
    input.wbtb
      ? `

Esta sesión empieza justo después de la alarma WBTB. Primero una vigilia guiada de unos ${input.wbtb.vigiliaMin} minutos
(preguntas breves, pedir que recuerde su último sueño), y después la inducción:
${TECHNIQUE_GUIDES[input.wbtb.siguiente]}`
      : ""
  }`;

  // Modo privado: la IA solo recibe datos genéricos; la personalización se hace aquí (D-06).
  const privado = isPrivate();
  const prompt = privado
    ? `Escribe el guion para una sesión de ${input.duracionMin} minutos (suma de lectura + pausas).
Nivel de la persona: ${input.nivel}. Guion genérico: no uses nombres ni detalles personales.`
    : `Escribe el guion para una sesión de ${input.duracionMin} minutos (suma de lectura + pausas).
Nivel de la persona: ${input.nivel}.
Usa su nombre una o dos veces como máximo. Integra sus dream signs y objetivos de forma natural.

${userData("datos_usuario", `nombre: ${input.nombre}
objetivos: ${input.objetivos.join("; ") || "(sin objetivos)"}
dream signs: ${input.dreamSigns.join("; ") || "(aún no hay)"}`, 1500)}`;
  const personal = { nombre: input.nombre, objetivos: input.objetivos, dreamSigns: input.dreamSigns };

  try {
    const { data, costUsd } = await askStructured({ system, prompt, schema: GuionSchema, effort: "medium", maxTokens: 12_000 });
    // En modo privado el nombre no se dice (la voz natural viene del proveedor) y las
    // frases con dream signs/objetivos quedan marcadas como personales.
    const segmentos = privado ? personalizeScript(data.segmentos, personal, { conNombre: false }) : data.segmentos;
    return { guion: { ...data, segmentos, version: PROMPT_VERSION, origen: "ia" }, costUsd };
  } catch (err) {
    // Si la IA falla, la sesión no se cae: guion pre-escrito (RNF-08, RF-16).
    console.error("[script] usando respaldo:", err instanceof Error ? err.message : "error");
    const g = fallbackScript(input.tecnica, input.duracionMin);
    return { guion: { ...g, segmentos: personalizeScript(g.segmentos, personal, { conNombre: !privado }) }, costUsd: 0 };
  }
}
