import "server-only";
import { z } from "zod";
import { askStructured, userData } from "@/lib/ai/claude";
import { SAFETY_RULES } from "@/lib/ai/prompts";

/** Análisis de un sueño (RF-07): título, resumen, emociones y etiquetas. Sin interpretaciones (BIE-03). */
export const AnalisisSchema = z.object({
  titulo: z.string().max(80),
  resumen: z.string().max(400),
  emociones: z.array(z.string().max(30)).max(6),
  etiquetas: z.array(z.string().max(40)).max(12),
});
export type Analisis = z.infer<typeof AnalisisSchema>;

export async function analyzeDream(texto: string): Promise<{ analisis: Analisis; costUsd: number }> {
  const system = `${SAFETY_RULES}

Analizas entradas de un diario de sueños. Devuelve:
- titulo: 2 a 6 palabras, evocador y literal.
- resumen: 1 o 2 frases, en tercera persona neutra, sin interpretar ni predecir.
- emociones: las que la persona describe o se deducen claramente (ej. "miedo", "alegría").
- etiquetas: personajes, lugares, objetos y acciones concretas, en minúsculas y singular (ej. "abuela", "escuela", "volar").
No des significados simbólicos ni consejos.`;
  try {
    const { data, costUsd } = await askStructured({
      system,
      prompt: userData("sueno", texto, 8000),
      schema: AnalisisSchema,
      effort: "low",
      maxTokens: 2000,
    });
    const clean = (xs: string[]) => [...new Set(xs.map((x) => x.trim().toLowerCase()).filter(Boolean))];
    return { analisis: { ...data, emociones: clean(data.emociones), etiquetas: clean(data.etiquetas) }, costUsd };
  } catch {
    return { analisis: fallbackAnalysis(texto), costUsd: 0 };
  }
}

/** Si la IA no está disponible, el sueño se guarda igual. */
export function fallbackAnalysis(texto: string): Analisis {
  const words = texto.trim().split(/\s+/).slice(0, 6).join(" ");
  return { titulo: words.length > 60 ? `${words.slice(0, 57)}…` : words || "Sueño", resumen: "", emociones: [], etiquetas: [] };
}

/** Dream signs (RF-08): etiquetas que se repiten en varios sueños. */
export function recurringSigns(etiquetasPorSueno: string[][], min = 2, top = 10): { nombre: string; apariciones: number }[] {
  const counts = new Map<string, number>();
  for (const tags of etiquetasPorSueno) for (const t of new Set(tags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, n]) => n >= min)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([nombre, apariciones]) => ({ nombre, apariciones }));
}
